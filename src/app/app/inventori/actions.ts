"use server";

import { getActiveTenant } from "@/lib/supabase/actor";
import { canAccessActor } from "@/lib/rbac";
import { applyBranchScope } from "@/lib/supabase/branch-scope";
import { groupInventoryProducts, summarizeInventory, type InventoryGroup, type InventoryProduct, type InventorySummary } from "@/lib/operational/inventori";
import { prepareInventoriImport, type InventoriImportRow } from "@/lib/inventori/import";

/**
 * Batas keras jumlah baris. Halaman inventori menampilkan seluruh katalog,
 * jadi berbeda dari autocomplete di POS yang memang cukup 40 baris. Query
 * tanpa batas bisa diam-diam memotong produk saat katalog bertambah, jadi
 * plafonnya eksplisit dan ditandai lewat flag `truncated`.
 */
const INVENTORY_ROW_CAP = 5000;

export type InventoriData = {
  groups: InventoryGroup[];
  summary: InventorySummary;
  /** True kalau query kena plafon dan mungkin ada produk yang tidak ditampilkan. */
  truncated: boolean;
};

const COLUMNS =
  "id, name, sku, barcode, category, stock_qty, cost, price, variant_type, storage, warna, bh_percent, kondisi_notes, garansi_days, imei, parent_key, image_url, is_active";

function requireInventoryAccess(actor: { role: string; permissions?: readonly string[] | null }) {
  if (!canAccessActor(actor, "inventory")) throw new Error("Hanya admin yang boleh melihat inventori");
}

export async function getInventori(): Promise<InventoriData> {
  const actor = await getActiveTenant();
  requireInventoryAccess(actor);

  const query = applyBranchScope(
    actor.supabase
      .from("cervise_products")
      .select(COLUMNS),
    actor,
  );
  const { data, error } = await query
    .order("parent_key", { ascending: true })
    .order("variant_type", { ascending: true })
    .order("name")
    // Ambil satu baris lebih banyak dari plafon supaya `truncated` bisa
    // dibedakan dari katalog yang tepat di batas.
    .limit(INVENTORY_ROW_CAP + 1)
    // Sama seperti halaman inventori sebelumnya: hanya produk aktif yang
    // ditampilkan, supaya angka stok tidak bercampur dengan arsip.
    .eq("is_active", true);

  if (error) throw new Error(error.message);

  const rows = (data ?? []) as InventoryProduct[];
  const truncated = rows.length > INVENTORY_ROW_CAP;
  const capped = truncated ? rows.slice(0, INVENTORY_ROW_CAP) : rows;

  const groups = groupInventoryProducts(capped);
  return { groups, summary: summarizeInventory(groups), truncated };
}

export type QuickProductRow = {
  id: string;
  name: string;
  sku: string;
};

/**
 * Daftar ringkas untuk saran command palette. Hanya id/nama/SKU supaya satu
 * round-trip tetap murah; katalog penuh tetap lewat `getInventori`.
 */
export async function getProductQuickList(): Promise<QuickProductRow[]> {
  const actor = await getActiveTenant();
  requireInventoryAccess(actor);

  const { data, error } = await applyBranchScope(
    actor.supabase.from("cervise_products").select("id, name, sku"),
    actor,
  )
    .eq("is_active", true)
    .order("name")
    // shortcut: palet hanya menyarankan 300 produk pertama per cabang; naikkan
    // kalau katalog nyata sudah mendekati angka ini.
    .limit(300);

  if (error) throw new Error(error.message);
  return (data ?? []) as QuickProductRow[];
}

export type UpdateProductVariantInput = {
  id: string;
  name: string;
  category?: string | null;
  cost: number | null;
  price: number | null;
  stock_qty?: number | null;
  storage?: string | null;
  warna?: string | null;
  barcode?: string | null;
  imei?: string | null;
  bh_percent?: number | null;
  kondisi_notes?: string | null;
  garansi_days?: number | null;
  parent_key?: string | null;
};

/** Edit varian dari halaman inventori. */
export async function updateProductVariant(input: UpdateProductVariantInput): Promise<void> {
  const actor = await getActiveTenant();
  requireInventoryAccess(actor);
  if (!canAccessActor(actor, "penjualan")) throw new Error("Hanya admin/frontliner boleh mengubah produk");
  if (!input.id) throw new Error("Produk tidak ditemukan");

  const { data: row, error: rowError } = await applyBranchScope(
    actor.supabase
      .from("cervise_products")
      .select("stock_qty, central_item_id, name, category, cost, price")
      .eq("id", input.id),
    actor,
  ).maybeSingle();
  if (rowError) throw new Error(rowError.message);
  if (!row) throw new Error("Produk tidak ditemukan");

  // Nama/kategori/modal/harga hidup di katalog pusat. Bandingkan dulu supaya
  // dialog yang selalu mengirim nilai lama tidak dianggap mengubah master.
  const wantsMasterChange =
    (input.name !== undefined && input.name !== row.name) ||
    (input.category != null && input.category !== row.category) ||
    (input.cost != null && Number(input.cost) !== Number(row.cost)) ||
    (input.price != null && Number(input.price) !== Number(row.price));
  if (wantsMasterChange) {
    if (actor.role !== "MASTER_ADMIN") throw new Error("Hanya Master Admin boleh mengubah nama/kategori/modal/harga");
    if (!row.central_item_id) throw new Error("Produk belum tertaut ke gudang pusat");
    const { error } = await actor.supabase.rpc("update_central_item", {
      p_central_item_id: row.central_item_id,
      p_name: input.name ?? row.name,
      p_category: input.category ?? row.category,
      p_cost: input.cost ?? row.cost,
      p_price: input.price ?? row.price,
    });
    if (error) throw new Error(error.message);
  }

  // Hanya kolom fisik yang boleh di-UPDATE langsung; stock_qty tidak di-grant.
  const patch: Record<string, unknown> = {};
  if (input.storage !== undefined) patch.storage = input.storage?.trim() || null;
  if (input.warna !== undefined) patch.warna = input.warna?.trim() || null;
  if (input.barcode !== undefined) patch.barcode = input.barcode?.trim() || null;
  if (input.imei !== undefined) patch.imei = input.imei?.trim() || null;
  if (input.bh_percent !== undefined) patch.bh_percent = input.bh_percent;
  if (input.kondisi_notes !== undefined) patch.kondisi_notes = input.kondisi_notes?.trim() || null;
  if (input.garansi_days !== undefined) patch.garansi_days = input.garansi_days;
  if (input.parent_key !== undefined) patch.parent_key = input.parent_key;

  if (Object.keys(patch).length > 0) {
    const { error } = await applyBranchScope(
      actor.supabase.from("cervise_products").update(patch).eq("id", input.id),
      actor,
    );
    if (error) throw new Error(error.message);
  }

  // Stok selalu lewat ledger RPC dengan optimistic lock.
  if (input.stock_qty !== undefined && input.stock_qty !== null) {
    const next = input.stock_qty;
    if (!Number.isInteger(next) || next < 0) throw new Error("Stok harus bilangan bulat >= 0");
    const current = Number(row.stock_qty ?? 0);
    if (next !== current) {
      const { error } = await actor.supabase.rpc("adjust_product_stock", {
        p_product_id: input.id,
        p_delta: next - current,
        p_expected_stock: current,
      });
      if (error) throw new Error(error.message);
    }
  }
}

/**
 * Impor katalog dari file Excel. Validasi memakai aturan yang sama dengan
 * pratinjau di dialog (`prepareInventoriImport`); server mengulangnya karena
 * isi file tidak boleh dipercaya.
 */
export async function importInventori(rows: InventoriImportRow[]): Promise<{ inserted: number }> {
  const actor = await getActiveTenant();
  requireInventoryAccess(actor);
  if (actor.role !== "MASTER_ADMIN") throw new Error("Hanya Master Admin boleh impor produk");
  const branchId = actor.branchId;
  if (!branchId) throw new Error("Cabang aktif belum dipilih");
  if (rows.length === 0) throw new Error("File tidak berisi baris produk");

  const { data: existing, error: existingError } = await actor.supabase
    .from("cervise_central_items")
    .select("sku")
    .eq("organization_id", actor.orgId)
    .eq("kind", "PRODUCT");
  if (existingError) throw new Error(existingError.message);

  const { products, errors } = prepareInventoriImport(
    rows,
    (existing ?? []).map((row) => String(row.sku ?? "")),
  );
  if (errors.length > 0) {
    const shown = errors.slice(0, 5).join("\n");
    const rest = errors.length > 5 ? `\nÃ¢â‚¬Â¦ dan ${errors.length - 5} baris lain` : "";
    throw new Error(shown + rest);
  }

  // shortcut: tiap baris adalah RPC sendiri, jadi kegagalan di tengah impor bisa
  // meninggalkan sebagian item. Impor sudah divalidasi penuh di atas; bungkus
  // dalam satu RPC batch kalau kebutuhan rollback penuh muncul.
  for (const product of products) {
    const { data: createdId, error } = await actor.supabase.rpc("create_central_item", {
      p_organization_id: actor.orgId,
      p_kind: "PRODUCT",
      p_sku: product.sku,
      p_name: product.name,
      p_category: product.category,
      p_cost: product.cost,
      p_price: product.price,
      p_stock_qty: product.stock_qty,
      p_is_serialized: product.variant_type === "BEKAS",
      p_imei: product.imei,
      p_parent_key: product.parent_key,
      p_barcode: product.barcode,
      p_variant_type: product.variant_type,
      p_storage: product.storage,
      p_warna: product.warna,
      p_bh_percent: product.bh_percent,
      p_kondisi_notes: product.kondisi_notes,
      p_garansi_days: product.garansi_days,
    });
    if (error) throw new Error(`${product.sku}: ${error.message}`);

    // Stok awal ada di pusat; kirim ke cabang aktif agar langsung terlihat.
    if (product.stock_qty > 0) {
      const { error: distributeError } = await actor.supabase.rpc("distribute_central_stock", {
        p_central_item_id: createdId,
        p_target_branch_id: branchId,
        p_qty: product.stock_qty,
        p_expected_stock: product.stock_qty,
        p_imei: product.variant_type === "BEKAS" ? product.imei : null,
      });
      if (distributeError) throw new Error(`${product.sku}: ${distributeError.message}`);
    }
  }

  return { inserted: products.length };
}
