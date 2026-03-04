"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { Loader2 } from "lucide-react";
import { startTransition, useState } from "react";
import { buildModelKey, parseModelKey } from "@/lib/ai/model-selection";
import type { ChatModelDescriptor } from "@/lib/ai/types";
import { APP_TITLE, CHAT_STREAM_THROTTLE_MS } from "@/lib/constants";
import ChatInput from "./chat-input";
import ChatMessages from "./chat-messages";
import type { AgentChatProps } from "./types";

const GENERAL_STARTER_QUESTIONS = [
  "Under GDPR Article 28, what authorization is required before appointing a subprocessor?",
  "What obligations apply to high-risk AI systems under the EU AI Act summary?",
] as const;

const TENANT_STARTER_QUESTIONS: Record<string, readonly string[]> = {
  "hamilton-brooks-llp": [
    "At Hamilton Brooks LLP, who must approve onboarding a vendor that processes client data?",
    "At Hamilton Brooks LLP, what review standard applies before sharing AI-assisted legal advice?",
  ],
  "ortega-shaw-legal": [
    "At Ortega Shaw Legal, which redlines require executive committee approval?",
    "At Ortega Shaw Legal, what controls apply to prompt and memory reuse across matters?",
  ],
};

function getStarterQuestions(tenantSlug: string): string[] {
  return [
    ...GENERAL_STARTER_QUESTIONS,
    ...(TENANT_STARTER_QUESTIONS[tenantSlug] ?? [
      "What does this tenant require before onboarding a vendor that processes personal data?",
      "What approvals are needed for material legal redlines?",
    ]),
  ];
}

/**
 * Groups available models by provider for the select control.
 */
function groupModels(
  models: ChatModelDescriptor[]
): Record<string, ChatModelDescriptor[]> {
  return models.reduce<Record<string, ChatModelDescriptor[]>>(
    (groups, model) => {
      groups[model.providerId] ||= [];
      groups[model.providerId].push(model);
      return groups;
    },
    {}
  );
}

/**
 * Renders the minimal model-scoped chat shell for one tenant route.
 */
export default function AgentChat({
  tenantSlug,
  tenantName,
  modelCatalog,
}: AgentChatProps) {
  const [selectedModelKey, setSelectedModelKey] = useState(
    modelCatalog.defaultSelection
      ? buildModelKey(modelCatalog.defaultSelection)
      : ""
  );
  const [starterQuestions] = useState(() => getStarterQuestions(tenantSlug));
  const [input, setInput] = useState("");
  const { messages, sendMessage, clearError, error, status } = useChat({
    id: `agent-chat-${tenantSlug}`,
    transport: new DefaultChatTransport({
      api: `/api/chat/${tenantSlug}`,
    }),
    experimental_throttle: CHAT_STREAM_THROTTLE_MS,
  });

  const groupedModels = groupModels(modelCatalog.models);
  const selectedModel = parseModelKey(selectedModelKey);
  const hasModels = modelCatalog.models.length > 0;
  const isBusy = status === "submitted" || status === "streaming";
  const canUseStarterQuestions = Boolean(selectedModel) && !isBusy;

  async function sendQuestion(question: string) {
    if (!selectedModel) {
      return;
    }

    const nextInput = question.trim();
    if (!nextInput) {
      return;
    }

    setInput("");
    clearError();

    await sendMessage(
      { text: nextInput },
      {
        body: {
          model: selectedModelKey,
        },
      }
    );
  }

  async function handleSubmit() {
    await sendQuestion(input);
  }

  function handleModelChange(value: string) {
    startTransition(() => {
      clearError();
      setSelectedModelKey(value);
    });
  }

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-5xl flex-col px-4 py-6 sm:px-6">
        <header className="rounded-3xl border border-zinc-200 bg-white/90 p-5 shadow-sm backdrop-blur">
          <div className="flex flex-col gap-5">
            <div>
              <p className="font-medium text-xs text-zinc-500 uppercase tracking-[0.24em]">
                Agent Demo
              </p>
              <h1 className="mt-2 font-semibold text-3xl text-zinc-950 tracking-tight">
                {APP_TITLE}
              </h1>
              <p className="mt-2 text-sm text-zinc-600 leading-6">
                Law firm workspace:{" "}
                <span className="font-medium text-zinc-900">{tenantName}</span>
              </p>
              <p className="mt-1 max-w-2xl text-sm text-zinc-600 leading-6">
                This route is tenant-isolated. The agent can search this
                firm&apos;s corpus plus the shared general corpus.
              </p>
            </div>

            <div className="space-y-2">
              <label
                className="block font-medium text-sm text-zinc-700"
                htmlFor="model-select"
              >
                Model
              </label>
              <select
                autoComplete="off"
                className={
                  "w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 shadow-sm outline-none transition focus-visible:border-zinc-950 focus-visible:ring-2 focus-visible:ring-zinc-300"
                }
                disabled={!hasModels}
                id="model-select"
                name="model"
                onChange={(event) =>
                  handleModelChange(event.currentTarget.value)
                }
                value={selectedModelKey}
              >
                {hasModels ? null : (
                  <option value="">No models available</option>
                )}
                {Object.entries(groupedModels).map(([providerId, models]) => (
                  <optgroup
                    key={providerId}
                    label={providerId === "openai" ? "OpenAI" : "Ollama"}
                  >
                    {models.map((model) => (
                      <option
                        key={`${model.providerId}-${model.modelId}`}
                        value={buildModelKey(model)}
                      >
                        {model.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>
        </header>

        <main className="mt-6 flex min-h-0 flex-1 flex-col" id="main-content">
          <section
            aria-busy={isBusy}
            className="flex min-h-0 flex-1 flex-col rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm"
          >
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 overflow-y-auto pr-1" role="log">
                {hasModels ? null : (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 text-sm">
                    No models are available. Start Ollama locally or set
                    `OPENAI_API_KEY`.
                  </div>
                )}

                {error ? (
                  <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800 text-sm">
                    {error.message}
                  </div>
                ) : null}

                {messages.length === 0 ? (
                  <div className="flex h-full min-h-[18rem] items-center justify-center px-6 text-center">
                    <div className="max-w-3xl">
                      <p className="font-medium text-xl text-zinc-950">
                        Ask a legal question for {tenantName}.
                      </p>
                      <p className="mt-3 text-sm text-zinc-600 leading-6">
                        Two questions target shared legal sources and two target
                        this tenant&apos;s private corpus.
                      </p>
                      <div className="mt-5 grid gap-2 sm:grid-cols-2">
                        {starterQuestions.map((question) => (
                          <button
                            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-left text-sm text-zinc-800 transition hover:border-zinc-300 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60"
                            disabled={!canUseStarterQuestions}
                            key={question}
                            onClick={async () => {
                              await sendQuestion(question);
                            }}
                            type="button"
                          >
                            {question}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <ChatMessages messages={messages} tenantSlug={tenantSlug} />
                )}
              </div>

              <div
                aria-live="polite"
                className="mt-4 flex min-h-6 items-center text-sm text-zinc-500"
              >
                {status === "submitted" || status === "streaming" ? (
                  <span className="flex items-center gap-2">
                    <Loader2
                      aria-hidden="true"
                      className="size-4 animate-spin"
                    />
                    {status === "submitted" ? "Submitting…" : "Streaming…"}
                  </span>
                ) : null}
              </div>

              <div className="mt-3">
                <ChatInput
                  disabled={!hasModels || isBusy}
                  input={input}
                  onInputChange={setInput}
                  onSubmit={handleSubmit}
                />
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
