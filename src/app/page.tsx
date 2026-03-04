import Link from "next/link";
import { APP_TITLE } from "@/lib/constants";
import { listTenants } from "@/repositories/legal-repository";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const tenants = await listTenants();

  return (
    <main className="min-h-[100dvh] bg-background px-4 py-8 text-foreground sm:px-6">
      <div className="mx-auto max-w-3xl rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
        <p className="font-medium text-xs text-zinc-500 uppercase tracking-[0.24em]">
          Agent Demo
        </p>
        <h1 className="mt-2 font-semibold text-3xl text-zinc-950 tracking-tight">
          {APP_TITLE}
        </h1>
        <p className="mt-3 text-sm text-zinc-600 leading-6">
          Choose a law firm workspace. Each tenant route has isolated tools and
          data filtering.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {tenants.map((tenant) => (
            <Link
              className="rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 font-medium text-sm text-zinc-900 transition hover:border-zinc-300 hover:bg-zinc-100"
              href={`/${tenant.slug}`}
              key={tenant.slug}
            >
              Open {tenant.name}
            </Link>
          ))}
        </div>

        {tenants.length === 0 ? (
          <p className="mt-4 text-sm text-zinc-600">
            No tenants available. Run ingestion and refresh.
          </p>
        ) : null}
      </div>
    </main>
  );
}
