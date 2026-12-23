import type { IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import type { ManifestOperation } from '../../src/generated/route-manifest';
import { getAgentConfig, getLlmCredential, runTaskWith, assertFingerprint, recentEvents, getConversationInfo } from './core';
import { buildStartPayload } from './agentConfig';
import { findPendingAskUser, findPendingConfirmation } from './state';
import { redactValue } from './transport';
import type { OpenHandsTransport } from './transport';
import { asConversationId } from './output';
import { executeAutonomy, AUTONOMY_OPERATIONS } from './autonomy';
import type { SpecialOperation } from './core';

export { assertFingerprint } from './core';
export type { SpecialOperation } from './core';

export const SPECIAL_OPERATIONS: SpecialOperation[] = [
	{
		resource: 'conversation',
		operation: 'runTask',
		displayName: 'Run Task',
		summary: 'Create or reuse a conversation, send a task, run it and wait for a bounded time.',
	},
	...AUTONOMY_OPERATIONS,
];

export async function executeSpecial(
	ctx: IExecuteFunctions,
	transport: OpenHandsTransport,
	resource: string,
	operation: string,
	itemIndex: number,
): Promise<INodeExecutionData[] | undefined> {
	if (resource === 'conversation' && operation === 'runTask') {
		return runTaskWith(ctx, transport, itemIndex, {
			waitSeconds: Math.min(Math.max(Number(ctx.getNodeParameter('waitSeconds', itemIndex, 60)) || 0, 0), 300),
			returnImmediately: Boolean(ctx.getNodeParameter('returnImmediately', itemIndex, false)),
			pollIntervalSeconds: 2,
			stopOnPending: true,
		});
	}
	return executeAutonomy(ctx, transport, resource, operation, itemIndex);
}

export async function executeCustom(
	ctx: IExecuteFunctions,
	transport: OpenHandsTransport,
	op: ManifestOperation,
	itemIndex: number,
): Promise<INodeExecutionData[] | undefined> {
	switch (op.custom) {
		case 'startConversation': {
			const llmCredential = await getLlmCredential(ctx);
			const config = getAgentConfig(ctx, itemIndex);
			const payload = buildStartPayload(config, llmCredential, op);
			const info = await transport.requestJson(op, { body: payload.extras });
			return [{ json: { ...(info as Record<string, unknown>), connectionFingerprint: transport.fingerprint } }];
		}
		case 'respondConfirmation': {
			assertFingerprint(ctx, transport, itemIndex);
			const conversationId = asConversationId(ctx.getNodeParameter('path_conversation_id', itemIndex, ''));
			const decision = String(ctx.getNodeParameter('decision', itemIndex, 'approve'));
			const reason = String(ctx.getNodeParameter('reason', itemIndex, '') ?? '');
			const interactionId = String(ctx.getNodeParameter('interactionId', itemIndex, '') ?? '').trim();
			const expectedPayloadHash = String(ctx.getNodeParameter('expectedPayloadHash', itemIndex, '') ?? '').trim();
			const info = await getConversationInfo(transport, conversationId);
			const status = String(info.execution_status ?? '').toLowerCase();
			const events = await recentEvents(transport, conversationId);
			const pending = findPendingConfirmation(events);
			if (status !== 'waiting_for_confirmation' || !pending) {
				throw new NodeOperationError(ctx.getNode(), `No pending confirmation on conversation ${conversationId} (status ${status || 'unknown'})`);
			}
			if (interactionId && interactionId !== pending.actionEventId) {
				throw new NodeOperationError(ctx.getNode(), `Stale confirmation: expected interaction ${interactionId}, pending is ${pending.actionEventId}`);
			}
			if (expectedPayloadHash && expectedPayloadHash !== pending.payloadHash) {
				throw new NodeOperationError(ctx.getNode(), `Payload mismatch for interaction ${pending.actionEventId}: expected ${expectedPayloadHash}, pending is ${pending.payloadHash}`);
			}
			await transport.requestJson(op, {
				path: { conversation_id: conversationId },
				body: { accept: decision === 'approve', reason: reason || (decision === 'approve' ? 'Approved by n8n workflow' : 'Rejected by n8n workflow') },
			});
			return [
				{
					json: {
						conversationId,
						connectionFingerprint: transport.fingerprint,
						accepted: decision === 'approve',
						interactionId: pending.actionEventId,
						toolName: pending.toolName,
						payloadHash: pending.payloadHash,
					},
				},
			];
		}
		case 'answerAskUser': {
			assertFingerprint(ctx, transport, itemIndex);
			const conversationId = asConversationId(ctx.getNodeParameter('path_conversation_id', itemIndex, ''));
			const askId = String(ctx.getNodeParameter('askId', itemIndex, '')).trim();
			const optionIndex = Number(ctx.getNodeParameter('optionIndex', itemIndex, 0));
			const text = String(ctx.getNodeParameter('text', itemIndex, '') ?? '');
			const events = await recentEvents(transport, conversationId);
			const pending = findPendingAskUser(events);
			if (!pending) throw new NodeOperationError(ctx.getNode(), `No pending ask_user interaction on conversation ${conversationId}`);
			if (askId !== pending.askId) {
				throw new NodeOperationError(ctx.getNode(), `Stale ask_user interaction: expected ${askId}, pending is ${pending.askId}`);
			}
			if (pending.options.length && (optionIndex < 0 || optionIndex >= pending.options.length)) {
				throw new NodeOperationError(ctx.getNode(), `Option index ${optionIndex} is out of range (0..${pending.options.length - 1})`);
			}
			await transport.requestJson(op, {
				path: { conversation_id: conversationId },
				body: { ask_id: askId, option_index: Number.isFinite(optionIndex) ? optionIndex : null, text: text || null },
			});
			return [{ json: { conversationId, askId, optionIndex, text, connectionFingerprint: transport.fingerprint } }];
		}
		case 'secretsMap': {
			assertFingerprint(ctx, transport, itemIndex);
			const raw = ctx.getNodeParameter('secrets', itemIndex, {}) as { secret?: Array<{ name: string; value: string }> };
			const body: Record<string, string> = {};
			for (const pair of raw.secret ?? []) {
				if (pair.name) body[pair.name] = pair.value;
			}
			const result = await transport.requestJson(op, {
				path: { conversation_id: asConversationId(ctx.getNodeParameter('path_conversation_id', itemIndex, '')) },
				body,
			});
			return [{ json: { sent: Object.keys(body).length, connectionFingerprint: transport.fingerprint, result } }];
		}
		case 'switchLlm': {
			assertFingerprint(ctx, transport, itemIndex);
			const model = String(ctx.getNodeParameter('llmModel', itemIndex, '')).trim();
			if (!model) throw new NodeOperationError(ctx.getNode(), 'Model is required');
			const llmCredential = await getLlmCredential(ctx);
			const llm: Record<string, unknown> = { model };
			if (llmCredential?.apiKey) llm.api_key = llmCredential.apiKey;
			if (llmCredential?.baseUrl) llm.base_url = llmCredential.baseUrl;
			const advanced = String(ctx.getNodeParameter('llmAdvancedJson', itemIndex, '') ?? '');
			if (advanced.trim()) {
				const parsed = JSON.parse(advanced) as Record<string, unknown>;
				for (const key of ['api_key', 'base_url']) {
					if (key in parsed) throw new NodeOperationError(ctx.getNode(), `Advanced LLM JSON may not set "${key}"`);
				}
				Object.assign(llm, parsed);
			}
			const conversationId = asConversationId(ctx.getNodeParameter('path_conversation_id', itemIndex, ''));
			const result = await transport.requestJson(op, { path: { conversation_id: conversationId }, body: { llm } });
			// The endpoint may echo the LLM config; never pass a key back into workflow output.
			return [{ json: { conversationId, connectionFingerprint: transport.fingerprint, result: redactValue(result, [llmCredential?.apiKey ?? '']) } }];
		}
		default:
			return undefined;
	}
}
