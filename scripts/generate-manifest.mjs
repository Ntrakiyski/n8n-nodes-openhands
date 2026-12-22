#!/usr/bin/env node
// Generates src/generated/route-manifest.ts and docs/support-matrix.md from the
// vendored OpenAPI contract and the curated operation list.
// `--check` fails when the committed outputs are out of date (no writes).
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OPERATIONS } from './operations.config.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contractFile = path.join(root, 'openapi', 'openapi-1.73.1.json');
const checksumFile = path.join(root, 'openapi', 'openapi-1.73.1.sha256');
const manifestFile = path.join(root, 'src', 'generated', 'route-manifest.ts');
const matrixFile = path.join(root, 'docs', 'support-matrix.md');
const evidenceFile = path.join(root, 'docs', 'runtime-evidence', 'operation-status.json');
const PINNED_VERSION = '1.73.1';

const check = process.argv.includes('--check');
const raw = await readFile(contractFile);
const sha256 = createHash('sha256').update(raw).digest('hex');
const expected = (await readFile(checksumFile, 'utf8')).trim();
if (sha256 !== expected) {
	throw new Error(`Vendored OpenAPI checksum mismatch: ${sha256} != ${expected}`);
}
const doc = JSON.parse(raw.toString('utf8'));
if (doc.info?.version !== PINNED_VERSION) {
	throw new Error(`OpenAPI version ${doc.info?.version} does not match pinned ${PINNED_VERSION}`);
}

function resolveRef(ref) {
	const name = ref.split('/').pop();
	const schema = doc.components?.schemas?.[name];
	if (!schema) throw new Error(`Unresolvable $ref ${ref}`);
	return { name, schema };
}

function deref(schema, depth = 0) {
	if (!schema || depth > 6) return { schema: schema ?? {}, name: null };
	if (schema.$ref) {
		const { name, schema: resolved } = resolveRef(schema.$ref);
		const inner = deref(resolved, depth + 1);
		return { schema: inner.schema, name: inner.name ?? name };
	}
	if (Array.isArray(schema.anyOf) || Array.isArray(schema.oneOf)) {
		const variants = schema.anyOf ?? schema.oneOf;
		const nonNull = variants.filter((v) => v.type !== 'null');
		if (nonNull.length === 1) {
			const inner = deref(nonNull[0], depth + 1);
			return {
				schema: { ...inner.schema, description: schema.description ?? inner.schema.description },
				name: inner.name,
			};
		}
		return { schema: { ...schema, type: 'union' }, name: null };
	}
	return { schema, name: null };
}

function enumOf(schema) {
	const values = schema.enum ?? deref(schema).schema.enum;
	return Array.isArray(values) ? values.map(String) : undefined;
}

function scalarType(schema) {
	const resolved = deref(schema).schema;
	const type = resolved.type;
	if (type === 'string' || type === 'number' || type === 'integer' || type === 'boolean') return type;
	if (type === 'array') return 'array';
	return 'object';
}

function paramSpec(parameter) {
	const resolved = deref(parameter.schema ?? {}).schema;
	const spec = {
		name: parameter.name,
		in: parameter.in,
		required: !!parameter.required,
		type: scalarType(parameter.schema ?? {}),
	};
	const en = enumOf(parameter.schema ?? {});
	if (en) spec.enum = en;
	if (resolved.default !== undefined) spec.default = resolved.default;
	if (parameter.description) spec.description = parameter.description.split('\n')[0].slice(0, 300);
	if (spec.type === 'array') {
		const style = parameter.style ?? 'form';
		const explode = parameter.explode ?? style === 'form';
		spec.explode = explode;
	}
	return spec;
}

function bodyFields(schema) {
	const { schema: body, name } = deref(schema);
	const fields = [];
	if (!body.properties) return { schemaName: name, fields };
	const required = new Set(body.required ?? []);
	for (const [propName, propSchema] of Object.entries(body.properties)) {
		const resolved = deref(propSchema).schema;
		const type = scalarType(propSchema);
		const binary = resolved.format === 'binary' || resolved.contentMediaType !== undefined;
		const field = {
			name: propName,
			required: required.has(propName),
			type: binary ? 'binary' : type === 'string' || type === 'number' || type === 'integer' || type === 'boolean' ? type : 'json',
		};
		const en = enumOf(propSchema);
		if (en) field.enum = en;
		if (resolved.default !== undefined) field.default = resolved.default;
		if (resolved.description) field.description = resolved.description.split('\n')[0].slice(0, 300);
		fields.push(field);
	}
	return { schemaName: name, fields };
}

const byId = new Map();
for (const [route, item] of Object.entries(doc.paths)) {
	for (const [method, op] of Object.entries(item)) {
		if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) continue;
		if (op.operationId) byId.set(op.operationId, { route, method, op, item });
	}
}

const operations = [];
const seen = new Set();
for (const entry of OPERATIONS) {
	const [operationId, resource, operation, flags = {}] = entry;
	if (seen.has(operationId)) throw new Error(`Duplicate operation ${operationId}`);
	seen.add(operationId);
	const found = byId.get(operationId);
	if (!found) throw new Error(`Operation ${operationId} is not in the pinned OpenAPI document`);
	const { route, method, op, item } = found;
	const params = [...(item.parameters ?? []), ...(op.parameters ?? [])].map(paramSpec);
	const requestContent = op.requestBody?.content ?? {};
	const contentTypes = Object.keys(requestContent);
	const requestContentType = contentTypes.includes('application/json')
		? 'application/json'
		: contentTypes[0] ?? null;
	const bodySchema = requestContentType ? requestContent[requestContentType]?.schema : undefined;
	const { schemaName, fields } = bodySchema ? bodyFields(bodySchema) : { schemaName: null, fields: [] };
	const binary = !!flags.binary;
	const responses = op.responses ?? {};
	const successContent = Object.entries(responses).find(([code]) => code.startsWith('2'))?.[1]?.content ?? {};
	const responseContentType = binary ? 'application/octet-stream' : Object.keys(successContent)[0] ?? 'application/json';

	operations.push({
		id: operationId,
		resource,
		operation,
		displayName: flags.name ?? op.summary ?? operation,
		summary: (op.summary ?? '').slice(0, 200),
		method: method.toUpperCase(),
		path: route,
		pathParams: params.filter((p) => p.in === 'path'),
		queryParams: params.filter((p) => p.in === 'query' || p.in === 'header').filter((p) => p.in === 'query'),
		headerParams: params.filter((p) => p.in === 'header').filter((p) => !p.name.startsWith('X-OpenHands-Observability')),
		bodySchema: schemaName,
		bodyFields: fields,
		requestContentType,
		responseContentType,
		safeRetry: !!flags.safeRetry,
		binary,
		multipart: !!flags.multipart,
		paginate: !!flags.paginate,
		custom: flags.custom ?? null,
		typedJson: !!flags.typedJson,
		secretFields: flags.secretFields ?? [],
	});
}

function tsLiteral(value, indent = 0) {
	return JSON.stringify(value, null, '\t').replace(/\n/g, `\n${'\t'.repeat(indent)}`);
}

const manifestSource = `// GENERATED FILE - do not edit. Run \`npm run generate\`.
// Source: openapi/openapi-1.73.1.json (sha256 ${sha256})
// Curated in scripts/operations.config.mjs.

export interface ManifestParam {
\tname: string;
\tin: 'path' | 'query' | 'header';
\trequired: boolean;
\ttype: 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object';
\tenum?: string[];
\tdefault?: unknown;
\tdescription?: string;
\texplode?: boolean;
}

export interface ManifestBodyField {
\tname: string;
\trequired: boolean;
\ttype: 'string' | 'number' | 'integer' | 'boolean' | 'json' | 'binary';
\tenum?: string[];
\tdefault?: unknown;
\tdescription?: string;
}

export interface ManifestOperation {
\tid: string;
\tresource: string;
\toperation: string;
\tdisplayName: string;
\tsummary: string;
\tmethod: string;
\tpath: string;
\tpathParams: ManifestParam[];
\tqueryParams: ManifestParam[];
\theaderParams: ManifestParam[];
\tbodySchema: string | null;
\tbodyFields: ManifestBodyField[];
\trequestContentType: string | null;
\tresponseContentType: string;
\tsafeRetry: boolean;
\tbinary: boolean;
\tmultipart: boolean;
\tpaginate: boolean;
\tcustom: string | null;
\ttypedJson: boolean;
\tsecretFields: string[];
}

export const CONTRACT_VERSION = ${JSON.stringify(PINNED_VERSION)};
export const CONTRACT_SHA256 = ${JSON.stringify(sha256)};

export const ROUTE_MANIFEST: ManifestOperation[] = ${tsLiteral(operations)};
`;

const evidence = existsSync(evidenceFile) ? JSON.parse(await readFile(evidenceFile, 'utf8')) : {};
const resources = [...new Set(operations.map((o) => o.resource))];
const matrixLines = [
	'# Support matrix',
	'',
	`Generated from the pinned OpenHands Agent Server ${PINNED_VERSION} contract (\`${sha256}\`).`,
	'Implementation means the operation is exposed by this package. Runtime status comes from',
	'`docs/runtime-evidence/operation-status.json` and is only ever `verified`, `not-present`,',
	'`blocked` or `failed`; OpenAPI presence is not runtime success.',
	'',
];
for (const resource of resources) {
	matrixLines.push(`## ${resource}`, '', '| Operation | ID | Route | Implementation | Runtime |', '| --- | --- | --- | --- | --- |');
	for (const o of operations.filter((x) => x.resource === resource)) {
		const runtime = evidence[o.id] ?? 'not-verified';
		matrixLines.push(`| ${o.displayName.replace(/\|/g, '\\|')} | \`${o.operation}\` | \`${o.method} ${o.path}\` | implemented | ${runtime} |`);
	}
	matrixLines.push('');
}

const outputs = [
	[manifestFile, manifestSource],
	[matrixFile, matrixLines.join('\n')],
];
if (check) {
	let drift = false;
	for (const [file, content] of outputs) {
		const current = existsSync(file) ? await readFile(file, 'utf8') : '';
		if (current !== content) {
			drift = true;
			console.error(`drift: ${path.relative(root, file)}`);
		}
	}
	if (drift) process.exit(1);
	console.log('generated files are up to date');
} else {
	for (const [file, content] of outputs) await writeFile(file, content);
	console.log(`wrote ${outputs.map(([f]) => path.relative(root, f)).join(', ')} (${operations.length} operations)`);
}
