import type { ProviderModelSelection } from "@/lib/ai/types";

const MODEL_KEY_SEPARATOR = "::";

export function buildModelKey(selection: ProviderModelSelection): string {
  return `${selection.providerId}${MODEL_KEY_SEPARATOR}${selection.modelId}`;
}

export function parseModelKey(value: string): ProviderModelSelection | null {
  const [providerId, ...rest] = value.split(MODEL_KEY_SEPARATOR);

  if (
    (providerId !== "openai" && providerId !== "ollama") ||
    rest.length === 0
  ) {
    return null;
  }

  return {
    providerId,
    modelId: rest.join(MODEL_KEY_SEPARATOR),
  };
}
