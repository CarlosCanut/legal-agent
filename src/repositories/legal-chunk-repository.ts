import { supabase } from "@/lib/supabase";
import type {
  CitationLookupParams,
  CitationLookupRow,
  LegalChunkInsertRow,
  MatchedLegalChunkRow,
} from "@/repositories/types";

function toVectorLiteral(values: number[]): string {
  return `[${values.join(",")}]`;
}

function throwIfError(
  error: { message: string } | null,
  message: string
): void {
  if (error) {
    throw new Error(`${message}: ${error.message}`);
  }
}

export const legalChunkRepository = {
  async insertChunks(chunks: LegalChunkInsertRow[]): Promise<void> {
    if (chunks.length === 0) {
      return;
    }

    const { error } = await supabase.from("legal_chunks").insert(chunks);
    throwIfError(error, "Failed to insert legal chunks");
  },

  async deleteAllChunks(): Promise<void> {
    const { error } = await supabase
      .from("legal_chunks")
      .delete()
      .not("id", "is", null);
    throwIfError(error, "Failed to clear legal chunks");
  },

  async searchChunks(
    queryEmbedding: number[],
    tenantId: string | null,
    topK: number,
    minScore: number
  ): Promise<MatchedLegalChunkRow[]> {
    const { data, error } = await supabase.rpc("match_legal_chunks", {
      query_embedding: toVectorLiteral(queryEmbedding),
      match_threshold: minScore,
      match_count: topK,
      p_tenant_id: tenantId,
    });

    throwIfError(error, "Failed to search legal chunks");
    return (data ?? []) as MatchedLegalChunkRow[];
  },

  async hasTenant(tenantSlug: string): Promise<boolean> {
    const { data, error } = await supabase
      .from("legal_chunks")
      .select("id")
      .eq("tenant_id", tenantSlug)
      .limit(1);

    throwIfError(error, "Failed to check tenant");
    return (data?.length ?? 0) > 0;
  },

  async listTenantIds(): Promise<string[]> {
    const { data, error } = await supabase
      .from("legal_chunks")
      .select("tenant_id")
      .not("tenant_id", "is", null)
      .order("tenant_id", { ascending: true });

    throwIfError(error, "Failed to list tenants");

    const rows = (data ?? []) as Array<{ tenant_id: string | null }>;
    return [
      ...new Set(
        rows
          .map((row) => row.tenant_id)
          .filter((value): value is string => Boolean(value))
      ),
    ];
  },

  async getCitationById(
    params: CitationLookupParams
  ): Promise<CitationLookupRow | null> {
    const { data, error } = await supabase
      .from("legal_chunks")
      .select(
        "id, citation_label, content, source_path, document_title, tenant_id"
      )
      .eq("id", params.citationId)
      .maybeSingle();

    throwIfError(error, "Failed to fetch citation");

    if (!data) {
      return null;
    }

    const row = data as CitationLookupRow;
    if (row.tenant_id !== null && row.tenant_id !== params.tenantSlug) {
      return null;
    }

    return row;
  },
};

export { toVectorLiteral };
