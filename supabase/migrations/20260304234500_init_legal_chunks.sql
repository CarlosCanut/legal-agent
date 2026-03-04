create extension if not exists pgcrypto;
create extension if not exists vector;

create table if not exists public.legal_chunks (
  id uuid primary key default gen_random_uuid(),
  document_title text not null,
  source_path text not null,
  citation_label text not null,
  content text not null,
  tenant_id text,
  embedding vector(1536) not null
);

create index if not exists legal_chunks_tenant_id_idx
  on public.legal_chunks (tenant_id);

create index if not exists legal_chunks_embedding_ivfflat_idx
  on public.legal_chunks
  using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

create or replace function public.match_legal_chunks(
  query_embedding vector(1536),
  match_threshold float,
  match_count int,
  p_tenant_id text default null
)
returns table (
  id uuid,
  document_title text,
  source_path text,
  citation_label text,
  content text,
  tenant_id text,
  similarity float
)
language sql
stable
as $$
  select
    lc.id,
    lc.document_title,
    lc.source_path,
    lc.citation_label,
    lc.content,
    lc.tenant_id,
    1 - (lc.embedding <=> query_embedding) as similarity
  from public.legal_chunks as lc
  where (
    (p_tenant_id is null and lc.tenant_id is null)
    or (p_tenant_id is not null and lc.tenant_id = p_tenant_id)
  )
  and 1 - (lc.embedding <=> query_embedding) >= match_threshold
  order by lc.embedding <=> query_embedding asc
  limit greatest(match_count, 1);
$$;
