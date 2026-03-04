export interface ParsedFrontmatter {
  title?: string;
}

export interface MarkdownFile {
  absolutePath: string;
  fileName: string;
  folderName: string;
}

export interface MarkdownSection {
  content: string;
  sectionTitle: string | null;
}

export interface LoadedDocument {
  documentTitle: string;
  sections: MarkdownSection[];
  sourcePath: string;
  tenantId: string | null;
}

export interface ChunkDraft {
  citationLabel: string;
  content: string;
  documentTitle: string;
  sourcePath: string;
  tenantId: string | null;
}
