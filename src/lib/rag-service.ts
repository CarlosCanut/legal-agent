import type {
  CitationDetail,
  RagResult,
  RagSearchResponse,
  ScopedSearchParams,
  TenantSearchParams,
} from "@/lib/rag/types";
import { legalChunkRepository } from "@/repositories/legal-chunk-repository";
import type {
  CitationLookupParams,
  MatchedLegalChunkRow,
} from "@/repositories/types";

const EMBEDDING_DIMENSIONS = 1536;
const MIN_SIMILARITY = 0.2;
const TOP_K = 6;

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(value: string): string[] {
  return normalizeText(value).match(/[a-z0-9]{2,}/g) ?? [];
}

function hashToken(token: string): number {
  let hash = 2_166_136_261;

  for (let index = 0; index < token.length; index += 1) {
    // biome-ignore lint/suspicious/noBitwiseOperators: Stable hashing uses bitwise mix operations.
    hash ^= token.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }

  // biome-ignore lint/suspicious/noBitwiseOperators: Converts to unsigned 32-bit hash output.
  return hash >>> 0;
}

function normalizeVector(vector: number[]): number[] {
  let magnitudeSquared = 0;

  for (const value of vector) {
    magnitudeSquared += value * value;
  }

  const magnitude = Math.sqrt(magnitudeSquared);

  if (!Number.isFinite(magnitude) || magnitude === 0) {
    return vector;
  }

  return vector.map((value) => value / magnitude);
}

function emptyVector(): number[] {
  return Array.from({ length: EMBEDDING_DIMENSIONS }, () => 0);
}

/**
 * Creates a local embedding vector for one text input.
 */
export function embedText(text: string): number[] {
  const vector = emptyVector();
  const tokenCounts = new Map<string, number>();

  for (const token of tokenize(text)) {
    tokenCounts.set(token, (tokenCounts.get(token) ?? 0) + 1);
  }

  for (const [token, count] of tokenCounts) {
    const hash = hashToken(token);
    const primaryIndex = hash % EMBEDDING_DIMENSIONS;
    // biome-ignore lint/suspicious/noBitwiseOperators: Secondary bucket derives from hash bit mixing.
    const secondaryIndex = (((hash >>> 8) ^ hash) >>> 0) % EMBEDDING_DIMENSIONS;
    // biome-ignore lint/suspicious/noBitwiseOperators: Lowest bit toggles signed direction.
    const direction = (hash & 1) === 0 ? 1 : -1;
    const weight = 1 + Math.log(count);

    vector[primaryIndex] += direction * weight;
    vector[secondaryIndex] += direction * weight * 0.5;
  }

  return normalizeVector(vector);
}

/**
 * Checks if a tenant exists in the ingested corpus.
 */
export function hasTenant(tenantSlug: string): Promise<boolean> {
  return legalChunkRepository.hasTenant(tenantSlug);
}

/**
 * Scores and ranks chunks for one explicit retrieval scope using pgvector RPC.
 */
async function runScopedSearch(
  params: ScopedSearchParams
): Promise<RagSearchResponse> {
  const ranked = await legalChunkRepository.searchChunks(
    embedText(params.query),
    params.tenantId,
    TOP_K,
    MIN_SIMILARITY
  );

  return {
    results: ranked.map(mapMatchedLegalChunkRowToRagResult),
  };
}

function mapMatchedLegalChunkRowToRagResult(
  row: MatchedLegalChunkRow
): RagResult {
  return {
    citationId: row.id,
    title: row.document_title,
    sourcePath: row.source_path,
    citationLabel: row.citation_label,
    content: row.content,
    scope: row.tenant_id ? "tenant" : "shared",
  };
}

/**
 * Searches only the shared general legal corpus.
 */
export function searchGeneralLegalDocs(
  query: string
): Promise<RagSearchResponse> {
  return runScopedSearch({
    query,
    tenantId: null,
  });
}

/**
 * Searches only one law firm's private legal corpus.
 */
export function searchLawFirmDocs(
  params: TenantSearchParams
): Promise<RagSearchResponse> {
  return runScopedSearch({
    query: params.query,
    tenantId: params.tenantSlug,
  });
}

/**
 * Fetches one citation chunk by id with tenant access guard.
 */
export async function getCitationById(
  params: CitationLookupParams
): Promise<CitationDetail | null> {
  const row = await legalChunkRepository.getCitationById(params);

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    citationLabel: row.citation_label,
    sectionTitle: null,
    content: row.content,
    sourcePath: row.source_path,
    documentTitle: row.document_title,
  };
}
