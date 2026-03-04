import fs from "node:fs/promises";
import path from "node:path";

const DATA_ROOT = path.resolve(process.cwd(), "data");
const BACKSLASH_REGEX = /\\/g;
const LEADING_SLASHES_REGEX = /^\/+/;

function isWithinRoot(rootPath: string, candidatePath: string): boolean {
  return (
    candidatePath === rootPath ||
    candidatePath.startsWith(`${rootPath}${path.sep}`)
  );
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export function normalizeStoredSourcePath(sourcePath: string): string {
  const normalized = sourcePath
    .replace(BACKSLASH_REGEX, "/")
    .trim()
    .replace(LEADING_SLASHES_REGEX, "");

  if (normalized.startsWith("data/")) {
    return normalized.slice("data/".length);
  }

  return "";
}

export function toSourcePathRouteSegments(sourcePath: string): string[] {
  return normalizeStoredSourcePath(sourcePath).split("/").filter(Boolean);
}

export async function resolveStoredSourcePathToAbsolute(
  sourcePath: string
): Promise<string | null> {
  const relativeSourcePath = normalizeStoredSourcePath(sourcePath);
  if (!relativeSourcePath) {
    return null;
  }

  const absolutePath = path.resolve(DATA_ROOT, relativeSourcePath);
  if (!isWithinRoot(DATA_ROOT, absolutePath)) {
    return null;
  }
  if (await fileExists(absolutePath)) {
    return absolutePath;
  }

  return null;
}
