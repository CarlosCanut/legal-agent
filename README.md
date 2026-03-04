# Legal Agent PoC

Toy multi-tenant legal RAG app built with Next.js 16 + Supabase Postgres
(pgvector) + Vercel AI SDK.  
Markdown source files stay local in `/data`; only chunks/metadata/vectors are
stored in Supabase.

## Requirements

- Node.js `22.x`
- `pnpm`
- Supabase CLI installed and linked to your project
- A `.env` file with:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - Optional model vars: `OPENAI_API_KEY`, `OLLAMA_BASE_URL`,
    `DEFAULT_PROVIDER`, `DEFAULT_MODEL`

## Local Run

```bash
nvm use 22
pnpm install
cp .env.example .env
pnpm db:setup
pnpm dev
```

## Database + Ingestion Commands

```bash
pnpm db:migration:new <name>  # create migration file
pnpm db:migrate               # push migrations
pnpm db:migrate:status        # list migration status
pnpm db:ingest                # parse /data and upsert chunks
pnpm db:reset                 # migrate + ingest
```

## Agent Graph Flow

```mermaid
flowchart TD
  A["User asks question in tenant route"] --> B["POST /api/chat/[tenantSlug]"]
  B --> C["Validate tenant + model selection"]
  C --> D["createModel(...) + streamText(...)"]
  D --> E{"Tool call needed?"}
  E -- "No" --> F["Stream assistant response"]
  E -- "Yes" --> G["search_general_legal_docs OR search_law_firm_docs"]
  G --> H["rag-service.ts"]
  H --> I["embedText(query)"]
  I --> J["legal-chunk-repository.searchChunks(...)"]
  J --> K["Supabase RPC: match_legal_chunks(...)"]
  K --> L["public.legal_chunks + pgvector index"]
  L --> M["Top-K scoped matches + similarity"]
  M --> N["Tool returns citation rows + URLs"]
  N --> D
  F --> O["Final answer with inline citations"]
```

## Database Schema

Source of truth migration:
- `supabase/migrations/20260304234500_init_legal_chunks.sql`

Extensions:
- `pgcrypto`
- `vector` (pgvector)

Table: `public.legal_chunks`

| column | type | notes |
| --- | --- | --- |
| `id` | `uuid` | PK, default `gen_random_uuid()` |
| `document_title` | `text` | document-level title |
| `source_path` | `text` | local path like `/data/general/doc.md` |
| `citation_label` | `text` | chunk citation label |
| `content` | `text` | chunk text |
| `tenant_id` | `text` nullable | `NULL` for shared docs, slug for tenant docs |
| `embedding` | `vector(1536)` | embedding used for retrieval |

Indexes:
- `legal_chunks_tenant_id_idx` (btree on `tenant_id`)
- `legal_chunks_embedding_ivfflat_idx` (ivfflat on `embedding vector_cosine_ops`, `lists = 100`)

RPC function:
- `public.match_legal_chunks(query_embedding vector(1536), match_threshold float, match_count int, p_tenant_id text)`
- Returns `id, document_title, source_path, citation_label, content, tenant_id, similarity`

## Vector Search Behavior

Query-time flow:
1. `rag-service.ts` computes a 1536-dim local embedding from the user query.
2. Repository calls `match_legal_chunks` via Supabase RPC.
3. PostgreSQL computes cosine distance with `<=>` and turns it into similarity:
   - `similarity = 1 - (embedding <=> query_embedding)`
4. Rows are filtered by scope:
   - If `p_tenant_id IS NULL`: only rows where `tenant_id IS NULL` (shared corpus).
   - If `p_tenant_id` has a slug: only rows where `tenant_id = p_tenant_id` (tenant corpus).
5. Rows below `match_threshold` are dropped.
6. Results are ordered by nearest cosine distance and limited by `match_count`.

Why this keeps isolation strict:
- General tool can never return tenant rows.
- Tenant tool can never return general/other-tenant rows.
- Both rules are enforced inside the SQL RPC, not only in application code.

## Project Tree

```text
.
├── .env                                 # Local runtime secrets (not committed)
├── .env.example                         # Environment template
├── .gitignore                           # Ignore rules
├── .husky/
│   └── pre-commit                       # Pre-commit hook
├── .nvmrc                               # Required Node major version
├── .vscode/
│   └── settings.json                    # Local editor settings
├── AGENTS.md                            # Agent behavior instructions for this repo
├── README.md                            # Project documentation
├── biome.jsonc                          # Lint/format configuration
├── components.json                      # UI generator config (button component setup)
├── data/
│   ├── general/
│   │   ├── ccpa-cpra-consumer-rights.md # Shared legal corpus doc
│   │   ├── eu-ai-act-risk-management.md # Shared legal corpus doc
│   │   ├── gdpr-article-28.md           # Shared legal corpus doc
│   │   ├── privacy-compliance-checklist.md # Shared legal corpus doc
│   │   └── standard-nda.md              # Shared legal corpus doc
│   ├── hamilton-brooks-llp/
│   │   ├── ai-client-confidentiality-policy.md # Tenant corpus doc
│   │   ├── technology-services-engagement-terms.md # Tenant corpus doc
│   │   └── vendor-onboarding-checklist.md # Tenant corpus doc
│   └── ortega-shaw-legal/
│       ├── matter-governance-playbook.md # Tenant corpus doc
│       └── procurement-redline-approvals.md # Tenant corpus doc
├── next-env.d.ts                        # Next.js TypeScript env declarations
├── next.config.ts                       # Next.js config
├── package.json                         # Scripts and dependencies
├── pnpm-lock.yaml                       # Locked dependency graph
├── postcss.config.mjs                   # PostCSS/Tailwind config
├── public/
│   ├── file.svg                         # Static asset
│   ├── globe.svg                        # Static asset
│   ├── next.svg                         # Static asset
│   ├── vercel.svg                       # Static asset
│   └── window.svg                       # Static asset
├── scripts/
│   ├── check-node.js                    # Enforces Node 22.x
│   └── db.sh                            # Supabase migrate/ingest shell workflow
├── src/
│   ├── app/
│   │   ├── [tenantSlug]/
│   │   │   ├── citation/[citationId]/
│   │   │   │   ├── page.tsx             # Citation detail page 
│   │   │   │   └── types.ts             # Citation page types
│   │   │   ├── file/[...sourcePath]/
│   │   │   │   ├── route.ts             # Local markdown file serving route
│   │   │   │   └── types.ts             # File route types
│   │   │   ├── page.tsx                 # Tenant chat page
│   │   │   └── types.ts                 # Tenant page types
│   │   ├── api/
│   │   │   ├── chat/[tenantSlug]/
│   │   │   │   ├── route.ts             # Streaming chat API route
│   │   │   │   └── types.ts             # Chat route types
│   │   │   └── citation/[tenantSlug]/[citationId]/
│   │   │       ├── route.ts             # Citation detail API route
│   │   │       └── types.ts             # Citation API route types
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   │   └── button.tsx           # Reusable button component
│   │   │   ├── agent-chat.tsx           # Main tenant chat UI shell
│   │   │   ├── chat-input.tsx           # Prompt input component
│   │   │   ├── chat-messages.tsx        # Message stream + citation modal
│   │   │   └── types.ts                 # UI component types
│   │   ├── favicon.ico                  # App favicon
│   │   ├── globals.css                  # Global styles
│   │   ├── layout.tsx                   # Root layout
│   │   └── page.tsx                     # Tenant selector homepage
│   ├── lib/
│   │   ├── ai/
│   │   │   ├── model-selection.ts       # Model key encode/decode helpers
│   │   │   ├── provider.ts              # listModels/createModel only
│   │   │   └── types.ts                 # AI provider/model types
│   │   ├── db/
│   │   │   ├── ingestion.ts             # Local /data markdown ingestion pipeline
│   │   │   └── types.ts                 # Ingestion types
│   │   ├── rag/
│   │   │   └── types.ts                 # RAG domain types
│   │   ├── tools/
│   │   │   └── rag-tool.ts              # Tool definitions used by the agent
│   │   ├── constants.ts                 # App constants
│   │   ├── corpus-paths.ts              # Safe local source path normalization/resolution
│   │   ├── rag-service.ts               # Search, embedding, citation retrieval service
│   │   ├── supabase.ts                  # Singleton Supabase client
│   │   └── utils.ts                     # Shared utility helpers
│   └── repositories/
│       ├── legal-chunk-repository.ts    # All Supabase legal_chunks DB operations
│       ├── legal-repository.ts          # Tenant query helpers
│       └── types.ts                     # Repository row/params/types
├── supabase/
│   ├── config.toml                      # Supabase CLI config
│   └── migrations/
│       └── 20260304234500_init_legal_chunks.sql # pgvector schema + RPC
└── tsconfig.json                        # TypeScript config
```
