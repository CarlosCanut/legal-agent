import { pathToFileURL } from "node:url";
import { NextResponse } from "next/server";
import {
  resolveStoredSourcePathToAbsolute,
  toSourcePathRouteSegments,
} from "@/lib/corpus-paths";
import { getCitationById, hasTenant } from "@/lib/rag-service";
import type { RouteContext } from "./types";

function buildDocumentUrl(tenantSlug: string, sourcePath: string): string {
  const encodedSourcePath = toSourcePathRouteSegments(sourcePath)
    .map(encodeURIComponent)
    .join("/");
  return `/${encodeURIComponent(tenantSlug)}/file/${encodedSourcePath}`;
}

async function buildLocalFileUrl(sourcePath: string): Promise<string | null> {
  const absolutePath = await resolveStoredSourcePathToAbsolute(sourcePath);
  if (!absolutePath) {
    return null;
  }
  return pathToFileURL(absolutePath).toString();
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { tenantSlug: rawTenantSlug, citationId: rawCitationId } = await params;
  const tenantSlug = rawTenantSlug?.trim();
  const citationId = rawCitationId?.trim();

  if (!(tenantSlug && citationId)) {
    return jsonError("Citation not found.", 404);
  }

  const tenantExists = await hasTenant(tenantSlug);
  if (!tenantExists) {
    return jsonError("Citation not found.", 404);
  }

  const citation = await getCitationById({
    tenantSlug,
    citationId,
  });
  if (!citation) {
    return jsonError("Citation not found.", 404);
  }

  const localFileUrl = await buildLocalFileUrl(citation.sourcePath);
  if (!localFileUrl) {
    return jsonError("Citation not found.", 404);
  }

  return NextResponse.json({
    ...citation,
    localFileUrl,
    documentUrl: buildDocumentUrl(tenantSlug, citation.sourcePath),
  });
}
