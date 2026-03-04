import Link from "next/link";
import { notFound } from "next/navigation";
import { toSourcePathRouteSegments } from "@/lib/corpus-paths";
import { getCitationById, hasTenant } from "@/lib/rag-service";
import type { CitationPageProps } from "./types";

function buildDocumentUrl(tenantSlug: string, sourcePath: string): string {
  const encodedSourcePath = toSourcePathRouteSegments(sourcePath)
    .map(encodeURIComponent)
    .join("/");
  return `/${encodeURIComponent(tenantSlug)}/file/${encodedSourcePath}`;
}

export default async function CitationPage({ params }: CitationPageProps) {
  const { tenantSlug, citationId } = await params;
  const normalizedTenantSlug = tenantSlug?.trim();
  const normalizedCitationId = citationId?.trim();

  if (!(normalizedTenantSlug && normalizedCitationId)) {
    notFound();
  }

  const tenantExists = await hasTenant(normalizedTenantSlug);
  if (!tenantExists) {
    notFound();
  }

  const citation = await getCitationById({
    tenantSlug: normalizedTenantSlug,
    citationId: normalizedCitationId,
  });
  if (!citation) {
    notFound();
  }

  const documentUrl = buildDocumentUrl(
    normalizedTenantSlug,
    citation.sourcePath
  );

  return (
    <main className="min-h-[100dvh] bg-background px-4 py-8 text-foreground sm:px-6">
      <div className="mx-auto max-w-3xl rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
        <p className="font-medium text-xs text-zinc-500 uppercase tracking-[0.24em]">
          Citation
        </p>
        <h1 className="mt-2 font-semibold text-2xl text-zinc-950 tracking-tight">
          {citation.citationLabel}
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          Section: {citation.sectionTitle || "No section title"}
        </p>
        <p className="mt-1 text-sm text-zinc-600">
          Source path: {citation.sourcePath}
        </p>

        <article className="mt-5 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-900 leading-7">
          {citation.content}
        </article>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <a
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-medium text-sm text-zinc-900 transition hover:border-zinc-300 hover:bg-zinc-100"
            href={documentUrl}
            rel="noopener noreferrer"
            target="_blank"
          >
            Open original local file
          </a>

          <Link
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
            href={`/${normalizedTenantSlug}`}
          >
            Back to tenant chat
          </Link>
        </div>
      </div>
    </main>
  );
}
