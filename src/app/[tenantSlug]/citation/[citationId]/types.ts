export interface CitationPageProps {
  params: Promise<{
    tenantSlug: string;
    citationId: string;
  }>;
}
