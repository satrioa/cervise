import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const page = read("src/app/app/sparepart/request/page.tsx");
const client = read("src/app/app/sparepart/request/request-client.tsx");

describe("halaman request stok", () => {
  it("dibatasi role pengguna cabang", () => {
    expect(page).toContain('requireMenu("kategori_sparepart")');
    expect(page).toContain('["ADMIN", "FRONTLINER"].includes(actor.role)');
    expect(page).toContain("redirect(");
  });

  it("memakai stok cabang dan riwayat request", () => {
    expect(page).toContain('listSpareparts("")');
    expect(page).toContain("listStockRequests()");
    expect(page).toContain('initialSku={sku ?? ""}');
  });

  it("form mengirim request dan riwayat menampilkan status", () => {
    expect(client).toContain("requestStock({ sku, qty: amount })");
    expect(client).toContain('PENDING: "Menunggu"');
    expect(client).toContain('APPROVED: "Disetujui"');
    expect(client).toContain('REJECTED: "Ditolak"');
    // Jangan pakai router.refresh(): soft navigation bisa mematikan tree.
    expect(client).not.toContain("useRouter");
    expect(client).toContain("setHistory(await listStockRequests())");
  });
});
