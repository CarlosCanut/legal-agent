"use client";

import { SendHorizontal } from "lucide-react";
import type { FormEvent, KeyboardEvent as ReactKeyboardEvent } from "react";
import { Button } from "@/app/components/ui/button";
import type { ChatInputProps } from "./types";

export default function ChatInput({
  input,
  disabled = false,
  onInputChange,
  onSubmit,
}: ChatInputProps) {
  const canSubmit = input.trim().length > 0 && !disabled;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }

    await onSubmit();
  };

  return (
    <form className="space-y-2" onSubmit={handleSubmit}>
      <label
        className="block font-medium text-sm text-zinc-700"
        htmlFor="chat-message"
      >
        Message
      </label>
      <div className="flex items-end gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-3">
        <textarea
          autoComplete="off"
          className="min-h-28 flex-1 resize-none rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-none transition placeholder:text-zinc-400 focus-visible:border-zinc-950 focus-visible:ring-2 focus-visible:ring-zinc-300 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={disabled}
          id="chat-message"
          name="message"
          onChange={(event) => onInputChange(event.currentTarget.value)}
          onKeyDown={async (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
            if (event.key === "Enter" && !event.shiftKey && canSubmit) {
              event.preventDefault();
              await onSubmit();
            }
          }}
          placeholder="Ask a question about this law firm workspace…"
          rows={4}
          value={input}
        />
        <Button
          aria-label="Send message"
          className="shrink-0 self-end"
          disabled={!canSubmit}
          size="icon"
          type="submit"
        >
          <SendHorizontal aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </form>
  );
}
