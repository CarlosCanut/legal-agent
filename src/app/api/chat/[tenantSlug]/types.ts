export interface ChatRequestBody {
  messages: unknown[];
  model: string;
}

export interface RouteContext {
  params: Promise<{
    tenantSlug: string;
  }>;
}

export interface ToolOutputRow {
  citationId?: string;
  citationUrl?: string;
}
