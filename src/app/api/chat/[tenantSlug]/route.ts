import {
  convertToModelMessages,
  stepCountIs,
  streamText,
  type UIMessage,
} from "ai";
import { NextResponse } from "next/server";
import { parseModelKey } from "@/lib/ai/model-selection";
import { createModel, listModels } from "@/lib/ai/provider";
import { hasTenant } from "@/lib/rag-service";
import { createTenantTools, TOOL_METADATA } from "@/lib/tools/rag-tool";
import type { ChatRequestBody, RouteContext, ToolOutputRow } from "./types";

export const runtime = "nodejs";

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isUiMessageArray(messages: unknown[]): messages is UIMessage[] {
  return messages.every((message) => {
    if (!message || typeof message !== "object") {
      return false;
    }

    const candidate = message as { role?: unknown; parts?: unknown };
    return typeof candidate.role === "string" && Array.isArray(candidate.parts);
  });
}

function parseChatRequestBody(value: unknown): ChatRequestBody | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const candidate = value as Record<string, unknown>;
  if (
    !(Array.isArray(candidate.messages) && isNonEmptyString(candidate.model))
  ) {
    return null;
  }

  return {
    messages: candidate.messages,
    model: candidate.model.trim(),
  };
}

function buildSystemPrompt(tenantSlug: string): string {
  return [
    "You are a document-grounded legal assistant.",
    `Current tenant workspace: ${tenantSlug}.`,
    "Use available tools to retrieve evidence before answering.",
    "If retrieved context is insufficient, say evidence is missing.",
    "Use inline citations like [1], [2].",
    "In Sources, list citations as markdown links: [citationLabel](citationUrl).",
  ].join("\n");
}

function parseToolOutput(output: unknown): ToolOutputRow[] {
  if (!output || typeof output !== "object") {
    return [];
  }

  const candidate = output as {
    results?: unknown;
  };
  if (!Array.isArray(candidate.results)) {
    return [];
  }

  return candidate.results
    .filter((result) => Boolean(result) && typeof result === "object")
    .map((result) => result as ToolOutputRow);
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const { tenantSlug: rawTenantSlug } = await params;
    const tenantSlug = rawTenantSlug?.trim();
    if (!tenantSlug) {
      return jsonError("Unknown tenant slug.", 400);
    }

    const body = parseChatRequestBody(await request.json());
    if (!body) {
      return jsonError("Invalid chat request payload.", 400);
    }

    if (!isUiMessageArray(body.messages)) {
      return jsonError("Invalid chat request payload.", 400);
    }

    const selection = parseModelKey(body.model);
    if (!selection) {
      return jsonError("Invalid model selection.", 400);
    }

    const tenantExists = await hasTenant(tenantSlug);
    if (!tenantExists) {
      return jsonError("Unknown tenant slug.", 400);
    }

    const modelCatalog = await listModels();

    if (modelCatalog.models.length === 0) {
      return jsonError("No configured providers are currently available.", 503);
    }

    const selectedModel = modelCatalog.models.find(
      (model) =>
        model.providerId === selection.providerId &&
        model.modelId === selection.modelId
    );
    if (!selectedModel) {
      return jsonError(
        "The selected model is unavailable. Refresh the page and try again.",
        400
      );
    }

    const tools = createTenantTools(tenantSlug);
    const result = streamText({
      model: createModel(selection),
      system: buildSystemPrompt(tenantSlug),
      messages: await convertToModelMessages(body.messages, { tools }),
      tools,
      temperature: 0.2,
      stopWhen: stepCountIs(4),
      onStepFinish: (step) => {
        for (const toolResult of step.toolResults) {
          const metadata =
            TOOL_METADATA[toolResult.toolName as keyof typeof TOOL_METADATA];
          const resultRows = parseToolOutput(toolResult.output);
          const query =
            toolResult.input &&
            typeof toolResult.input === "object" &&
            "query" in toolResult.input &&
            typeof toolResult.input.query === "string"
              ? toolResult.input.query
              : null;

          console.info("[agent:tool]", {
            event: "tool_call_finished",
            stepNumber: step.stepNumber,
            toolName: toolResult.toolName,
            title: metadata?.title ?? toolResult.toolName,
            description: metadata?.description ?? "",
            query,
            resultCount: resultRows.length,
            topCitationId: resultRows[0]?.citationId ?? null,
            topCitationUrl: resultRows[0]?.citationUrl ?? null,
            usage: {
              inputTokens: step.usage.inputTokens ?? null,
              outputTokens: step.usage.outputTokens ?? null,
              totalTokens: step.usage.totalTokens ?? null,
            },
            finishReason: step.finishReason,
          });
        }
      },
    });

    return result.toUIMessageStreamResponse({
      sendReasoning: false,
      onError: () => "The legal assistant failed while generating a response.",
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return jsonError("Invalid chat request payload.", 400);
    }

    if (
      error instanceof Error &&
      error.message === "OpenAI is not configured."
    ) {
      return jsonError(error.message, 503);
    }

    console.error(error);
    return jsonError("Unexpected server error.", 500);
  }
}
