"use client";

import { useState } from "react";
import { toast } from "sonner";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { playPageTransition } from "@/components/layout/page-transition";
import type { Branch } from "@/lib/branch-context";
import { distributeCentralItemsBatch, type CentralItemRow } from "@/app/app/sparepart/central-actions";

type BatchRow = { id: string; sku: string; name: string; stock_qty: number; qty: string };

/** Distribusi batch non-serial: pilih item, isi qty inline, preview, lalu konfirmasi atomik. */
export function DistribusiPanel({
  items,
  branches,
  onDone,
  onReload,
}: {
  items: CentralItemRow[];
  branches: Branch[];
  onDone: () => void;
  onReload: () => void;
}) {
  const [target, setTarget] = useState("");
  const [itemId, setItemId] = useState("");
  const [batchRows, setBatchRows] = useState<BatchRow[]>([]);
  const [preview, setPreview] = useState(false);
  const [previewRows, setPreviewRows] = useState<BatchRow[]>([]);
  const [saving, setSaving] = useState(false);

  // Cabang yang sedang dibuka tetap boleh menjadi tujuan: stok berasal dari
  // gudang pusat, bukan dari cabang lain.
  const targets = branches.filter((branch) => branch.id !== "all");
  const batchItems = items.filter((item) => !item.is_serialized);
  const liveRows = batchRows.map((row) => ({
    ...row,
    stock_qty: items.find((item) => item.id === row.id)?.stock_qty ?? row.stock_qty,
  }));
  const validRows = liveRows.filter((row) => {
    const n = Number(row.qty);
    return Number.isInteger(n) && n > 0 && n <= row.stock_qty;
  });

  const addBatchRow = () => {
    const picked = items.find((item) => item.id === itemId);
    if (!picked || picked.is_serialized) {
      toast.error("Pilih item non-serial dulu");
      return;
    }
    if (batchRows.some((row) => row.sku === picked.sku)) {
      toast.error("Item ini sudah ada di daftar");
      return;
    }
    setBatchRows((rows) => [...rows, {
      id: picked.id, sku: picked.sku, name: picked.name,
      stock_qty: picked.stock_qty, qty: "1",
    }]);
    setItemId("");
  };

  const confirmBatch = async () => {
    if (saving) return;
    if (!target || validRows.length !== batchRows.length) {
      toast.error("Periksa cabang tujuan dan qty tiap baris");
      return;
    }
    setSaving(true);
    try {
      await distributeCentralItemsBatch({
        targetBranchId: target,
        items: previewRows.map((row) => ({
          id: row.id, qty: Number(row.qty), expectedStock: row.stock_qty,
        })),
      });
      playPageTransition();
      toast.success(`${previewRows.length} item didistribusikan`);
      setBatchRows([]);
      setPreviewRows([]);
      setPreview(false);
      onDone();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mendistribusikan");
      onReload();
      setPreview(false);
      setPreviewRows([]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Distribusi Stok</CardTitle>
        <CardDescription>Stok pusat berkurang dan stok cabang tujuan bertambah. Semua baris diproses dalam satu transaksi.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {preview ? (
          <>
            <p className="text-sm">Cabang tujuan: {branches.find((b) => b.id === target)?.label}</p>
            <div className="overflow-x-auto rounded-md border">
              <Table className="min-w-[420px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama item</TableHead>
                    <TableHead className="text-right">Stok sebelum → sesudah</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {previewRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{row.name} <span className="font-mono text-xs">{row.sku}</span></TableCell>
                      <TableCell className="text-right tabular-nums">{row.stock_qty} → {row.stock_qty - Number(row.qty)}</TableCell>
                      <TableCell className="text-right tabular-nums">{row.qty}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p aria-live="polite" className="text-sm text-muted-foreground">{previewRows.length} item · {previewRows.reduce((n, r) => n + Number(r.qty), 0)} unit</p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" className="min-h-11" onClick={() => setPreview(false)} disabled={saving}>
                Kembali
              </Button>
              <Button className="min-h-11" onClick={confirmBatch} disabled={saving}>
                Konfirmasi
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-1.5">
              <Label>Cabang tujuan *</Label>
              <select
                value={target}
                onChange={(event) => setTarget(event.target.value)}
                aria-label="Pilih cabang tujuan"
                className="min-h-11 w-full rounded-md border bg-background px-2 text-sm"
              >
                <option value="">Pilih cabang...</option>
                {targets.map((branch) => (
                  <option key={branch.id} value={branch.id}>{branch.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Item *</Label>
              <select
                value={itemId}
                onChange={(event) => setItemId(event.target.value)}
                aria-label="Pilih item"
                className="min-h-11 w-full rounded-md border bg-background px-2 text-sm"
              >
                <option value="">Pilih item...</option>
                {batchItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.sku} — {item.name} (stok {item.stock_qty})
                  </option>
                ))}
              </select>
              <Button type="button" variant="outline" className="min-h-11" onClick={addBatchRow}>Tambah</Button>
            </div>
            <div className="overflow-x-auto rounded-md border">
              <Table className="min-w-[420px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama item</TableHead>
                    <TableHead className="text-right">Stok gudang</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead><span className="sr-only">Hapus</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {batchRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-6 text-center text-sm text-muted-foreground">
                        Belum ada item dipilih.
                      </TableCell>
                    </TableRow>
                  ) : liveRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <div className="font-medium">{row.name}</div>
                        <div className="font-mono text-xs">{row.sku}</div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{row.stock_qty}</TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={1}
                          max={row.stock_qty}
                          inputMode="numeric"
                          aria-label={`Qty ${row.sku}`}
                          className="min-h-11 w-20"
                          value={row.qty}
                          onChange={(e) => setBatchRows((rows) => rows.map((r) => r.id === row.id ? { ...r, qty: e.target.value } : r))}
                        />
                      </TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="min-h-11 min-w-11"
                          aria-label={`Hapus ${row.sku}`}
                          onClick={() => setBatchRows((rows) => rows.filter((r) => r.id !== row.id))}
                        >
                          <XIcon className="size-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p aria-live="polite" className="text-xs text-muted-foreground">{validRows.length} item · {validRows.reduce((n, r) => n + Number(r.qty), 0)} unit</p>
            <div className="flex justify-end">
              <Button
                className="min-h-11"
                disabled={!target || validRows.length === 0 || validRows.length !== batchRows.length}
                onClick={() => { setPreviewRows(liveRows); setPreview(true); }}
              >
                Lanjut ke Preview
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
