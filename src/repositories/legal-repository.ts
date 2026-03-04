import { legalChunkRepository } from "@/repositories/legal-chunk-repository";
import type { TenantOption } from "@/repositories/types";

/**
 * Converts a tenant slug into a simple UI label.
 */
function humanizeTenant(value: string): string {
  return value
    .split("-")
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

/**
 * Lists the available tenant workspaces for the UI.
 */
export async function listTenants(): Promise<TenantOption[]> {
  const tenantIds = await legalChunkRepository.listTenantIds();

  return tenantIds.map((tenantId) => ({
    slug: tenantId,
    name: humanizeTenant(tenantId),
  }));
}

/**
 * Resolves one tenant option by slug.
 */
export async function getTenantBySlug(
  slug: string
): Promise<TenantOption | null> {
  const exists = await legalChunkRepository.hasTenant(slug);
  if (!exists) {
    return null;
  }

  return {
    slug,
    name: humanizeTenant(slug),
  };
}
