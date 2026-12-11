import { redirect } from "next/navigation";
import { requireMenu } from "@/lib/auth/require-menu";
import { PageHeader } from "@/components/layout/page-header";
import { listSpareparts } from "../actions";
import { listStockRequests } from "../central-actions";
import RequestClient from "./request-client";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ sku?: string }>;
}) {
  const [actor, { sku }] = await Promise.all([requireMenu("kategori_sparepart"), searchParams]);
  // Request stok hanya untuk pengguna cabang; master mendistribusikan langsung.
  // RPC request_stock menolak MASTER_ADMIN, jadi halaman pun tidak boleh membukanya.
  if (!["ADMIN", "FRONTLINER"].includes(actor.role)) redirect("/app?error=forbidden");

  const [items, requests] = await Promise.all([listSpareparts(""), listStockRequests()]);

  return (
    <div className="min-h-svh bg-transparent text-foreground">
      <PageHeader
        title="Request Stok"
        titleClassName="font-heading text-2xl"
        description="Minta stok ke gudang pusat; request menunggu persetujuan master admin."
        containerClassName="max-w-4xl"
      />
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:px-8">
        <RequestClient items={items} requests={requests} initialSku={sku ?? ""} />
      </main>
    </div>
  );
}
