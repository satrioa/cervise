"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { playPageTransition } from "@/components/layout/page-transition";
import type { Branch } from "@/lib/branch-context";
import {
  approveStockRequest,
  listStockRequests,
  rejectStockRequest,
  type CentralItemRow,
  type StockRequestRow,
} from "@/app/app/sparepart/central-actions";

/** Approve/tolak request stok cabang; stok pusat hanya berkurang saat disetujui. */
export function ApproveRequestPanel({
  items,
  branches,
  onDone,
}: {
  items: CentralItemRow[];
  branches: Branch[];
  onDone: () => void;
}) {
  const [requests, setRequests] = useState<StockRequestRow[]>([]);
  const [requestId, setRequestId] = useState("");
  const [centralId, setCentralId] = useState("");
  const [decidedQty, setDecidedQty] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    listStockRequests()
      .then((rows) => {
        const pending = rows.filter((row) => row.status === "PENDING");
        setRequests(pending);
        setRequestId(pending[0]?.id ?? "");
      })
      .catch((error) => toast.error(error instanceof Error ? error.message : "Gagal memuat request"));
  }, []);

  const pending = requests.find((row) => row.id === requestId) ?? null;
  const matched = items.find((item) => item.sku === pending?.sku) ?? null;
  const approveItem = items.find((item) => item.id === centralId) ?? matched;
  const decided = decidedQty === "" ? String(pending?.decided_qty ?? pending?.qty ?? "") : decidedQty;

  const finish = async (work: () => Promise<void>, message: string) => {
    setSaving(true);
    try {
      await work();
      playPageTransition();
      toast.success(message);
      setRequests((rows) => rows.filter((row) => row.id !== requestId));
      setRequestId("");
      setDecidedQty("");
      setReason("");
      setCentralId("");
      onDone();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal memproses request");
    } finally {
      setSaving(false);
    }
  };

  const approve = async () => {
    if (!pending || !approveItem) {
      toast.error("Pilih request dan item pusat yang sesuai");
      return;
    }
    const amount = Number(decided);
    if (!Number.isInteger(amount) || amount <= 0 || amount > pending.qty) {
      toast.error("Jumlah disetujui harus antara 1 dan jumlah request");
      return;
    }
    await finish(
      () => approveStockRequest({
        requestId: pending.id,
        decidedQty: amount,
        centralItemId: approveItem.id,
        expectedStock: approveItem.stock_qty,
      }),
      "Request disetujui",
    );
  };

  const reject = async () => {
    if (!pending) {
      toast.error("Pilih request dulu");
      return;
    }
    await finish(() => rejectStockRequest({ requestId: pending.id, reason }), "Request ditolak");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Approve Request</CardTitle>
        <CardDescription>Setujui sebagian atau seluruh request; stok pusat berkurang saat disetujui.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1.5">
          <Label>Request pending ({requests.length})</Label>
          <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-1">
            {requests.length === 0 ? (
              <p className="px-2 py-2 text-xs text-muted-foreground">Tidak ada request pending.</p>
            ) : requests.map((row) => (
              <button
                key={row.id}
                type="button"
                aria-label={`Pilih request ${row.sku} ${row.qty} unit`}
                onClick={() => { setRequestId(row.id); setCentralId(""); setDecidedQty(""); setReason(""); }}
                className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-2 text-left text-xs ${row.id === requestId ? "bg-accent" : "hover:bg-muted"}`}
              >
                <span className="min-w-0 truncate font-mono">{row.sku}</span>
                <span className="shrink-0 text-muted-foreground">{row.qty} unit</span>
              </button>
            ))}
          </div>
        </div>
        {pending ? (
          <p className="text-xs text-muted-foreground">
            {branches.find((branch) => branch.id === pending.branch_id)?.label ?? pending.branch_id}
            {pending.note ? ` · ${pending.note}` : ""}
          </p>
        ) : null}
        <div className="space-y-1.5">
          <Label>Item pusat</Label>
          <select
            value={centralId}
            onChange={(event) => setCentralId(event.target.value)}
            aria-label="Pilih item pusat untuk request ini"
            className="min-h-11 w-full rounded-md border bg-background px-2 text-sm"
          >
            <option value="">{matched ? `Otomatis: ${matched.sku}` : "Pilih item..."}</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.sku} — {item.name} (stok {item.stock_qty})
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Jumlah disetujui *</Label>
            <Input
              type="number"
              min={1}
              max={pending?.qty}
              inputMode="numeric"
              aria-label="Jumlah disetujui"
              className="min-h-11"
              value={decided}
              onChange={(event) => setDecidedQty(event.target.value)}
            />
            {approveItem ? (
              <p className="text-[11px] text-muted-foreground">Stok pusat saat ini {approveItem.stock_qty} unit.</p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label>Alasan penolakan</Label>
            <Input
              aria-label="Alasan penolakan"
              className="min-h-11"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Minimal 3 karakter"
            />
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="destructive" className="min-h-11" onClick={reject} disabled={saving || !pending || reason.trim().length < 3}>
            Tolak
          </Button>
          <Button className="min-h-11" onClick={approve} disabled={saving}>
            {saving ? "Memproses..." : "Approve"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
