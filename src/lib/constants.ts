export const APP_TITLE = "Legal Agent PoC";
export const GENERAL_FOLDER = "general";
export const SUPPORTED_EXTENSION = ".md";
export const CHAT_STREAM_THROTTLE_MS = 50;
export const OLLAMA_DISCOVERY_TIMEOUT_MS = 2000;
export const ALLOWED_MODELS = {
  openai: ["gpt-4.1-mini", "gpt-4.1", "gpt-4o-mini"],
  ollama: ["llama3:latest"],
} as const;
