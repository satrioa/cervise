"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { LayoutGridIcon, PackageIcon, PencilIcon, PlusIcon, SearchIcon, ShoppingCartIcon, TableIcon, TagIcon, TrashIcon, TriangleAlertIcon, XIcon } from "lucide-react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Button as CossButton } from "@/components/ui/coss-button";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pagination } from "@/components/ui/pagination";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { PageHeader } from "@/components/layout/page-header";
import { RefreshDataButton } from "@/components/layout/refresh-data-button";
import { useBranch } from "@/lib/branch-context";
import { formatCurrencyPlain, formatNumberPlain } from "@/lib/format";
import { playPageTransition } from "@/components/layout/page-transition";
import { DEFAULT_LOW_STOCK_THRESHOLD, lowStockRows, summarizeSparepartStock } from "@/lib/operational/sparepart-stock";
import { OpnameClient } from "@/app/app/inventori/opname/opname-client";
import type { OpnameSession } from "@/app/app/inventori/opname/actions";
import { BeliStokPanel } from "@/components/sparepart/beli-stok-panel";
import { DistribusiPanel } from "@/components/sparepart/distribusi-panel";
import { DistribusiUnitPanel } from "@/components/sparepart/distribusi-unit-panel";
import { ApproveRequestPanel } from "@/components/sparepart/approve-request-panel";
import { createCentralItem, listCentralItems, type CentralItemRow } from "./central-actions";
import {
  deleteSparepart,
  listSparepartCategories,
  listSpareparts,
  setSparepartActive,
  updateSparepart,
  type SparepartRow,
} from "./actions";

type Scope = "central" | "branch";

/**
 * Stok gudang pusat untuk baris cabang. Field ini dikirim hanya bila
 * `listSpareparts` menyertakannya, jadi dibaca opsional agar build tidak
 * bergantung pada perubahan tipe di actions.ts.
 */
function centralStockOf(row: SparepartRow): number | null {
  const value = (row as SparepartRow & { central_stock_qty?: number }).central_stock_qty;
  return typeof value === "number" ? value : null;
}
type TabKey = "stok" | "opname" | "beli" | "distribusi" | "distribusi-unit" | "approve";

const TAB_LABELS: Record<TabKey, string> = {
  stok: "Stok Gudang",
  opname: "Stock Opname",
  beli: "Beli Stok",
  distribusi: "Distribusi",
  "distribusi-unit": "Distribusi Unit",
  approve: "Approve Request",
};

const EMPTY = {
  kind: "SPAREPART" as "SPAREPART" | "PRODUCT",
  sku: "",
  name: "",
  category: "Sparepart",
  stock_qty: "0",
  cost: "0",
  price: "0",
  imei: "",
};

export default function SparepartPage({
  isMasterAdmin,
  canRequest,
  canPost = false,
  opnameSessions = [],
  initialTab = "stok",
}: {
  isMasterAdmin: boolean;
  canRequest: boolean;
  canPost?: boolean;
  opnameSessions?: OpnameSession[];
  initialTab?: string;
}) {
  const { branch, branches } = useBranch();
  // Tanpa toggle: scope mengikuti branch switcher. "Semua cabang" = stok pusat.
  const scope: Scope = isMasterAdmin && branch.id === "all" ? "central" : "branch";

  const allowedTabs: TabKey[] = isMasterAdmin
    ? ["stok", "opname", "beli", "distribusi", "distribusi-unit", "approve"]
    : canRequest
      ? ["stok", "opname"]
      : ["stok"];
  const [tab, setTab] = useState<TabKey>(() =>
    allowedTabs.includes(initialTab as TabKey) ? (initialTab as TabKey) : "stok",
  );

  const changeTab = (next: TabKey) => {
    if (!allowedTabs.includes(next)) return;
    setTab(next);
    // URL disinkronkan tanpa navigasi Next: `router.replace` saat tab berganti
    // memicu commit RSC yang meninggalkan tree mati (halaman tidak bisa diklik).
    window.history.replaceState(null, "", `/app/sparepart?tab=${next}`);
  };

  const [rows, setRows] = useState<SparepartRow[]>([]);
  const [centralItems, setCentralItems] = useState<CentralItemRow[]>([]);
  const [categories, setCategories] = useState<string[]>(["Sparepart"]);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SparepartRow | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<"table" | "grid">("table");
  const [showInactive, setShowInactive] = useState(false);

  const reload = async (term = q) => {
    setLoading(true);
    try {
      if (isMasterAdmin) {
        const [branchRows, centralRows] = await Promise.all([listSpareparts(term), listCentralItems(term, undefined, showInactive)]);
        setRows(branchRows);
        setCentralItems(centralRows);
      } else {
        setRows(await listSpareparts(term));
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memuat sparepart");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    listSparepartCategories()
      .then(setCategories)
      .catch(() => setCategories(["Sparepart"]));
  }, [branch.id]);

  useEffect(() => {
    const t = setTimeout(() => reload(q), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, branch.id, showInactive]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setPage(1); }, [q, branch.id]);

  const displayRows: SparepartRow[] = scope === "central"
    ? centralItems.map((item) => ({
        id: item.id,
        sku: item.sku,
        name: item.name,
        category: item.category,
        stock_qty: item.stock_qty,
        central_stock_qty: item.stock_qty,
        low_stock_threshold: DEFAULT_LOW_STOCK_THRESHOLD,
        cost: item.cost,
        price: item.price,
        is_active: item.is_active,
      }))
    : rows;

  const totalPages = Math.max(1, Math.ceil(displayRows.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pageItems = displayRows.slice((safePage - 1) * pageSize, safePage * pageSize);
  const stockSummary = summarizeSparepartStock(displayRows);
  const alerts = scope === "branch" ? lowStockRows(rows) : [];

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY, category: categories[0] ?? "Sparepart" });
    setFormOpen(true);
  };

  const openEdit = (row: SparepartRow) => {
    setEditing(row);
    setForm({ ...EMPTY, name: row.name, category: row.category, cost: String(row.cost), price: String(row.price) });
    setFormOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (editing) {
        // updateSparepart mengabaikan sku/stok/ambang, jadi field itu tidak ditampilkan saat edit.
        await updateSparepart(editing.id, {
          name: form.name,
          category: form.category,
          stock_qty: 0,
          cost: Number(form.cost),
          price: Number(form.price),
        });
      } else {
        await createCentralItem({
          kind: form.kind,
          sku: form.sku,
          name: form.name,
          category: form.category,
          stock_qty: Number(form.stock_qty),
          cost: Number(form.cost),
          price: Number(form.price),
          imei: form.kind === "PRODUCT" ? form.imei : undefined,
        });
      }
      playPageTransition();
      toast.success(editing ? "Item diperbarui" : "Item ditambah");
      setFormOpen(false);
      await reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (row: SparepartRow) => {
    try {
      await setSparepartActive(row.id, !row.is_active);
      playPageTransition();
      await reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengubah status");
    }
  };

  const handleDelete = async (row: SparepartRow) => {
    if (!confirm(`Hapus item "${row.name}"? Riwayat servis yang memakainya tetap tersimpan.`)) return;
    try {
      await deleteSparepart(row.id);
      playPageTransition();
      toast.success("Item dihapus");
      await reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus");
    }
  };

  /**
   * Baris cabang tanpa stok tidak bisa dipakai; satu-satunya aksi adalah
   * meminta stok ke gudang pusat. Baris lain tetap memakai aksi normal.
   */
  const outOfStock = (row: SparepartRow) => scope === "branch" && row.stock_qty <= 0;

  // Satu sumber aksi baris, dipakai tabel maupun kartu.
  const rowActions = (row: SparepartRow) =>
    outOfStock(row) && canRequest ? (
      <div className="flex flex-wrap justify-end">
        <Button
          variant="outline"
          size="sm"
          className="h-7 px-2"
          render={<Link href={`/app/sparepart/request?sku=${encodeURIComponent(row.sku)}`} />}
        >
          <ShoppingCartIcon className="size-3.5" /> Request Stok
        </Button>
      </div>
    ) : isMasterAdmin ? (
      <div className="flex flex-wrap justify-end gap-1">
        <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => handleToggle(row)}>
          {row.is_active ? "Nonaktifkan" : "Aktifkan"}
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={`Edit ${row.name}`} onClick={() => openEdit(row)}>
          <PencilIcon className="size-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Hapus ${row.name}`}
          className="text-destructive hover:text-destructive"
          onClick={() => handleDelete(row)}
        >
          <TrashIcon className="size-3.5" />
        </Button>
      </div>
    ) : null;

  return (
    <div className="min-h-svh bg-transparent">
      <PageHeader
        title="Sparepart"
        titleClassName="font-heading text-2xl"
        description="Stok gudang pusat dan stok cabang. Stok berkurang saat dipakai di servis atau didistribusikan."
      />

      <Tabs
        value={tab}
        onValueChange={(value) => {
          if (value) changeTab(value as TabKey);
        }}
        className="gap-0"
      >
        <div className="w-full overflow-x-auto border-b border-border/40 px-4 py-2 scrollbar-none sm:px-6 lg:px-8">
          {/* Mobile: tab membungkus ke baris berikutnya supaya tidak ada tombol
              yang terpotong; desktop tetap satu baris. */}
          <TabsList aria-label="Menu sparepart" className="h-auto max-w-full flex-wrap justify-start">
            {allowedTabs.map((key) => (
              <TabsTab key={key} value={key}>{TAB_LABELS[key]}</TabsTab>
            ))}
          </TabsList>
        </div>

        <div className="w-full px-4 py-6 sm:px-6 lg:px-8">
          <TabsPanel value="stok" className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <InputGroup className="w-full sm:w-72">
                <InputGroupAddon>
                  <SearchIcon className="size-4 text-muted-foreground" />
                </InputGroupAddon>
                <InputGroupInput
                  placeholder="Cari nama / SKU item..."
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  nativeInput
                  aria-label="Cari sparepart"
                />
              </InputGroup>
              <RefreshDataButton onRefresh={() => reload(q)} />
              {canRequest ? (
                <Button variant="outline" size="sm" className="h-8" render={<Link href="/app/sparepart/request" />}>
                  <ShoppingCartIcon className="size-3.5" /> Request Stok
                </Button>
              ) : null}
              <CossButton variant="outline" size="sm" className="h-8" render={<Link href="/app/kategori-sparepart" />}>
                <TagIcon className="size-3.5" /> Kategori
              </CossButton>
              {isMasterAdmin && scope === "central" ? (
                <Button variant="outline" size="sm" className="h-8" onClick={() => setShowInactive((value) => !value)}>
                  {showInactive ? "Sembunyikan Nonaktif" : "Tampilkan Nonaktif"}
                </Button>
              ) : null}
              {isMasterAdmin ? (
                <Button size="sm" className="h-8" onClick={openCreate}>
                  <PlusIcon className="size-3.5" /> Tambah Item
                </Button>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: "Total jenis", value: formatNumberPlain(stockSummary.totalJenis) },
                { label: "Total unit stok", value: formatNumberPlain(stockSummary.totalUnit) },
                { label: "Stok habis", value: formatNumberPlain(stockSummary.habis) },
                { label: "Stok menipis", value: formatNumberPlain(stockSummary.menipis) },
              ].map((card) => (
                <div key={card.label} className="min-w-0 overflow-hidden rounded-xl border border-border/60 bg-background/40 p-4">
                  <div className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.25em]">{card.label}</div>
                  <div title={card.value} className="mt-2 truncate font-heading text-[clamp(1rem,5vw,1.5rem)] leading-tight tabular-nums">{card.value}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-4">
              <div className="min-w-0">
                <Card>
                  <CardHeader className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <div className="min-w-0">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <PackageIcon className="size-4" /> Daftar {scope === "central" ? "Item Pusat" : "Sparepart Cabang"}
                      </CardTitle>
                      <CardDescription>
                        {displayRows.length} item · {scope === "central" ? "Gudang pusat" : branch.label}
                      </CardDescription>
                    </div>
                    <Tabs value={view} onValueChange={(v) => setView(v as "table" | "grid")} className="shrink-0">
                      <TabsList>
                        <TabsTab value="table" aria-label="Tampilan tabel" className="px-2.5"><TableIcon className="size-4" /></TabsTab>
                        <TabsTab value="grid" aria-label="Tampilan kartu" className="px-2.5"><LayoutGridIcon className="size-4" /></TabsTab>
                      </TabsList>
                    </Tabs>
                  </CardHeader>
                  <CardContent>
                    {view === "table" ? (
                      <div className="overflow-x-auto rounded-lg border">
                        <Table className="min-w-[640px]">
                          <TableHeader>
                            <TableRow>
                              <TableHead>Nama</TableHead>
                              <TableHead>SKU</TableHead>
                              <TableHead>Kategori</TableHead>
                              <TableHead className="text-right">Stok</TableHead>
                              <TableHead className="text-right">Modal</TableHead>
                              <TableHead className="text-right">Harga</TableHead>
                              <TableHead className="w-24" />
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {loading ? (
                              <TableRow>
                                <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                                  Memuat item...
                                </TableCell>
                              </TableRow>
                            ) : displayRows.length === 0 ? (
                              <TableRow>
                                <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                                  Belum ada item di scope ini.
                                </TableCell>
                              </TableRow>
                            ) : (
                              pageItems.map((row) => (
                                <TableRow
                                  key={row.id}
                                  aria-disabled={outOfStock(row) || undefined}
                                  className={!row.is_active || outOfStock(row) ? "opacity-50" : ""}
                                >
                                  <TableCell className="font-medium">{row.name}</TableCell>
                                  <TableCell className="font-mono text-xs text-muted-foreground">{row.sku}</TableCell>
                                  <TableCell>
                                    <Badge variant="secondary">{row.category}</Badge>
                                  </TableCell>
                                  <TableCell className="text-right font-mono">
                                    <div>{row.stock_qty}</div>
                                    {scope === "branch" && centralStockOf(row) !== null ? (
                                      <div className="font-sans text-[10px] text-muted-foreground">Pusat {centralStockOf(row)}</div>
                                    ) : null}
                                  </TableCell>
                                  <TableCell className="text-right font-mono text-xs">{formatCurrencyPlain(row.cost)}</TableCell>
                                  <TableCell className="text-right font-mono text-xs">{formatCurrencyPlain(row.price)}</TableCell>
                                  <TableCell>{rowActions(row)}</TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                      </div>
                    ) : loading ? (
                      <p className="py-8 text-center text-sm text-muted-foreground">Memuat item...</p>
                    ) : displayRows.length === 0 ? (
                      <p className="py-8 text-center text-sm text-muted-foreground">Belum ada item di scope ini.</p>
                    ) : (
                      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        {pageItems.map((row) => (
                          <div
                            key={row.id}
                            aria-disabled={outOfStock(row) || undefined}
                            className={`min-w-0 rounded-lg border p-3 ${!row.is_active || outOfStock(row) ? "opacity-50" : ""}`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="truncate font-medium" title={row.name}>{row.name}</div>
                                <div className="font-mono text-xs text-muted-foreground">{row.sku}</div>
                              </div>
                              <Badge variant="secondary" className="shrink-0">{row.category}</Badge>
                            </div>
                            <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                              <div>
                                <div className="text-muted-foreground">Stok</div>
                                <div className="font-mono text-sm">{row.stock_qty}</div>
                                {scope === "branch" && centralStockOf(row) !== null ? (
                                  <div className="text-[10px] text-muted-foreground">Pusat {centralStockOf(row)}</div>
                                ) : null}
                              </div>
                              <div className="min-w-0"><div className="text-muted-foreground">Modal</div><div className="truncate font-mono">{formatCurrencyPlain(row.cost)}</div></div>
                              <div className="min-w-0"><div className="text-muted-foreground">Harga</div><div className="truncate font-mono">{formatCurrencyPlain(row.price)}</div></div>
                            </div>
                            <div className="mt-2">{rowActions(row)}</div>
                          </div>
                        ))}
                      </div>
                    )}
                    {displayRows.length > 0 ? (
                      <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>Per halaman</span>
                          <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(Number(v)); setPage(1); }}>
                            <SelectTrigger size="sm" className="w-16">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectPopup>
                              <SelectItem value="10">10</SelectItem>
                              <SelectItem value="20">20</SelectItem>
                              <SelectItem value="50">50</SelectItem>
                            </SelectPopup>
                          </Select>
                          <span>· Menampilkan {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, displayRows.length)} dari {displayRows.length}</span>
                        </div>
                        <Pagination page={safePage} pageCount={totalPages} onPageChange={setPage} />
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              </div>

              {alerts.length > 0 ? (
                <div className="min-w-0">
                  <Card className="h-full">
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400">
                        <TriangleAlertIcon className="size-4" /> Stok perlu perhatian
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {alerts.length} sparepart di bawah ambangnya
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {alerts.map((row) => (
                        <div
                          key={row.id}
                          className="flex items-center justify-between gap-2 rounded-md border border-amber-500/30 bg-amber-500/5 px-2 py-1.5 text-xs"
                        >
                          <span className="min-w-0 truncate font-medium" title={row.name}>{row.name}</span>
                          <span className="shrink-0 font-mono tabular-nums text-muted-foreground" title={`Ambang ${row.low_stock_threshold}`}>
                            {row.stock_qty}/{row.low_stock_threshold}
                          </span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </div>
              ) : null}
            </div>
          </TabsPanel>

          {isMasterAdmin || canRequest ? (
            <TabsPanel value="opname" className="space-y-6">
              <OpnameClient
                lockedDomain="sparepart"
                products={[]}
                spareparts={opnameSessions}
                canPost={canPost}
              />
            </TabsPanel>
          ) : null}

          {isMasterAdmin ? (
            <>
              <TabsPanel value="beli" className="space-y-6">
                <BeliStokPanel items={centralItems} onDone={() => void reload()} />
              </TabsPanel>
              <TabsPanel value="distribusi" className="space-y-6">
                <DistribusiPanel
                  items={centralItems}
                  branches={branches}
                  onDone={() => void reload()}
                  onReload={() => void reload()}
                />
              </TabsPanel>
              <TabsPanel value="distribusi-unit" className="space-y-6">
                <DistribusiUnitPanel
                  items={centralItems}
                  branches={branches}
                  onDone={() => void reload()}
                />
              </TabsPanel>
              <TabsPanel value="approve" className="space-y-6">
                <ApproveRequestPanel
                  items={centralItems}
                  branches={branches}
                  onDone={() => void reload()}
                />
              </TabsPanel>
            </>
          ) : null}
        </div>
      </Tabs>

      <DialogPrimitive.Root open={formOpen} onOpenChange={setFormOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm" />
          <DialogPrimitive.Popup className="fixed left-1/2 top-1/2 z-50 w-[95vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-background p-6 shadow-lg">
            <DialogPrimitive.Title className="font-semibold">
              {editing ? "Edit Item" : "Tambah Item"}
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="text-sm text-muted-foreground">
              {editing
                ? "Nama, kategori, modal, dan harga diperbarui di item pusat."
                : "Item baru masuk ke gudang pusat; stok awal tercatat di ledger."}
            </DialogPrimitive.Description>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label>Nama *</Label>
                <Input aria-label="Nama item" className="min-h-11" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Baterai iPhone 12" />
              </div>
              {editing ? null : (
                <>
                  <div className="space-y-1.5">
                    <Label>Jenis</Label>
                    <select
                      value={form.kind}
                      onChange={(e) => setForm({ ...form, kind: e.target.value as "SPAREPART" | "PRODUCT" })}
                      aria-label="Jenis item"
                      className="min-h-11 w-full rounded-md border bg-background px-2 text-sm"
                    >
                      <option value="SPAREPART">Sparepart</option>
                      <option value="PRODUCT">Produk</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>SKU *</Label>
                    <Input aria-label="SKU" className="min-h-11 font-mono" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="SKU-123" />
                  </div>
                </>
              )}
              <div className="space-y-1.5">
                <Label>Kategori</Label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  aria-label="Kategori item"
                  className="min-h-11 w-full rounded-md border bg-background px-2 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              {editing ? null : (
                <div className="space-y-1.5">
                  <Label>Stok awal</Label>
                  <Input type="number" min={0} inputMode="numeric" aria-label="Stok awal" className="min-h-11" value={form.stock_qty} onChange={(e) => setForm({ ...form, stock_qty: e.target.value })} />
                </div>
              )}
              {!editing && form.kind === "PRODUCT" ? (
                <div className="space-y-1.5">
                  <Label>IMEI (opsional)</Label>
                  <Input
                    inputMode="numeric"
                    maxLength={15}
                    aria-label="IMEI"
                    className="min-h-11 font-mono"
                    value={form.imei}
                    onChange={(e) => setForm({ ...form, imei: e.target.value.replace(/\D/g, "").slice(0, 15) })}
                    placeholder="15 digit"
                  />
                </div>
              ) : null}
              <div className="space-y-1.5">
                <Label>Modal</Label>
                <Input type="number" min={0} inputMode="numeric" aria-label="Modal" className="min-h-11" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Harga jual</Label>
                <Input type="number" min={0} inputMode="numeric" aria-label="Harga jual" className="min-h-11" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" className="min-h-11" onClick={() => setFormOpen(false)} disabled={saving}>
                Batal
              </Button>
              <Button className="min-h-11" onClick={handleSave} disabled={saving}>
                {saving ? "Menyimpan..." : editing ? "Simpan" : "Tambah"}
              </Button>
            </div>

            <DialogPrimitive.Close className="absolute right-3 top-3 min-h-11 min-w-11 rounded-md p-1 text-muted-foreground hover:bg-muted" aria-label="Tutup">
              <XIcon className="size-4" />
            </DialogPrimitive.Close>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
