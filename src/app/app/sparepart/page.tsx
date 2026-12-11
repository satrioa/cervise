import { requireMenu } from "@/lib/auth/require-menu";
import { OPNAME_POSTER_ROLES } from "@/lib/operational/stock-opname";
import { listSessions } from "@/app/app/inventori/opname/actions";
import SparepartPage from "./sparepart-client";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [actor, { tab }] = await Promise.all([requireMenu("kategori_sparepart"), searchParams]);
  const isMasterAdmin = actor.role === "MASTER_ADMIN";
  // RPC request_stock hanya menerima ADMIN/FRONTLINER; master mendistribusikan langsung.
  const canRequest = ["ADMIN", "FRONTLINER"].includes(actor.role);
  const canPost = OPNAME_POSTER_ROLES.includes(actor.role);
  // Sesi opname hanya dimuat untuk role yang bisa membuka tab itu.
  const opnameSessions = isMasterAdmin || canRequest ? await listSessions("sparepart") : [];

  return (
    <SparepartPage
      isMasterAdmin={isMasterAdmin}
      canRequest={canRequest}
      canPost={canPost}
      opnameSessions={opnameSessions}
      initialTab={tab ?? "stok"}
    />
  );
}
