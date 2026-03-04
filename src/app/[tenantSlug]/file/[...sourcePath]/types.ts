export interface RouteContext {
  params: Promise<{
    tenantSlug: string;
    sourcePath: string[];
  }>;
}
