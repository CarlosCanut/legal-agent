import { tool } from "ai";
import { z } from "zod";
import type { RagResult } from "@/lib/rag/types";
import { searchGeneralLegalDocs, searchLawFirmDocs } from "@/lib/rag-service";

export const TOOL_METADATA = {
  search_general_legal_docs: {
    title: "General Legal Search",
    description:
      "Search shared legal references available to all tenants (regulations, templates, background).",
  },
  search_law_firm_docs: {
    title: "Law Firm Document Search",
    description:
      "Search specific legal law firm's private documents (policies, contracts, playbooks).",
  },
} as const;

function buildCitationUrl(tenantSlug: string, citationId: string): string {
  return `/${encodeURIComponent(tenantSlug)}/citation/${encodeURIComponent(citationId)}`;
}

function mapToolResults(results: RagResult[], tenantSlug: string) {
  return results.map((result) => ({
    citationId: result.citationId,
    citationLabel: result.citationLabel,
    citationUrl: buildCitationUrl(tenantSlug, result.citationId),
    title: result.title,
    content: result.content,
    scope: result.scope,
  }));
}

/**
 * Creates tenant-bound tools with hardcoded scope filters.
 */
export function createTenantTools(tenantSlug: string) {
  return {
    search_general_legal_docs: tool({
      description: TOOL_METADATA.search_general_legal_docs.description,
      inputSchema: z.object({
        query: z.string().min(3),
      }),
      execute: async ({ query }) => {
        const result = await searchGeneralLegalDocs(query);

        return {
          results: mapToolResults(result.results, tenantSlug),
        };
      },
    }),
    search_law_firm_docs: tool({
      description: TOOL_METADATA.search_law_firm_docs.description,
      inputSchema: z.object({
        query: z.string().min(3),
      }),
      execute: async ({ query }) => {
        const result = await searchLawFirmDocs({ tenantSlug, query });

        return {
          results: mapToolResults(result.results, tenantSlug),
        };
      },
    }),
  };
}
