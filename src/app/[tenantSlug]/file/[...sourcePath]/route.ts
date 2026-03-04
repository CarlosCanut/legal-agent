import fs from "node:fs/promises";
import { resolveStoredSourcePathToAbsolute } from "@/lib/corpus-paths";
import type { RouteContext } from "./types";

function isSafeSegment(segment: string): boolean {
  return (
    Boolean(segment) &&
    segment !== "." &&
    segment !== ".." &&
    !segment.includes("\0")
  );
}

function isAllowedTenantPrefix(
  tenantSlug: string,
  firstSegment: string
): boolean {
  return firstSegment === "general" || firstSegment === tenantSlug;
}

function buildNotFoundResponse() {
  return new Response("Not found", { status: 404 });
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { tenantSlug: rawTenantSlug, sourcePath } = await params;
  const tenantSlug = rawTenantSlug?.trim();

  if (!(tenantSlug && Array.isArray(sourcePath)) || sourcePath.length === 0) {
    return buildNotFoundResponse();
  }

  if (!sourcePath.every(isSafeSegment)) {
    return buildNotFoundResponse();
  }

  const [firstSegment] = sourcePath;
  if (!(firstSegment && isAllowedTenantPrefix(tenantSlug, firstSegment))) {
    return buildNotFoundResponse();
  }

  const joinedSourcePath = sourcePath.join("/");
  if (!joinedSourcePath.toLowerCase().endsWith(".md")) {
    return buildNotFoundResponse();
  }

  const absolutePath = await resolveStoredSourcePathToAbsolute(
    `/data/${joinedSourcePath}`
  );
  if (!absolutePath) {
    return buildNotFoundResponse();
  }

  let content: string;
  try {
    content = await fs.readFile(absolutePath, "utf8");
  } catch {
    return buildNotFoundResponse();
  }

  return new Response(content, {
    status: 200,
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "x-content-type-options": "nosniff",
    },
  });
}
