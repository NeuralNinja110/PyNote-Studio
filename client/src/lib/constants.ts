export const OPENROUTER_MODELS = [
  { value: 'deepseek/deepseek-r1-0528:free', label: 'Deepseek R1 0528' },
  { value: 'deepseek/deepseek-chat-v3-0324:free', label: 'Deepseek Chat V3' },
  { value: 'tngtech/deepseek-r1t2-chimera:free', label: 'Deepseek R1T2 Chimera' },
  { value: 'deepseek/deepseek-r1:free', label: 'Deepseek R1' },
  { value: 'z-ai/glm-4.5-air:free', label: 'GLM 4.5 Air' },
  { value: 'qwen/qwen3-coder:free', label: 'Qwen 3 Coder' },
  { value: 'google/gemini-2.0-flash-exp:free', label: 'Gemini 2.0 Flash Exp' },
  { value: 'microsoft/mai-ds-r1:free', label: 'Microsoft MAI DS R1' },
  { value: 'openai/gpt-oss-20b:free', label: 'GPT OSS 20B' },
  { value: 'mistralai/mistral-small-3.2-24b-instruct:free', label: 'Mistral Small 3.2' },
  { value: 'moonshotai/kimi-dev-72b:free', label: 'Kimi Dev 72B' },
  { value: 'qwen/qwen3-235b-a22b:free', label: 'Qwen 3 235B' },
  { value: 'moonshotai/kimi-vl-a3b-thinking:free', label: 'Kimi VL A3B Thinking' },
  { value: 'nvidia/llama-3.1-nemotron-ultra-253b-v1:free', label: 'Llama 3.1 Nemotron Ultra' },
  { value: 'nousresearch/deephermes-3-llama-3-8b-preview:free', label: 'DeepHermes 3 Llama 3 8B' },
  { value: 'meta-llama/llama-3.2-3b-instruct:free', label: 'Llama 3.2 3B Instruct' },
  { value: 'mistralai/mistral-nemo:free', label: 'Mistral Nemo' },
  { value: 'meta-llama/llama-3.3-8b-instruct:free', label: 'Llama 3.3 8B Instruct' },
  { value: 'meta-llama/llama-4-maverick:free', label: 'Llama 4 Maverick' },
  { value: 'meta-llama/llama-4-scout:free', label: 'Llama 4 Scout' },
  { value: 'mistralai/mistral-small-3.1-24b-instruct:free', label: 'Mistral Small 3.1' },
  { value: 'agentica-org/deepcoder-14b-preview:free', label: 'DeepCoder 14B Preview' },
  { value: 'google/gemma-3-27b-it:free', label: 'Gemma 3 27B IT' },
];

export const GEMINI_MODELS = [
  { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
  { value: 'gemma-3-27b-it', label: 'Gemma 3 27B IT' },
];

export const CELL_TYPES = [
  { value: 'code', label: 'Code Cell' },
  { value: 'markdown', label: 'Markdown Cell' },
  { value: 'raw', label: 'Raw Cell' },
] as const;

export const AI_PROVIDERS = [
  { value: 'openrouter', label: 'OpenRouter' },
  { value: 'gemini', label: 'Google Gemini' },
] as const;

export const AI_MODES = [
  { value: 'ask', label: 'Ask (Chat Only)' },
  { value: 'agent', label: 'Agent (Code Generation)' },
] as const;

export const TOKEN_MODES = [
  { value: 'free', label: 'Free (Unlimited)' },
  { value: 'restricted', label: 'Restricted (Limited)' },
] as const;

export const FILE_TYPES = {
  FOLDER: 'folder',
  FILE: 'file',
  NOTEBOOK: 'notebook',
} as const;

export const WEBSOCKET_EVENTS = {
  // File events
  FILE_CREATED: 'file_created',
  FILE_UPDATED: 'file_updated',
  FILE_DELETED: 'file_deleted',
  FILES_UPLOADED: 'files_uploaded',
  
  // Cell events
  CELL_CREATED: 'cell_created',
  CELL_UPDATED: 'cell_updated',
  CELL_DELETED: 'cell_deleted',
  CELL_EXECUTED: 'cell_executed',
  CELL_MOVED: 'cell_moved',
  
  // Notebook events
  NOTEBOOK_EXECUTED: 'notebook_executed',
  
  // AI events
  AI_RESPONSE: 'ai_response',
  AGENT_CELL_CREATED: 'agent_cell_created',
  
  // System events
  PING: 'ping',
  PONG: 'pong',
} as const;

export const DEFAULT_CELL_CONTENT = {
  CODE: '# Write your Python code here\n',
  MARKDOWN: '# Markdown Cell\n\nWrite your markdown content here.',
  RAW: 'Raw text content',
} as const;

export const SUPPORTED_FILE_EXTENSIONS = [
  '.py',
  '.ipynb',
  '.md',
  '.txt',
  '.csv',
  '.json',
  '.yaml',
  '.yml',
] as const;

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
export const MAX_FILES_PER_UPLOAD = 10;

export const TOAST_DURATION = 5000;

export const QUERY_KEYS = {
  FILE_TREE: '/api/files/tree',
  FILE: (id: string) => ['/api/files', id],
  NOTEBOOK: (id: string) => ['/api/notebooks', id],
  NOTEBOOK_CELLS: (id: string) => ['/api/notebooks', id, 'cells'],
  AI_SESSION: (id: string) => ['/api/ai/sessions', id],
  AI_MESSAGES: (sessionId: string) => ['/api/ai/sessions', sessionId, 'messages'],
  KNOWLEDGE_CONTEXT: (notebookId: string) => ['/api/knowledge', notebookId],
} as const;
