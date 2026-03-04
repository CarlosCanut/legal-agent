export type ProviderId = "openai" | "ollama";

export interface ChatModelDescriptor {
  label: string;
  modelId: string;
  providerId: ProviderId;
}

export interface ProviderModelSelection {
  modelId: string;
  providerId: ProviderId;
}

export interface ChatModelCatalog {
  defaultSelection: ProviderModelSelection | null;
  models: ChatModelDescriptor[];
}

export interface OllamaTagsResponse {
  models?: Array<{
    name: string;
  }>;
}
