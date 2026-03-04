import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";
import { createOllama } from "ai-sdk-ollama";
import type {
  ChatModelCatalog,
  ChatModelDescriptor,
  OllamaTagsResponse,
  ProviderId,
  ProviderModelSelection,
} from "@/lib/ai/types";
import { ALLOWED_MODELS, OLLAMA_DISCOVERY_TIMEOUT_MS } from "@/lib/constants";

const TRAILING_SLASHES_REGEX = /\/+$/;

function normalizeOptionalString(
  value: string | undefined
): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function getDefaultProvider(): ProviderId {
  return process.env.DEFAULT_PROVIDER?.trim() === "openai"
    ? "openai"
    : "ollama";
}

function getOllamaBaseUrl(): string {
  return (
    process.env.OLLAMA_BASE_URL?.trim() || "http://localhost:11434"
  ).replace(TRAILING_SLASHES_REGEX, "");
}

function dedupeModels(models: ChatModelDescriptor[]): ChatModelDescriptor[] {
  const seen = new Set<string>();
  const unique: ChatModelDescriptor[] = [];

  for (const model of models) {
    const key = `${model.providerId}::${model.modelId}`;
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    unique.push(model);
  }

  return unique;
}

function buildChatModelCatalog(
  models: ChatModelDescriptor[],
  defaultProvider: ProviderId,
  defaultModel?: string
): ChatModelCatalog {
  const sortedModels = dedupeModels(models).toSorted((left, right) => {
    if (left.providerId === right.providerId) {
      return left.label.localeCompare(right.label);
    }

    if (left.providerId === defaultProvider) {
      return -1;
    }

    if (right.providerId === defaultProvider) {
      return 1;
    }

    return left.providerId.localeCompare(right.providerId);
  });

  const defaultSelection =
    sortedModels.find(
      (model) =>
        Boolean(defaultModel) &&
        model.providerId === defaultProvider &&
        model.modelId === defaultModel
    ) ??
    sortedModels.find((model) => model.providerId === defaultProvider) ??
    sortedModels[0] ??
    null;

  return {
    models: sortedModels,
    defaultSelection: defaultSelection
      ? {
          providerId: defaultSelection.providerId,
          modelId: defaultSelection.modelId,
        }
      : null,
  };
}

async function discoverOllamaModels(): Promise<ChatModelDescriptor[]> {
  try {
    const response = await fetch(`${getOllamaBaseUrl()}/api/tags`, {
      signal: AbortSignal.timeout(OLLAMA_DISCOVERY_TIMEOUT_MS),
    });

    if (!response.ok) {
      return [];
    }

    const payload = (await response.json()) as OllamaTagsResponse;
    const allowed = new Set<string>(ALLOWED_MODELS.ollama);
    const discovered = [
      ...new Set((payload.models ?? []).map((model) => model.name)),
    ]
      .filter((modelId) => allowed.has(modelId))
      .toSorted();

    return discovered.map((modelId) => ({
      providerId: "ollama" as const,
      modelId,
      label: modelId,
    }));
  } catch {
    return [];
  }
}

export async function listModels(): Promise<ChatModelCatalog> {
  const models: ChatModelDescriptor[] = [];

  if (normalizeOptionalString(process.env.OPENAI_API_KEY)) {
    models.push(
      ...ALLOWED_MODELS.openai.map((modelId) => ({
        providerId: "openai" as const,
        modelId,
        label: modelId,
      }))
    );
  }

  models.push(...(await discoverOllamaModels()));

  return buildChatModelCatalog(
    models,
    getDefaultProvider(),
    normalizeOptionalString(process.env.DEFAULT_MODEL)
  );
}

export function createModel(selection: ProviderModelSelection): LanguageModel {
  if (selection.providerId === "openai") {
    const apiKey = normalizeOptionalString(process.env.OPENAI_API_KEY);
    if (!apiKey) {
      throw new Error("OpenAI is not configured.");
    }

    const openai = createOpenAI({ apiKey });
    return openai(selection.modelId);
  }

  const ollama = createOllama({
    baseURL: getOllamaBaseUrl(),
  });
  return ollama(selection.modelId, {
    reliableToolCalling: true,
  });
}
