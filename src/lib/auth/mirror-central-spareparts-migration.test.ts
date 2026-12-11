import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "supabase/migrations/20261211120000_mirror_central_spareparts.sql"),
  "utf8",
);
const flat = sql.replace(/\s+/g, " ").toLowerCase();

describe("mirror katalog sparepart pusat ke cabang", () => {
  it("backfill hanya sparepart dan tidak menimpa stok cabang", () => {
    expect(flat).toContain("from public.cervise_central_items c");
    expect(flat).toContain("join public.branches b on b.organization_id = c.organization_id");
    expect(flat).toContain("where c.kind = 'sparepart'");
    expect(flat).toContain("on conflict (branch_id, sku) do update");
    // Hanya tautan pusat yang di-update; stock_qty tidak ada di SET.
    const update = flat.slice(flat.indexOf("on conflict (branch_id, sku) do update"));
    expect(update.slice(0, update.indexOf(";"))).not.toContain("stock_qty");
  });

  it("item pusat baru di-seed ke semua cabang lewat trigger", () => {
    expect(flat).toContain("create trigger seed_central_item_to_branches");
    expect(flat).toContain("after insert on public.cervise_central_items");
    expect(flat).toContain("where b.organization_id = new.organization_id");
  });

  it("cabang baru mendapat seluruh katalog pusat lewat trigger", () => {
    expect(flat).toContain("create trigger seed_central_items_to_branch");
    expect(flat).toContain("after insert on public.branches");
    expect(flat).toContain("where c.organization_id = new.organization_id");
  });

  it("fungsi trigger tidak bisa dipanggil langsung", () => {
    expect(flat.match(/revoke all on function public\.seed_central_item(s)?_to_branch(es)?\(\) from public, anon, authenticated;/g) ?? []).toHaveLength(2);
  });
});
