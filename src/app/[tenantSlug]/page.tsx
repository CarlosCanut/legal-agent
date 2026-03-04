import { notFound } from "next/navigation";
import { listModels } from "@/lib/ai/provider";
import { getTenantBySlug } from "@/repositories/legal-repository";
import AgentChat from "../components/agent-chat";
import type { TenantPageProps } from "./types";

export const dynamic = "force-dynamic";

export default async function TenantPage({ params }: TenantPageProps) {
  const { tenantSlug } = await params;
  const [tenant, modelCatalog] = await Promise.all([
    getTenantBySlug(tenantSlug),
    listModels(),
  ]);

  if (!tenant) {
    notFound();
  }

  return (
    <AgentChat
      modelCatalog={modelCatalog}
      tenantName={tenant.name}
      tenantSlug={tenant.slug}
    />
  );
}
