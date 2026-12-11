import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (p: string) =>
  readFileSync(join(process.cwd(), p), "utf8").replace(/\s+/g, " ").toLowerCase();

const transfer = read("supabase/migrations/20261211130000_transfer_sparepart_central_link.sql");
const batch = read("supabase/migrations/20261211140000_import_central_items_batch.sql");

describe("migrasi stok pusat", () => {
  it("transfer antar cabang menjaga tautan central_item_id", () => {
    expect(transfer).toContain("central_item_id, sku");
    expect(transfer).toContain("coalesce(excluded.central_item_id, cervise_spareparts.central_item_id)");
    expect(transfer).toContain("grant execute on function public.transfer_sparepart_stock(uuid, uuid, integer, integer) to authenticated;");
  });

  it("impor katalog berjalan sebagai satu RPC transaksional", () => {
    expect(batch).toContain("create or replace function public.import_central_items(");
    expect(batch).toContain("for v_item in select * from jsonb_array_elements(p_items)");
    expect(batch).toContain("perform public.distribute_central_stock(");
    expect(batch).toContain("grant execute on function public.import_central_items(uuid, uuid, jsonb) to authenticated;");
  });
});
