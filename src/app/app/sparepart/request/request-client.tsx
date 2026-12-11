"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { playPageTransition } from "@/components/layout/page-transition";
import { listStockRequests, requestStock, type StockRequestRow } from "../central-actions";
import type { SparepartRow } from "../actions";

const STATUS_LABEL: Record<StockRequestRow["status"], string> = {
  PENDING: "Menunggu",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
};

function statusVariant(status: StockRequestRow["status"]): "secondary" | "default" | "destructive" {
  if (status === "APPROVED") return "default";
  if (status === "REJECTED") return "destructive";
  return "secondary";
}

/** Form request stok cabang + riwayat request cabang aktif. */
export default function RequestClient({
  items,
  requests,
  initialSku,
}: {
  items: SparepartRow[];
  requests: StockRequestRow[];
  initialSku: string;
}) {
  const [sku, setSku] = useState(initialSku || items[0]?.sku || "");
  const [qty, setQty] = useState("1");
  const [history, setHistory] = useState(requests);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const amount = Number(qty);
    if (!sku || !Number.isInteger(amount) || amount <= 0) {
      toast.error("Pilih item dan isi jumlah");
      return;
    }
    setSaving(true);
    try {
      await requestStock({ sku, qty: amount });
      playPageTransition();
      toast.success("Request dikirim");
      setQty("1");
      // Ambil ulang data lewat server action, bukan router.refresh(): commit
      // RSC soft navigation di shell ini bisa meninggalkan tree mati.
      setHistory(await listStockRequests());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mengirim request");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ajukan Request</CardTitle>
          <CardDescription>Pilih item yang dibutuhkan cabang ini, lalu kirim ke gudang pusat.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
            <div className="space-y-1.5">
              <Label>Item *</Label>
              <select
                value={sku}
                onChange={(event) => setSku(event.target.value)}
                aria-label="Pilih item"
                className="min-h-11 w-full rounded-md border bg-background px-2 text-sm"
              >
                <option value="">Pilih item...</option>
                {items.map((row) => (
                  <option key={row.id} value={row.sku}>
                    {row.sku} — {row.name} (stok cabang {row.stock_qty})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Jumlah *</Label>
              <Input
                type="number"
                min={1}
                inputMode="numeric"
                aria-label="Jumlah request"
                className="min-h-11"
                value={qty}
                onChange={(event) => setQty(event.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <Button className="min-h-11" onClick={submit} disabled={saving || items.length === 0}>
              {saving ? "Mengirim..." : "Kirim Request"}
            </Button>
          </div>
          {items.length === 0 ? (
            <p className="text-xs text-muted-foreground">Belum ada item cabang. Distribusikan stok dari gudang pusat dulu.</p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Riwayat Request</CardTitle>
          <CardDescription>{history.length} request tercatat.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table className="min-w-[520px]">
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Disetujui</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Alasan</TableHead>
                  <TableHead>Tanggal</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                      Belum ada request.
                    </TableCell>
                  </TableRow>
                ) : history.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs">{row.sku}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.qty}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.decided_qty ?? "—"}</TableCell>
                    <TableCell><Badge variant={statusVariant(row.status)}>{STATUS_LABEL[row.status]}</Badge></TableCell>
                    <TableCell className="max-w-48 truncate text-xs text-muted-foreground" title={row.rejection_reason ?? undefined}>
                      {row.rejection_reason ?? "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(row.created_at).toLocaleDateString("id-ID")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
