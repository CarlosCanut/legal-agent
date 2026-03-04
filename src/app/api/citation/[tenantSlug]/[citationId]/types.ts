export interface RouteContext {
  params: Promise<{
    tenantSlug: string;
    citationId: string;
  }>;
}
