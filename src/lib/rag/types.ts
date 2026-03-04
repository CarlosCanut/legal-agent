export interface RagResult {
  citationId: string;
  citationLabel: string;
  content: string;
  scope: "shared" | "tenant";
  sourcePath: string;
  title: string;
}

export interface CitationDetail {
  citationLabel: string;
  content: string;
  documentTitle: string;
  id: string;
  sectionTitle: string | null;
  sourcePath: string;
}

export interface RagSearchResponse {
  results: RagResult[];
}

export interface ScopedSearchParams {
  query: string;
  tenantId: string | null;
}

export interface TenantSearchParams {
  query: string;
  tenantSlug: string;
}
