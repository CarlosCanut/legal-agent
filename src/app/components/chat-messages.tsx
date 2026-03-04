"use client";

import hardenReactMarkdown from "harden-react-markdown";
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { ChatMessagesProps, CitationDetail } from "./types";

const HardenedMarkdown = hardenReactMarkdown(ReactMarkdown);
const MARKDOWN_PLUGINS = [remarkGfm];

function openLocalFileInNewWindow(
  localFileUrl: string,
  fallbackUrl: string
): void {
  const popup = window.open(localFileUrl, "_blank", "noopener,noreferrer");
  if (!popup) {
    window.open(fallbackUrl, "_blank", "noopener,noreferrer");
  }
}

/**
 * Extracts the visible text parts from one UI message.
 */
function getMessageContent(
  message: ChatMessagesProps["messages"][number]
): string {
  const parts: string[] = [];

  for (const part of message.parts) {
    if (part.type === "text") {
      parts.push(part.text);
    }
  }

  return parts.join("\n\n").trim();
}

function parseCitationIdFromHref(
  href: string,
  tenantSlug: string
): string | null {
  try {
    const url = new URL(href, window.location.origin);
    const pathParts = url.pathname.split("/").filter(Boolean);

    if (
      pathParts.length === 3 &&
      pathParts[0] === tenantSlug &&
      pathParts[1] === "citation" &&
      pathParts[2]
    ) {
      return decodeURIComponent(pathParts[2]);
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Renders the chat transcript and lazy-loads citation details on click.
 */
export default function ChatMessages({
  messages,
  tenantSlug,
}: ChatMessagesProps) {
  const [citationDetail, setCitationDetail] = useState<CitationDetail | null>(
    null
  );
  const [citationError, setCitationError] = useState<string | null>(null);
  const [isCitationLoading, setIsCitationLoading] = useState(false);

  async function openCitation(citationId: string): Promise<void> {
    setIsCitationLoading(true);
    setCitationError(null);

    try {
      const response = await fetch(
        `/api/citation/${encodeURIComponent(tenantSlug)}/${encodeURIComponent(citationId)}`
      );
      if (!response.ok) {
        throw new Error("Unable to load citation details.");
      }

      const detail = (await response.json()) as CitationDetail;
      setCitationDetail(detail);
    } catch (error) {
      setCitationError(
        error instanceof Error
          ? error.message
          : "Unable to load citation details."
      );
      setCitationDetail(null);
    } finally {
      setIsCitationLoading(false);
    }
  }

  function closeCitationModal(): void {
    setCitationDetail(null);
    setCitationError(null);
    setIsCitationLoading(false);
  }

  const showModal =
    isCitationLoading || citationError !== null || citationDetail !== null;

  return (
    <>
      <div className="flex flex-col gap-4 pb-2">
        {messages.map((message) => {
          const content = getMessageContent(message);
          const isUserMessage = message.role === "user";
          const alignmentClassName = isUserMessage
            ? "justify-end"
            : "justify-start";
          const bubbleClassName = isUserMessage
            ? "bg-zinc-900 text-white"
            : "border border-zinc-200 bg-white text-zinc-950";

          if (!content) {
            return null;
          }

          return (
            <div className={`flex ${alignmentClassName}`} key={message.id}>
              <article
                aria-label={
                  isUserMessage ? "User message" : "Assistant message"
                }
                className={`min-w-0 max-w-[85%] rounded-2xl px-4 py-3 shadow-sm ${bubbleClassName}`}
              >
                <div className="min-w-0 break-words text-sm leading-7 [&_a]:underline [&_p:not(:first-child)]:mt-3 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-zinc-950 [&_pre]:p-3 [&_pre]:text-zinc-100">
                  <HardenedMarkdown
                    allowedLinkPrefixes={["*"]}
                    components={{
                      a: ({ href, children, ...props }) => {
                        const citationId =
                          typeof href === "string"
                            ? parseCitationIdFromHref(href, tenantSlug)
                            : null;

                        if (citationId) {
                          return (
                            <a
                              href={href}
                              onClick={async (event) => {
                                event.preventDefault();
                                await openCitation(citationId);
                              }}
                              {...props}
                            >
                              {children}
                            </a>
                          );
                        }

                        return (
                          <a
                            href={href}
                            rel="noopener noreferrer"
                            target="_blank"
                            {...props}
                          >
                            {children}
                          </a>
                        );
                      },
                    }}
                    linkBlockPolicy="text-only"
                    remarkPlugins={MARKDOWN_PLUGINS}
                  >
                    {content}
                  </HardenedMarkdown>
                </div>
              </article>
            </div>
          );
        })}
      </div>

      {showModal ? (
        <div
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          role="dialog"
        >
          <div className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-semibold text-lg text-zinc-950">
                Citation Details
              </h2>
              <button
                className="rounded-md border border-zinc-200 px-2 py-1 text-xs text-zinc-700 transition hover:bg-zinc-50"
                onClick={closeCitationModal}
                type="button"
              >
                Close
              </button>
            </div>

            {isCitationLoading ? (
              <p className="mt-4 text-sm text-zinc-600">Loading citation…</p>
            ) : null}

            {citationError ? (
              <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-800 text-sm">
                {citationError}
              </p>
            ) : null}

            {citationDetail ? (
              <div className="mt-4 space-y-3">
                <p className="font-medium text-base text-zinc-950">
                  {citationDetail.citationLabel}
                </p>
                <p className="text-sm text-zinc-600">
                  Section: {citationDetail.sectionTitle || "No section title"}
                </p>
                <p className="text-sm text-zinc-600">
                  Document: {citationDetail.documentTitle}
                </p>
                <p className="text-sm text-zinc-600">
                  Source path: {citationDetail.sourcePath}
                </p>
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-900 leading-7">
                  {citationDetail.content}
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    className="inline-block rounded-xl border border-zinc-200 bg-white px-3 py-2 font-medium text-sm text-zinc-900 transition hover:bg-zinc-50"
                    href={citationDetail.localFileUrl}
                    onClick={(event) => {
                      event.preventDefault();
                      openLocalFileInNewWindow(
                        citationDetail.localFileUrl,
                        citationDetail.documentUrl
                      );
                    }}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Open local file
                  </a>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
