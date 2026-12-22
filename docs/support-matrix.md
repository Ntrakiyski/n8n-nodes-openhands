# Support matrix

Generated from the pinned OpenHands Agent Server 1.73.1 contract (`08c8720906c9ed6c9669e64a0d0d04012dcf01c6707d044cd42acddeb182f482`).
Implementation means the operation is exposed by this package. Runtime status comes from
`docs/runtime-evidence/operation-status.json` and is only ever `verified`, `not-present`,
`blocked` or `failed`; OpenAPI presence is not runtime success.

## server

| Operation | ID | Route | Implementation | Runtime |
| --- | --- | --- | --- | --- |
| Get Init Status | `getInitStatus` | `GET /api/init` | implemented | not-present |
| Initialize Server | `initialize` | `POST /api/init` | implemented | not-verified |
| List Models | `listModels` | `GET /api/llm/models` | implemented | verified |
| List Verified Models | `listVerifiedModels` | `GET /api/llm/models/verified` | implemented | not-verified |
| List Providers | `listProviders` | `GET /api/llm/providers` | implemented | verified |
| List Available Tools | `listTools` | `GET /api/tools/` | implemented | verified |
| Get Tool Catalog | `getToolCatalog` | `GET /api/tools/catalog` | implemented | verified |
| Get Hooks | `getHooks` | `POST /api/hooks` | implemented | verified |
| Get Sub Agents | `getSubAgents` | `POST /api/sub-agents` | implemented | verified |

## conversation

| Operation | ID | Route | Implementation | Runtime |
| --- | --- | --- | --- | --- |
| Start Conversation | `startConversation` | `POST /api/conversations` | implemented | verified |
| Batch Get Conversations | `batchGetConversations` | `GET /api/conversations` | implemented | not-verified |
| Count Conversations | `countConversations` | `GET /api/conversations/count` | implemented | verified |
| Search Conversations | `searchConversations` | `GET /api/conversations/search` | implemented | not-verified |
| Unload Conversations | `unloadConversations` | `POST /api/conversations/unload` | implemented | not-verified |
| Get Conversation | `getConversation` | `GET /api/conversations/{conversation_id}` | implemented | verified |
| Update Conversation | `updateConversation` | `PATCH /api/conversations/{conversation_id}` | implemented | verified |
| Delete Conversation | `deleteConversation` | `DELETE /api/conversations/{conversation_id}` | implemented | verified |
| Get Conversation Agent Final Response | `getAgentFinalResponse` | `GET /api/conversations/{conversation_id}/agent_final_response` | implemented | verified |
| Archive Conversation | `archiveConversation` | `POST /api/conversations/{conversation_id}/archive` | implemented | not-verified |
| Unarchive Conversation | `unarchiveConversation` | `POST /api/conversations/{conversation_id}/unarchive` | implemented | not-verified |
| Fork Conversation | `forkConversation` | `POST /api/conversations/{conversation_id}/fork` | implemented | verified |
| Navigate Conversation | `navigateConversation` | `POST /api/conversations/{conversation_id}/navigate` | implemented | not-verified |
| Condense Conversation | `condenseConversation` | `POST /api/conversations/{conversation_id}/condense` | implemented | not-verified |
| Ask Agent | `askAgent` | `POST /api/conversations/{conversation_id}/ask_agent` | implemented | not-verified |
| Start Child Conversation | `startChildConversation` | `POST /api/conversations/{conversation_id}/children` | implemented | not-verified |
| Start Goal In Conversation | `startGoal` | `POST /api/conversations/{conversation_id}/goal` | implemented | not-verified |
| Resume Goal In Conversation | `resumeGoal` | `POST /api/conversations/{conversation_id}/goal/resume` | implemented | not-verified |
| Stop Goal In Conversation | `stopGoal` | `POST /api/conversations/{conversation_id}/goal/stop` | implemented | not-verified |
| Send Message | `sendMessage` | `POST /api/conversations/{conversation_id}/events` | implemented | verified |
| Run Conversation | `runConversation` | `POST /api/conversations/{conversation_id}/run` | implemented | not-verified |
| Pause Conversation | `pauseConversation` | `POST /api/conversations/{conversation_id}/pause` | implemented | not-verified |
| Interrupt Conversation | `interruptConversation` | `POST /api/conversations/{conversation_id}/interrupt` | implemented | verified |
| Get Local Conversation Runtime | `getRuntime` | `GET /api/conversations/{conversation_id}/runtime` | implemented | verified |
| Reprovision Local Conversation Runtime | `reprovisionRuntime` | `POST /api/conversations/{conversation_id}/runtime/reprovision` | implemented | not-verified |
| Get Conversation Model Router | `getModelRouter` | `GET /api/conversations/{conversation_id}/model_router` | implemented | verified |
| Update Conversation Model Router | `updateModelRouter` | `PATCH /api/conversations/{conversation_id}/model_router` | implemented | not-verified |
| Add Conversation Model Router Route | `addModelRouterRoute` | `POST /api/conversations/{conversation_id}/model_router/routes` | implemented | not-verified |
| Add Conversation Mcp Servers | `addMcpServers` | `POST /api/conversations/{conversation_id}/mcp` | implemented | not-verified |

## interaction

| Operation | ID | Route | Implementation | Runtime |
| --- | --- | --- | --- | --- |
| Set Conversation Confirmation Policy | `setConfirmationPolicy` | `POST /api/conversations/{conversation_id}/confirmation_policy` | implemented | not-verified |
| Respond To Confirmation | `respondToConfirmation` | `POST /api/conversations/{conversation_id}/events/respond_to_confirmation` | implemented | verified |
| Answer Ask User | `answerAskUser` | `POST /api/conversations/{conversation_id}/ask_user/answer` | implemented | verified |
| Update Conversation Secrets | `updateSecrets` | `POST /api/conversations/{conversation_id}/secrets` | implemented | not-verified |
| Set Conversation Security Analyzer | `setSecurityAnalyzer` | `POST /api/conversations/{conversation_id}/security_analyzer` | implemented | not-verified |
| Switch Conversation Llm | `switchLlm` | `POST /api/conversations/{conversation_id}/switch_llm` | implemented | not-verified |
| Switch Conversation Profile | `switchProfile` | `POST /api/conversations/{conversation_id}/switch_profile` | implemented | not-verified |
| Switch Conversation Reasoning Effort | `switchReasoningEffort` | `POST /api/conversations/{conversation_id}/switch_reasoning_effort` | implemented | not-verified |

## events

| Operation | ID | Route | Implementation | Runtime |
| --- | --- | --- | --- | --- |
| Search Conversation Events | `searchEvents` | `GET /api/conversations/{conversation_id}/events/search` | implemented | verified |
| Batch Get Conversation Events Via Post | `batchGetEvents` | `POST /api/conversations/{conversation_id}/events/batch` | implemented | verified |
| Count Conversation Events | `countEvents` | `GET /api/conversations/{conversation_id}/events/count` | implemented | verified |
| Get Conversation Event | `getEvent` | `GET /api/conversations/{conversation_id}/events/{event_id}` | implemented | verified |
| Batch Get Conversation Events | `getEventsByIds` | `GET /api/conversations/{conversation_id}/events` | implemented | not-verified |
| React To Message | `reactToMessage` | `POST /api/conversations/{conversation_id}/reactions` | implemented | not-verified |

## workspace

| Operation | ID | Route | Implementation | Runtime |
| --- | --- | --- | --- | --- |
| Execute Bash Command | `executeCommand` | `POST /api/bash/execute_bash_command` | implemented | verified |
| Start Bash Command | `startCommand` | `POST /api/bash/start_bash_command` | implemented | not-verified |
| Stop Bash Command | `stopCommand` | `POST /api/bash/bash_commands/{command_id}/stop` | implemented | not-verified |
| Search Bash Events | `searchBashEvents` | `GET /api/bash/bash_events/search` | implemented | not-verified |
| Get Bash Event | `getBashEvent` | `GET /api/bash/bash_events/{event_id}` | implemented | not-verified |
| Batch Get Bash Events | `batchGetBashEvents` | `GET /api/bash/bash_events/` | implemented | not-verified |
| Clear All Bash Events | `clearBashEvents` | `DELETE /api/bash/bash_events` | implemented | not-verified |
| Execute Bash Command | `executeCommandRuntime` | `POST /api/conversations/{runtime_conversation_id}/bash/execute_bash_command` | implemented | verified |
| Start Bash Command | `startCommandRuntime` | `POST /api/conversations/{runtime_conversation_id}/bash/start_bash_command` | implemented | not-verified |
| Stop Bash Command | `stopCommandRuntime` | `POST /api/conversations/{runtime_conversation_id}/bash/bash_commands/{command_id}/stop` | implemented | not-verified |
| Search Bash Events | `searchBashEventsRuntime` | `GET /api/conversations/{runtime_conversation_id}/bash/bash_events/search` | implemented | verified |
| Get Bash Event | `getBashEventRuntime` | `GET /api/conversations/{runtime_conversation_id}/bash/bash_events/{event_id}` | implemented | verified |
| Batch Get Bash Events | `batchGetBashEventsRuntime` | `GET /api/conversations/{runtime_conversation_id}/bash/bash_events/` | implemented | not-verified |
| Clear All Bash Events | `clearBashEventsRuntime` | `DELETE /api/conversations/{runtime_conversation_id}/bash/bash_events` | implemented | not-verified |
| Download File Query | `downloadFile` | `GET /api/file/download` | implemented | not-verified |
| Archive Directory | `archiveDirectory` | `GET /api/file/archive` | implemented | not-verified |
| Get Home Directory | `getHomeDirectory` | `GET /api/file/home` | implemented | verified |
| Search Subdirs | `searchSubdirs` | `GET /api/file/search_subdirs` | implemented | not-verified |
| Create Directory | `createDirectory` | `POST /api/file/create_directory` | implemented | not-verified |
| Upload File Query | `uploadFile` | `POST /api/file/upload` | implemented | not-verified |
| Download Trajectory | `downloadTrajectory` | `GET /api/file/download-trajectory/{conversation_id}` | implemented | not-verified |
| Download File Query | `downloadFileRuntime` | `GET /api/conversations/{runtime_conversation_id}/file/download` | implemented | verified |
| Archive Directory | `archiveDirectoryRuntime` | `GET /api/conversations/{runtime_conversation_id}/file/archive` | implemented | verified |
| Create Directory | `createDirectoryRuntime` | `POST /api/conversations/{runtime_conversation_id}/file/create_directory` | implemented | verified |
| Upload File Query | `uploadFileRuntime` | `POST /api/conversations/{runtime_conversation_id}/file/upload` | implemented | verified |
| Download Trajectory | `downloadTrajectoryRuntime` | `GET /api/conversations/{runtime_conversation_id}/file/download-trajectory/{conversation_id}` | implemented | not-verified |
| Git Changes Query | `gitChanges` | `GET /api/git/changes` | implemented | not-verified |
| Git Commits Query | `gitCommits` | `GET /api/git/commits` | implemented | not-verified |
| Git Commit Changes Query | `gitCommitChanges` | `GET /api/git/commits/{sha}/changes` | implemented | not-verified |
| Git Diff Query | `gitDiff` | `GET /api/git/diff` | implemented | not-verified |
| Git Repositories Search | `searchRepositories` | `GET /api/git/repositories/search` | implemented | not-verified |
| Git Pull Request Status | `getPullRequestStatus` | `GET /api/git/repositories/{owner}/{repo}/pull-requests/{number}` | implemented | not-verified |
| Git Changes Query | `gitChangesRuntime` | `GET /api/conversations/{runtime_conversation_id}/git/changes` | implemented | verified |
| Git Commits Query | `gitCommitsRuntime` | `GET /api/conversations/{runtime_conversation_id}/git/commits` | implemented | verified |
| Git Commit Changes Query | `gitCommitChangesRuntime` | `GET /api/conversations/{runtime_conversation_id}/git/commits/{sha}/changes` | implemented | not-verified |
| Git Diff Query | `gitDiffRuntime` | `GET /api/conversations/{runtime_conversation_id}/git/diff` | implemented | verified |
| List Workspaces | `listWorkspaces` | `GET /api/workspaces` | implemented | verified |
| Add Workspaces | `addWorkspaces` | `POST /api/workspaces` | implemented | not-verified |
| Delete Workspace | `deleteWorkspace` | `DELETE /api/workspaces` | implemented | not-verified |
| Add Workspace Parents | `addWorkspaceParents` | `POST /api/workspaces/parents` | implemented | not-verified |
| Delete Workspace Parent | `deleteWorkspaceParent` | `DELETE /api/workspaces/parents` | implemented | not-verified |

## capabilities

| Operation | ID | Route | Implementation | Runtime |
| --- | --- | --- | --- | --- |
| List Agent Profiles | `listAgentProfiles` | `GET /api/agent-profiles` | implemented | verified |
| Get Agent Profile | `getAgentProfile` | `GET /api/agent-profiles/{name}` | implemented | not-verified |
| Save Agent Profile | `saveAgentProfile` | `POST /api/agent-profiles/{name}` | implemented | not-verified |
| Delete Agent Profile | `deleteAgentProfile` | `DELETE /api/agent-profiles/{name}` | implemented | not-verified |
| Materialize Agent Profile | `materializeAgentProfile` | `POST /api/agent-profiles/{name}/materialize` | implemented | not-verified |
| Rename Agent Profile | `renameAgentProfile` | `POST /api/agent-profiles/{name}/rename` | implemented | not-verified |
| Activate Agent Profile | `activateAgentProfile` | `POST /api/agent-profiles/{profile_id}/activate` | implemented | not-verified |
| List Profiles | `listProfiles` | `GET /api/profiles` | implemented | verified |
| Get Profile | `getProfile` | `GET /api/profiles/{name}` | implemented | not-verified |
| Save Profile | `saveProfile` | `POST /api/profiles/{name}` | implemented | not-verified |
| Delete Profile | `deleteProfile` | `DELETE /api/profiles/{name}` | implemented | not-verified |
| Activate Profile | `activateProfile` | `POST /api/profiles/{name}/activate` | implemented | not-verified |
| Rename Profile | `renameProfile` | `POST /api/profiles/{name}/rename` | implemented | not-verified |
| Validate Profile | `validateProfile` | `POST /api/profiles/{name}/validate` | implemented | not-verified |
| Get Settings | `getSettings` | `GET /api/settings` | implemented | verified |
| Update Settings | `updateSettings` | `PATCH /api/settings` | implemented | not-verified |
| Get Agent Settings Schema | `getAgentSettingsSchema` | `GET /api/settings/agent-schema` | implemented | not-verified |
| Get Conversation Settings Schema | `getConversationSettingsSchema` | `GET /api/settings/conversation-schema` | implemented | not-verified |
| List Experimental Features | `listExperimentalFeatures` | `GET /api/settings/experimental` | implemented | verified |
| Update Experimental Feature | `updateExperimentalFeature` | `PATCH /api/settings/experimental/{key}` | implemented | verified |
| List Secrets | `listSecrets` | `GET /api/settings/secrets` | implemented | verified |
| Get Secret Value | `getSecretValue` | `GET /api/settings/secrets/{name}` | implemented | not-verified |
| Create Secret | `createSecret` | `PUT /api/settings/secrets` | implemented | not-verified |
| Delete Secret | `deleteSecret` | `DELETE /api/settings/secrets/{name}` | implemented | not-verified |
| Create Mcp Server | `createMcpServer` | `POST /api/settings/mcp/{settings_key}` | implemented | not-verified |
| Patch Mcp Server | `patchMcpServer` | `PATCH /api/settings/mcp/{settings_key}` | implemented | not-verified |
| Delete Mcp Server | `deleteMcpServer` | `DELETE /api/settings/mcp/{settings_key}` | implemented | not-verified |
| Test an MCP server configuration | `testMcpServer` | `POST /api/mcp/test` | implemented | not-verified |
| Start an MCP OAuth install probe | `startMcpOauth` | `POST /api/mcp/oauth/start` | implemented | not-verified |
| Get an MCP OAuth install probe status | `getMcpOauthStatus` | `GET /api/mcp/oauth/status/{job_id}` | implemented | not-verified |
| Submit an MCP OAuth callback URL | `submitMcpOauthCallback` | `POST /api/mcp/oauth/callback/{job_id}` | implemented | not-verified |
| Get Skills | `getSkills` | `POST /api/skills` | implemented | not-verified |
| Get Skill Catalog | `getSkillCatalog` | `GET /api/skills/catalog` | implemented | verified |
| List Installed Skills Endpoint | `listInstalledSkills` | `GET /api/skills/installed` | implemented | verified |
| Get Installed Skill Endpoint | `getInstalledSkill` | `GET /api/skills/installed/{skill_name}` | implemented | not-verified |
| Set Skill Enabled Endpoint | `setSkillEnabled` | `PATCH /api/skills/installed/{skill_name}` | implemented | not-verified |
| Uninstall Skill Endpoint | `uninstallSkill` | `DELETE /api/skills/installed/{skill_name}` | implemented | not-verified |
| Install Skill Endpoint | `installSkill` | `POST /api/skills/install` | implemented | not-verified |
| Refresh Skill Endpoint | `refreshSkill` | `POST /api/skills/installed/{skill_name}/refresh` | implemented | not-verified |
| Sync Skills | `syncSkills` | `POST /api/skills/sync` | implemented | not-verified |
