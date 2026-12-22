// Curated operation surface for n8n-nodes-openhands.
// Every entry must exist in the vendored OpenAPI document; generate-manifest.mjs fails otherwise.
// Flags:
//   safeRetry  - retry is allowed for this operation (GET reads and idempotent creates only)
//   binary     - response is a binary stream (application/octet-stream)
//   multipart  - request body is multipart/form-data (file upload)
//   paginate   - response is a cursor page ({ items, next_page_id })
//   custom     - the node renders a dedicated UI/execution path (see nodes/OpenHands/special.ts)
//   typedJson  - the body is a free-form JSON document entered in a typed field (may contain secrets)
//   secretFields - body fields that are secret by nature and rendered as password inputs
export const OPERATIONS = [
  // Server ---------------------------------------------------------------
  ['get_init_status_api_init_get', 'server', 'getInitStatus', { safeRetry: true }],
  ['initialize_server_api_init_post', 'server', 'initialize', { safeRetry: true }],
  ['list_models_api_llm_models_get', 'server', 'listModels', { safeRetry: true }],
  ['list_verified_models_api_llm_models_verified_get', 'server', 'listVerifiedModels', { safeRetry: true }],
  ['list_providers_api_llm_providers_get', 'server', 'listProviders', { safeRetry: true }],
  ['list_available_tools_api_tools__get', 'server', 'listTools', { safeRetry: true }],
  ['get_tool_catalog_api_tools_catalog_get', 'server', 'getToolCatalog', { safeRetry: true }],
  ['get_hooks_api_hooks_post', 'server', 'getHooks', { safeRetry: true }],
  ['get_sub_agents_api_sub_agents_post', 'server', 'getSubAgents', { safeRetry: true }],

  // Conversations --------------------------------------------------------
  ['start_conversation_api_conversations_post', 'conversation', 'startConversation', { custom: 'startConversation' }],
  ['batch_get_conversations_api_conversations_get', 'conversation', 'batchGetConversations', { safeRetry: true }],
  ['count_conversations_api_conversations_count_get', 'conversation', 'countConversations', { safeRetry: true }],
  ['search_conversations_api_conversations_search_get', 'conversation', 'searchConversations', { safeRetry: true, paginate: true }],
  ['unload_conversations_api_conversations_unload_post', 'conversation', 'unloadConversations', { safeRetry: true }],
  ['get_conversation_api_conversations__conversation_id__get', 'conversation', 'getConversation', { safeRetry: true }],
  ['update_conversation_api_conversations__conversation_id__patch', 'conversation', 'updateConversation', {}],
  ['delete_conversation_api_conversations__conversation_id__delete', 'conversation', 'deleteConversation', {}],
  ['get_conversation_agent_final_response_api_conversations__conversation_id__agent_final_response_get', 'conversation', 'getAgentFinalResponse', { safeRetry: true }],
  ['archive_conversation_api_conversations__conversation_id__archive_post', 'conversation', 'archiveConversation', { safeRetry: true }],
  ['unarchive_conversation_api_conversations__conversation_id__unarchive_post', 'conversation', 'unarchiveConversation', { safeRetry: true }],
  ['fork_conversation_api_conversations__conversation_id__fork_post', 'conversation', 'forkConversation', {}],
  ['navigate_conversation_api_conversations__conversation_id__navigate_post', 'conversation', 'navigateConversation', {}],
  ['condense_conversation_api_conversations__conversation_id__condense_post', 'conversation', 'condenseConversation', {}],
  ['ask_agent_api_conversations__conversation_id__ask_agent_post', 'conversation', 'askAgent', {}],
  ['start_child_conversation_api_conversations__conversation_id__children_post', 'conversation', 'startChildConversation', {}],
  ['start_goal_in_conversation_api_conversations__conversation_id__goal_post', 'conversation', 'startGoal', {}],
  ['resume_goal_in_conversation_api_conversations__conversation_id__goal_resume_post', 'conversation', 'resumeGoal', {}],
  ['stop_goal_in_conversation_api_conversations__conversation_id__goal_stop_post', 'conversation', 'stopGoal', {}],
  ['send_message_api_conversations__conversation_id__events_post', 'conversation', 'sendMessage', {}],
  ['run_conversation_api_conversations__conversation_id__run_post', 'conversation', 'runConversation', {}],
  ['pause_conversation_api_conversations__conversation_id__pause_post', 'conversation', 'pauseConversation', {}],
  ['interrupt_conversation_api_conversations__conversation_id__interrupt_post', 'conversation', 'interruptConversation', {}],
  ['get_local_conversation_runtime_api_conversations__conversation_id__runtime_get', 'conversation', 'getRuntime', { safeRetry: true }],
  ['reprovision_local_conversation_runtime_api_conversations__conversation_id__runtime_reprovision_post', 'conversation', 'reprovisionRuntime', {}],
  ['get_conversation_model_router_api_conversations__conversation_id__model_router_get', 'conversation', 'getModelRouter', { safeRetry: true }],
  ['update_conversation_model_router_api_conversations__conversation_id__model_router_patch', 'conversation', 'updateModelRouter', {}],
  ['add_conversation_model_router_route_api_conversations__conversation_id__model_router_routes_post', 'conversation', 'addModelRouterRoute', {}],
  ['add_conversation_mcp_servers_api_conversations__conversation_id__mcp_post', 'conversation', 'addMcpServers', { typedJson: true }],

  // Interaction / model ------------------------------------------------
  ['set_conversation_confirmation_policy_api_conversations__conversation_id__confirmation_policy_post', 'interaction', 'setConfirmationPolicy', {}],
  ['respond_to_confirmation_api_conversations__conversation_id__events_respond_to_confirmation_post', 'interaction', 'respondToConfirmation', { custom: 'respondConfirmation' }],
  ['answer_ask_user_api_conversations__conversation_id__ask_user_answer_post', 'interaction', 'answerAskUser', { custom: 'answerAskUser' }],
  ['update_conversation_secrets_api_conversations__conversation_id__secrets_post', 'interaction', 'updateSecrets', { custom: 'secretsMap' }],
  ['set_conversation_security_analyzer_api_conversations__conversation_id__security_analyzer_post', 'interaction', 'setSecurityAnalyzer', {}],
  ['switch_conversation_llm_api_conversations__conversation_id__switch_llm_post', 'interaction', 'switchLlm', { custom: 'switchLlm' }],
  ['switch_conversation_profile_api_conversations__conversation_id__switch_profile_post', 'interaction', 'switchProfile', {}],
  ['switch_conversation_reasoning_effort_api_conversations__conversation_id__switch_reasoning_effort_post', 'interaction', 'switchReasoningEffort', {}],

  // Events ---------------------------------------------------------------
  ['search_conversation_events_api_conversations__conversation_id__events_search_get', 'events', 'searchEvents', { safeRetry: true }],
  ['batch_get_conversation_events_via_post_api_conversations__conversation_id__events_batch_post', 'events', 'batchGetEvents', { safeRetry: true }],
  ['count_conversation_events_api_conversations__conversation_id__events_count_get', 'events', 'countEvents', { safeRetry: true }],
  ['get_conversation_event_api_conversations__conversation_id__events__event_id__get', 'events', 'getEvent', { safeRetry: true }],
  ['batch_get_conversation_events_api_conversations__conversation_id__events_get', 'events', 'getEventsByIds', { safeRetry: true }],
  ['react_to_message_api_conversations__conversation_id__reactions_post', 'events', 'reactToMessage', { safeRetry: true }],

  // Workspace: bash ------------------------------------------------------
  ['execute_bash_command_api_bash_execute_bash_command_post', 'workspace', 'executeCommand', {}],
  ['start_bash_command_api_bash_start_bash_command_post', 'workspace', 'startCommand', {}],
  ['stop_bash_command_api_bash_bash_commands__command_id__stop_post', 'workspace', 'stopCommand', { safeRetry: true }],
  ['search_bash_events_api_bash_bash_events_search_get', 'workspace', 'searchBashEvents', { safeRetry: true }],
  ['get_bash_event_api_bash_bash_events__event_id__get', 'workspace', 'getBashEvent', { safeRetry: true }],
  ['batch_get_bash_events_api_bash_bash_events__get', 'workspace', 'batchGetBashEvents', { safeRetry: true }],
  ['clear_all_bash_events_api_bash_bash_events_delete', 'workspace', 'clearBashEvents', {}],
  ['execute_bash_command_api_conversations__runtime_conversation_id__bash_execute_bash_command_post', 'workspace', 'executeCommandRuntime', {}],
  ['start_bash_command_api_conversations__runtime_conversation_id__bash_start_bash_command_post', 'workspace', 'startCommandRuntime', {}],
  ['stop_bash_command_api_conversations__runtime_conversation_id__bash_bash_commands__command_id__stop_post', 'workspace', 'stopCommandRuntime', { safeRetry: true }],
  ['search_bash_events_api_conversations__runtime_conversation_id__bash_bash_events_search_get', 'workspace', 'searchBashEventsRuntime', { safeRetry: true }],
  ['get_bash_event_api_conversations__runtime_conversation_id__bash_bash_events__event_id__get', 'workspace', 'getBashEventRuntime', { safeRetry: true }],
  ['batch_get_bash_events_api_conversations__runtime_conversation_id__bash_bash_events__get', 'workspace', 'batchGetBashEventsRuntime', { safeRetry: true }],
  ['clear_all_bash_events_api_conversations__runtime_conversation_id__bash_bash_events_delete', 'workspace', 'clearBashEventsRuntime', {}],

  // Workspace: files -----------------------------------------------------
  ['download_file_query_api_file_download_get', 'workspace', 'downloadFile', { safeRetry: true, binary: true }],
  ['archive_directory_api_file_archive_get', 'workspace', 'archiveDirectory', { safeRetry: true, binary: true }],
  ['get_home_directory_api_file_home_get', 'workspace', 'getHomeDirectory', { safeRetry: true }],
  ['search_subdirs_api_file_search_subdirs_get', 'workspace', 'searchSubdirs', { safeRetry: true }],
  ['create_directory_api_file_create_directory_post', 'workspace', 'createDirectory', { safeRetry: true }],
  ['upload_file_query_api_file_upload_post', 'workspace', 'uploadFile', { multipart: true }],
  ['download_trajectory_api_file_download_trajectory__conversation_id__get', 'workspace', 'downloadTrajectory', { safeRetry: true, binary: true }],
  ['download_file_query_api_conversations__runtime_conversation_id__file_download_get', 'workspace', 'downloadFileRuntime', { safeRetry: true, binary: true }],
  ['archive_directory_api_conversations__runtime_conversation_id__file_archive_get', 'workspace', 'archiveDirectoryRuntime', { safeRetry: true, binary: true }],
  ['create_directory_api_conversations__runtime_conversation_id__file_create_directory_post', 'workspace', 'createDirectoryRuntime', { safeRetry: true }],
  ['upload_file_query_api_conversations__runtime_conversation_id__file_upload_post', 'workspace', 'uploadFileRuntime', { multipart: true }],
  ['download_trajectory_api_conversations__runtime_conversation_id__file_download_trajectory__conversation_id__get', 'workspace', 'downloadTrajectoryRuntime', { safeRetry: true, binary: true }],

  // Workspace: git -------------------------------------------------------
  ['git_changes_query_api_git_changes_get', 'workspace', 'gitChanges', { safeRetry: true }],
  ['git_commits_query_api_git_commits_get', 'workspace', 'gitCommits', { safeRetry: true }],
  ['git_commit_changes_query_api_git_commits__sha__changes_get', 'workspace', 'gitCommitChanges', { safeRetry: true }],
  ['git_diff_query_api_git_diff_get', 'workspace', 'gitDiff', { safeRetry: true }],
  ['git_repositories_search_api_git_repositories_search_get', 'workspace', 'searchRepositories', { safeRetry: true }],
  ['git_pull_request_status_api_git_repositories__owner___repo__pull_requests__number__get', 'workspace', 'getPullRequestStatus', { safeRetry: true }],
  ['git_changes_query_api_conversations__runtime_conversation_id__git_changes_get', 'workspace', 'gitChangesRuntime', { safeRetry: true }],
  ['git_commits_query_api_conversations__runtime_conversation_id__git_commits_get', 'workspace', 'gitCommitsRuntime', { safeRetry: true }],
  ['git_commit_changes_query_api_conversations__runtime_conversation_id__git_commits__sha__changes_get', 'workspace', 'gitCommitChangesRuntime', { safeRetry: true }],
  ['git_diff_query_api_conversations__runtime_conversation_id__git_diff_get', 'workspace', 'gitDiffRuntime', { safeRetry: true }],

  // Workspace: registered workspaces -------------------------------------
  ['list_workspaces_api_workspaces_get', 'workspace', 'listWorkspaces', { safeRetry: true }],
  ['add_workspaces_api_workspaces_post', 'workspace', 'addWorkspaces', { safeRetry: true }],
  ['delete_workspace_api_workspaces_delete', 'workspace', 'deleteWorkspace', {}],
  ['add_workspace_parents_api_workspaces_parents_post', 'workspace', 'addWorkspaceParents', { safeRetry: true }],
  ['delete_workspace_parent_api_workspaces_parents_delete', 'workspace', 'deleteWorkspaceParent', {}],

  // Capabilities: agent profiles ----------------------------------------
  ['list_agent_profiles_api_agent_profiles_get', 'capabilities', 'listAgentProfiles', { safeRetry: true }],
  ['get_agent_profile_api_agent_profiles__name__get', 'capabilities', 'getAgentProfile', { safeRetry: true }],
  ['save_agent_profile_api_agent_profiles__name__post', 'capabilities', 'saveAgentProfile', { safeRetry: true }],
  ['delete_agent_profile_api_agent_profiles__name__delete', 'capabilities', 'deleteAgentProfile', {}],
  ['materialize_agent_profile_api_agent_profiles__name__materialize_post', 'capabilities', 'materializeAgentProfile', { safeRetry: true }],
  ['rename_agent_profile_api_agent_profiles__name__rename_post', 'capabilities', 'renameAgentProfile', {}],
  ['activate_agent_profile_api_agent_profiles__profile_id__activate_post', 'capabilities', 'activateAgentProfile', { safeRetry: true }],

  // Capabilities: profiles ----------------------------------------------
  ['list_profiles_api_profiles_get', 'capabilities', 'listProfiles', { safeRetry: true }],
  ['get_profile_api_profiles__name__get', 'capabilities', 'getProfile', { safeRetry: true }],
  ['save_profile_api_profiles__name__post', 'capabilities', 'saveProfile', { safeRetry: true }],
  ['delete_profile_api_profiles__name__delete', 'capabilities', 'deleteProfile', {}],
  ['activate_profile_api_profiles__name__activate_post', 'capabilities', 'activateProfile', { safeRetry: true }],
  ['rename_profile_api_profiles__name__rename_post', 'capabilities', 'renameProfile', {}],
  ['validate_profile_api_profiles__name__validate_post', 'capabilities', 'validateProfile', { safeRetry: true }],

  // Capabilities: settings, MCP, skills ----------------------------------
  ['get_settings_api_settings_get', 'capabilities', 'getSettings', { safeRetry: true }],
  ['update_settings_api_settings_patch', 'capabilities', 'updateSettings', { typedJson: true }],
  ['get_agent_settings_schema_api_settings_agent_schema_get', 'capabilities', 'getAgentSettingsSchema', { safeRetry: true }],
  ['get_conversation_settings_schema_api_settings_conversation_schema_get', 'capabilities', 'getConversationSettingsSchema', { safeRetry: true }],
  ['list_experimental_features_api_settings_experimental_get', 'capabilities', 'listExperimentalFeatures', { safeRetry: true }],
  ['update_experimental_feature_api_settings_experimental__key__patch', 'capabilities', 'updateExperimentalFeature', {}],
  ['list_secrets_api_settings_secrets_get', 'capabilities', 'listSecrets', { safeRetry: true }],
  ['get_secret_value_api_settings_secrets__name__get', 'capabilities', 'getSecretValue', { safeRetry: true }],
  ['create_secret_api_settings_secrets_put', 'capabilities', 'createSecret', { safeRetry: true, secretFields: ['value'] }],
  ['delete_secret_api_settings_secrets__name__delete', 'capabilities', 'deleteSecret', {}],
  ['create_mcp_server_api_settings_mcp__settings_key__post', 'capabilities', 'createMcpServer', { typedJson: true }],
  ['patch_mcp_server_api_settings_mcp__settings_key__patch', 'capabilities', 'patchMcpServer', { typedJson: true }],
  ['delete_mcp_server_api_settings_mcp__settings_key__delete', 'capabilities', 'deleteMcpServer', {}],
  ['test_mcp_server_api_mcp_test_post', 'capabilities', 'testMcpServer', { safeRetry: true, typedJson: true }],
  ['start_mcp_oauth_api_mcp_oauth_start_post', 'capabilities', 'startMcpOauth', { typedJson: true }],
  ['get_mcp_oauth_status_api_mcp_oauth_status__job_id__get', 'capabilities', 'getMcpOauthStatus', { safeRetry: true }],
  ['submit_mcp_oauth_callback_api_mcp_oauth_callback__job_id__post', 'capabilities', 'submitMcpOauthCallback', {}],
  ['get_skills_api_skills_post', 'capabilities', 'getSkills', { safeRetry: true }],
  ['get_skill_catalog_api_skills_catalog_get', 'capabilities', 'getSkillCatalog', { safeRetry: true }],
  ['list_installed_skills_endpoint_api_skills_installed_get', 'capabilities', 'listInstalledSkills', { safeRetry: true }],
  ['get_installed_skill_endpoint_api_skills_installed__skill_name__get', 'capabilities', 'getInstalledSkill', { safeRetry: true }],
  ['set_skill_enabled_endpoint_api_skills_installed__skill_name__patch', 'capabilities', 'setSkillEnabled', {}],
  ['uninstall_skill_endpoint_api_skills_installed__skill_name__delete', 'capabilities', 'uninstallSkill', {}],
  ['install_skill_endpoint_api_skills_install_post', 'capabilities', 'installSkill', {}],
  ['refresh_skill_endpoint_api_skills_installed__skill_name__refresh_post', 'capabilities', 'refreshSkill', { safeRetry: true }],
  ['sync_skills_api_skills_sync_post', 'capabilities', 'syncSkills', {}],
];
