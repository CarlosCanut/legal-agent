export interface LegalChunkInsertRow {
  citation_label: string;
  content: string;
  document_title: string;
  embedding: string;
  source_path: string;
  tenant_id: string | null;
}

export interface MatchedLegalChunkRow {
  citation_label: string;
  content: string;
  document_title: string;
  id: string;
  similarity: number;
  source_path: string;
  tenant_id: string | null;
}

export interface CitationLookupRow {
  citation_label: string;
  content: string;
  document_title: string;
  id: string;
  source_path: string;
  tenant_id: string | null;
}

export interface TenantOption {
  name: string;
  slug: string;
}

export interface CitationLookupParams {
  citationId: string;
  tenantSlug: string;
}
