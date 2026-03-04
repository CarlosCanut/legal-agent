import type { Dirent } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { GENERAL_FOLDER, SUPPORTED_EXTENSION } from "@/lib/constants";
import type {
  ChunkDraft,
  LoadedDocument,
  MarkdownFile,
  MarkdownSection,
  ParsedFrontmatter,
} from "@/lib/db/types";
import { embedText } from "@/lib/rag-service";
import {
  legalChunkRepository,
  toVectorLiteral,
} from "@/repositories/legal-chunk-repository";
import type { LegalChunkInsertRow } from "@/repositories/types";

const CHUNK_SIZE = 1200;
const INSERT_BATCH_SIZE = 200;
const DEFAULT_DATA_ROOT = "data";
const SECTION_HEADING_REGEX = /^#{1,6}\s+(.+)$/;
const DOCUMENT_HEADING_REGEX = /^#\s+(.+)$/m;
const MARKDOWN_EXTENSION_REGEX = /\.md$/i;

function normalizeBody(value: string): string {
  return value
    .replaceAll("\r\n", "\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

/**
 * Parses optional frontmatter keys used by this toy corpus.
 */
function parseFrontmatter(source: string): {
  body: string;
  frontmatter: ParsedFrontmatter;
} {
  if (!source.startsWith("---\n")) {
    return { body: normalizeBody(source), frontmatter: {} };
  }

  const closingIndex = source.indexOf("\n---\n");
  if (closingIndex === -1) {
    return { body: normalizeBody(source), frontmatter: {} };
  }

  const rawFrontmatter = source.slice(4, closingIndex);
  const frontmatter = rawFrontmatter
    .split("\n")
    .reduce<ParsedFrontmatter>((accumulator, line) => {
      const [rawKey, ...rawValue] = line.split(":");
      const key = rawKey?.trim();
      const value = rawValue.join(":").trim();

      if (!(key && value)) {
        return accumulator;
      }

      if (key === "title") {
        accumulator[key] = value;
      }

      return accumulator;
    }, {});

  return {
    body: normalizeBody(source.slice(closingIndex + 5)),
    frontmatter,
  };
}

async function isDirectory(absolutePath: string): Promise<boolean> {
  try {
    const stats = await fs.stat(absolutePath);
    return stats.isDirectory();
  } catch {
    return false;
  }
}

async function resolveCorpusRoot(): Promise<string | null> {
  const corpusRoot = path.join(process.cwd(), DEFAULT_DATA_ROOT);
  return (await isDirectory(corpusRoot)) ? corpusRoot : null;
}

/**
 * Scans markdown files in data/{folder}/{file}.md.
 */
async function listMarkdownFiles(corpusRoot: string): Promise<MarkdownFile[]> {
  let folderEntries: Dirent[];

  try {
    folderEntries = await fs.readdir(corpusRoot, { withFileTypes: true });
  } catch {
    return [];
  }

  const filesByFolder = await Promise.all(
    folderEntries
      .filter((entry) => entry.isDirectory())
      .map(async (folderEntry) => {
        const folderPath = path.join(corpusRoot, folderEntry.name);
        const entries = await fs.readdir(folderPath, { withFileTypes: true });

        return entries
          .filter(
            (entry) =>
              entry.isFile() &&
              entry.name.toLowerCase().endsWith(SUPPORTED_EXTENSION)
          )
          .map((entry) => ({
            absolutePath: path.join(folderPath, entry.name),
            folderName: folderEntry.name,
            fileName: entry.name,
          }));
      })
  );

  return filesByFolder
    .flat()
    .sort((left, right) =>
      `${left.folderName}/${left.fileName}`.localeCompare(
        `${right.folderName}/${right.fileName}`
      )
    );
}

function parseSections(body: string): MarkdownSection[] {
  const lines = body.split("\n");
  const sections: MarkdownSection[] = [];
  let sectionTitle: string | null = null;
  let sectionLines: string[] = [];

  const flushSection = () => {
    const content = sectionLines.join("\n").trim();
    if (content) {
      sections.push({ sectionTitle, content });
    }
    sectionLines = [];
  };

  for (const rawLine of lines) {
    const headingMatch = rawLine.trim().match(SECTION_HEADING_REGEX);

    if (headingMatch) {
      flushSection();
      sectionTitle = headingMatch[1]?.trim() || null;
      continue;
    }

    sectionLines.push(rawLine);
  }

  flushSection();
  return sections;
}

function splitSectionContent(content: string): string[] {
  if (content.length <= CHUNK_SIZE) {
    return [content];
  }

  const chunks: string[] = [];

  for (let start = 0; start < content.length; start += CHUNK_SIZE) {
    const chunk = content.slice(start, start + CHUNK_SIZE).trim();
    if (chunk) {
      chunks.push(chunk);
    }
  }

  return chunks;
}

function resolveDocumentTitle(
  body: string,
  fileName: string,
  frontmatterTitle?: string
): string {
  const headingTitle = body.match(DOCUMENT_HEADING_REGEX)?.[1]?.trim();
  return (
    frontmatterTitle?.trim() ||
    headingTitle ||
    fileName.replace(MARKDOWN_EXTENSION_REGEX, "")
  );
}

function chunkSections(document: LoadedDocument): ChunkDraft[] {
  const chunks: ChunkDraft[] = [];
  let chunkIndex = 0;

  for (const section of document.sections) {
    for (const content of splitSectionContent(section.content)) {
      const citationLabel = section.sectionTitle
        ? `${document.documentTitle} - ${section.sectionTitle}`
        : `${document.documentTitle} - Chunk ${chunkIndex + 1}`;

      chunks.push({
        tenantId: document.tenantId,
        sourcePath: document.sourcePath,
        documentTitle: document.documentTitle,
        content,
        citationLabel,
      });
      chunkIndex += 1;
    }
  }

  return chunks;
}

async function readDocument(
  file: MarkdownFile
): Promise<LoadedDocument | null> {
  const source = await fs.readFile(file.absolutePath, "utf8");
  const { body, frontmatter } = parseFrontmatter(source);
  const sections = parseSections(body);

  if (sections.length === 0) {
    return null;
  }

  return {
    tenantId: file.folderName === GENERAL_FOLDER ? null : file.folderName,
    sourcePath: `/data/${file.folderName}/${file.fileName}`,
    documentTitle: resolveDocumentTitle(body, file.fileName, frontmatter.title),
    sections,
  };
}

function buildRows(documents: LoadedDocument[]): LegalChunkInsertRow[] {
  const chunkDrafts = documents.flatMap(chunkSections);

  return chunkDrafts.map((chunk) => ({
    tenant_id: chunk.tenantId,
    source_path: chunk.sourcePath,
    document_title: chunk.documentTitle,
    content: chunk.content,
    citation_label: chunk.citationLabel,
    embedding: toVectorLiteral(embedText(chunk.content)),
  }));
}

/**
 * Rebuilds legal chunks from local markdown files under data/*.
 */
export async function ingestDatabase(): Promise<void> {
  const corpusRoot = await resolveCorpusRoot();
  if (!corpusRoot) {
    await legalChunkRepository.deleteAllChunks();
    console.log("Ingestion complete: 0 documents, 0 chunks");
    return;
  }

  const files = await listMarkdownFiles(corpusRoot);
  const documents = (
    await Promise.all(files.map((file) => readDocument(file)))
  ).filter((document): document is LoadedDocument => document !== null);
  const rows = buildRows(documents);

  await legalChunkRepository.deleteAllChunks();
  if (rows.length > 0) {
    for (let index = 0; index < rows.length; index += INSERT_BATCH_SIZE) {
      await legalChunkRepository.insertChunks(
        rows.slice(index, index + INSERT_BATCH_SIZE)
      );
    }
  }

  console.log(
    `Ingestion complete: ${documents.length} documents, ${rows.length} chunks`
  );
}
