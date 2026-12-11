import { beforeEach, describe, expect, it, vi } from "vitest";
import { importInventori, updateProductVariant } from "./actions";

const { mocks } = vi.hoisted(() => {
  const rpc = vi.fn();
  const from = vi.fn();
  const getActiveTenant = vi.fn();
  const prepare = vi.fn();
  return { mocks: { rpc, from, getActiveTenant, prepare } };
});
vi.mock("@/lib/supabase/actor", () => ({ getActiveTenant: mocks.getActiveTenant }));
vi.mock("@/lib/inventori/import", () => ({ prepareInventoriImport: mocks.prepare }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

function chain(result: unknown) {
  const query: Record<string, unknown> = {};
  for (const m of ["select", "eq", "or", "order", "maybeSingle", "single", "update", "delete", "insert"]) query[m] = vi.fn(() => query);
  query.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
  return query;
}

const product = {
  name: "iPhone 14",
  sku: "IP-14",
  category: "Gadget",
  variant_type: "BARU",
  storage: "256 GB",
  warna: "Blue",
  stock_qty: 2,
  cost: 100,
  price: 200,
  barcode: "BC-1",
  imei: null,
  bh_percent: null,
  garansi_days: 30,
  kondisi_notes: "catatan",
  parent_key: "iphone-14",
};

describe("importInventori menulis ke katalog pusat", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rpc.mockResolvedValue({ data: "c1", error: null });
    mocks.from.mockReturnValue(chain({ data: [], error: null }));
    mocks.prepare.mockReturnValue({ products: [product], errors: [] });
    mocks.getActiveTenant.mockResolvedValue({
      supabase: { rpc: mocks.rpc, from: mocks.from }, orgId: "org-1", branchId: "branch-1", role: "MASTER_ADMIN",
    });
  });

  it("menolak non master admin sebelum query maupun rpc", async () => {
    mocks.getActiveTenant.mockResolvedValue({
      supabase: { rpc: mocks.rpc, from: mocks.from }, orgId: "org-1", branchId: "branch-1", role: "ADMIN",
    });
    await expect(importInventori([{ nama: "X" }])).rejects.toThrow("Hanya Master Admin boleh impor produk");
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.prepare).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("mencek sku duplikat di katalog pusat tenant", async () => {
    const query = chain({ data: [], error: null });
    mocks.from.mockReturnValue(query);
    await importInventori([{ nama: "X" }]);
    expect(mocks.from).toHaveBeenCalledWith("cervise_central_items");
    expect(mocks.from).not.toHaveBeenCalledWith("cervise_products");
    expect(query.eq).toHaveBeenCalledWith("organization_id", "org-1");
  });

  it("mendistribusikan stok awal ke cabang aktif setelah item dibuat", async () => {
    await importInventori([{ nama: "X" }]);
    expect(mocks.rpc).toHaveBeenCalledWith("distribute_central_stock", {
      p_central_item_id: "c1",
      p_target_branch_id: "branch-1",
      p_qty: 2,
      p_expected_stock: 2,
      p_imei: null,
    });
  });

  it("mengirim semua atribut varian ke create_central_item", async () => {
    await importInventori([{ nama: "X" }]);
    expect(mocks.rpc).toHaveBeenCalledWith("create_central_item", {
      p_organization_id: "org-1",
      p_kind: "PRODUCT",
      p_sku: "IP-14",
      p_name: "iPhone 14",
      p_category: "Gadget",
      p_cost: 100,
      p_price: 200,
      p_stock_qty: 2,
      p_is_serialized: false,
      p_imei: null,
      p_parent_key: "iphone-14",
      p_barcode: "BC-1",
      p_variant_type: "BARU",
      p_storage: "256 GB",
      p_warna: "Blue",
      p_bh_percent: null,
      p_kondisi_notes: "catatan",
      p_garansi_days: 30,
    });
  });
});

describe("edit varian dari halaman inventori", () => {
  const row = { stock_qty: 4, central_item_id: "c1", name: "X", category: "Gadget", cost: 100, price: 200 };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    mocks.getActiveTenant.mockResolvedValue({
      supabase: { rpc: mocks.rpc, from: mocks.from }, orgId: "org-1", branchId: "branch-1", role: "ADMIN",
    });
  });

  it("stok diubah lewat RPC ledger, bukan UPDATE kolom langsung", async () => {
    const query = chain({ data: row, error: null });
    mocks.from.mockReturnValue(query);

    await updateProductVariant({ id: "p1", name: "X", cost: 100, price: 200, stock_qty: 6, storage: "128 GB" });

    expect(query.update).toHaveBeenCalledWith({ storage: "128 GB" });
    expect(mocks.rpc).toHaveBeenCalledWith("adjust_product_stock", {
      p_product_id: "p1", p_delta: 2, p_expected_stock: 4,
    });
  });

  it("master admin mengubah harga lewat katalog pusat", async () => {
    mocks.getActiveTenant.mockResolvedValue({
      supabase: { rpc: mocks.rpc, from: mocks.from }, orgId: "org-1", branchId: "branch-1", role: "MASTER_ADMIN",
    });
    const query = chain({ data: row, error: null });
    mocks.from.mockReturnValue(query);

    await updateProductVariant({ id: "p1", name: "X", cost: 100, price: 250 });

    expect(query.update).not.toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenCalledWith("update_central_item", {
      p_central_item_id: "c1", p_name: "X", p_category: "Gadget", p_cost: 100, p_price: 250,
    });
  });

  it("admin cabang tidak bisa mengubah harga", async () => {
    mocks.from.mockReturnValue(chain({ data: row, error: null }));
    await expect(updateProductVariant({ id: "p1", name: "X", cost: 100, price: 250 }))
      .rejects.toThrow("Hanya Master Admin boleh mengubah nama/kategori/modal/harga");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
