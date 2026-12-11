import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

const ui = read("src/app/app/sparepart/sparepart-client.tsx");
const page = read("src/app/app/sparepart/page.tsx");
const distribusi = read("src/components/sparepart/distribusi-panel.tsx");

describe("tab navigasi halaman sparepart", () => {
  it("master admin mendapat enam tab, cabang hanya tab yang diizinkan", () => {
    expect(ui).toContain('["stok", "opname", "beli", "distribusi", "distribusi-unit", "approve"]');
    expect(ui).toContain('? ["stok", "opname"]');
    expect(ui).toContain('stok: "Stok Gudang"');
    expect(ui).toContain('opname: "Stock Opname"');
    expect(ui).toContain('beli: "Beli Stok"');
    expect(ui).toContain('distribusi: "Distribusi"');
    expect(ui).toContain('"distribusi-unit": "Distribusi Unit"');
    expect(ui).toContain('approve: "Approve Request"');
  });

  it("tab disimpan di URL dan fallback ke stok", () => {
    expect(page).toContain("searchParams: Promise<{ tab?: string }>");
    expect(page).toContain('initialTab={tab ?? "stok"}');
    // Sinkron URL tanpa navigasi Next: router.replace saat tab berganti
    // meninggalkan tree mati (halaman tidak bisa diklik).
    expect(ui).toContain("window.history.replaceState(null, \"\", `/app/sparepart?tab=${next}`)");
    expect(ui).not.toContain("router.replace(");
    expect(ui).toContain('allowedTabs.includes(initialTab as TabKey) ? (initialTab as TabKey) : "stok"');
    expect(ui).toContain("if (!allowedTabs.includes(next)) return;");
  });

  it("tab bar berada di bawah PageHeader dan di atas panel", () => {
    const header = ui.indexOf("<PageHeader");
    const tabList = ui.indexOf('aria-label="Menu sparepart"');
    const panel = ui.indexOf('value="stok"');
    expect(header).toBeGreaterThan(-1);
    expect(tabList).toBeGreaterThan(header);
    expect(panel).toBeGreaterThan(tabList);
  });

  it("panel opname memakai ulang OpnameClient dengan domain terkunci", () => {
    expect(ui).toContain("<OpnameClient");
    expect(ui).toContain('lockedDomain="sparepart"');
    expect(ui).toContain("products={[]}");
    expect(ui).toContain("spareparts={opnameSessions}");
    expect(ui).toContain("canPost={canPost}");
    expect(page).toContain('listSessions("sparepart")');
    expect(page).toContain("OPNAME_POSTER_ROLES");
  });

  it("stok pusat tidak diminta pengguna cabang", () => {
    expect(ui).toMatch(/if \(isMasterAdmin\) \{\s*const \[branchRows, centralRows\] = await Promise\.all\(\[listSpareparts\(term\), listCentralItems\(term, undefined, showInactive\)\]\)/);
    expect(ui.match(/listCentralItems\(/g) ?? []).toHaveLength(1);
  });

  it("tab dan header kartu tidak memotong tombol di mobile", () => {
    expect(ui).toContain('className="h-auto max-w-full flex-wrap justify-start"');
    expect(ui).toContain("scrollbar-none");
    expect(ui).toContain('flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4');
  });

  it("tabel stok bisa digeser di mobile, bukan terpotong", () => {
    expect(ui).toContain('<div className="overflow-x-auto rounded-lg border">');
    expect(ui).toContain('<Table className="min-w-[640px]">');
    expect(ui).not.toContain('<div className="overflow-hidden rounded-lg border">');
    // Tombol aksi baris membungkus, tidak melebar keluar sel di layar sempit.
    expect(ui.match(/flex flex-wrap justify-end/g) ?? []).toHaveLength(2);
  });

  it("panel stok memuat aksi non-tab", () => {
    expect(ui).toContain("<RefreshDataButton");
    expect(ui).toContain("Tambah Item");
    expect(ui).toContain("Kategori");
    expect(ui).toContain('href="/app/sparepart/request"');
    expect(ui).toContain("Request Stok");
  });
});

describe("panel distribusi batch", () => {
  it("mendukung batch, preview, dan tabel yang tidak melebar", () => {
    expect(distribusi).toContain("distributeCentralItemsBatch");
    expect(distribusi).toContain("overflow-x-auto");
    expect(distribusi).toContain("min-w-[420px]");
    expect(distribusi.match(/Lanjut ke Preview/g) ?? []).toHaveLength(1);
    expect(distribusi).toContain("Kembali");
    expect(distribusi).toContain("Konfirmasi");
    expect(distribusi).toContain("!item.is_serialized");
    expect(distribusi).toContain("Stok gudang");
    expect(distribusi).toContain("Item ini sudah ada di daftar");
    expect(distribusi).toContain("const liveRows = batchRows.map(");
    expect(distribusi).toContain("items.find((item) => item.id === row.id)?.stock_qty");
    expect(distribusi).toContain("setPreviewRows(liveRows)");
    expect(distribusi).toContain("items: previewRows.map(");
    expect(distribusi).toContain("if (saving) return;");
    expect(distribusi).toContain("onReload()");
  });
});
