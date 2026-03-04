import type { UIMessage } from "ai";
import type { ChatModelCatalog } from "@/lib/ai/types";

export type ChatMessage = UIMessage;

export interface AgentChatProps {
  modelCatalog: ChatModelCatalog;
  tenantName: string;
  tenantSlug: string;
}

export interface ChatInputProps {
  disabled?: boolean;
  input: string;
  onInputChange: (value: string) => void;
  onSubmit: () => Promise<void>;
}

export interface ChatMessagesProps {
  messages: ChatMessage[];
  tenantSlug: string;
}

export interface CitationDetail {
  citationLabel: string;
  content: string;
  documentTitle: string;
  documentUrl: string;
  id: string;
  localFileUrl: string;
  sectionTitle: string | null;
  sourcePath: string;
}
