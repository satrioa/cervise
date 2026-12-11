"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { playPageTransition } from "@/components/layout/page-transition";
import { purchaseCentralStock, type CentralItemRow } from "@/app/app/sparepart/central-actions";

/** Beli stok gudang pusat: stok pusat bertambah, modal diperbarui, tercatat di ledger. */
export function BeliStokPanel({ items, onDone }: { items: CentralItemRow[]; onDone: () => void }) {
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("1");
  const [cost, setCost] = useState("");
  const [saving, setSaving] = useState(false);

  const item = items.find((row) => row.id === itemId) ?? null;

  const submit = async () => {
    if (!item) {
      toast.error("Pilih item dulu");
      return;
    }
    const amount = Number(qty);
    if (!Number.isInteger(amount) || amount <= 0) {
      toast.error("Jumlah harus bilangan bulat lebih dari nol");
      return;
    }
    setSaving(true);
    try {
      await purchaseCentralStock({
        id: item.id,
        qty: amount,
        unitCost: cost === "" ? item.cost : Number(cost),
        expectedStock: item.stock_qty,
      });
      playPageTransition();
      toast.success("Stok pusat dibeli");
      setItemId("");
      setQty("1");
      setCost("");
      onDone();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal membeli stok");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Beli Stok</CardTitle>
        <CardDescription>Stok pusat bertambah dan modal diperbarui. Tercatat di ledger stok.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1.5">
          <Label>Item *</Label>
          <select
            value={itemId}
            onChange={(event) => setItemId(event.target.value)}
            aria-label="Pilih item untuk dibeli"
            className="min-h-11 w-full rounded-md border bg-background px-2 text-sm"
          >
            <option value="">Pilih item...</option>
            {items.map((row) => (
              <option key={row.id} value={row.id}>
                {row.sku} — {row.name} (stok {row.stock_qty})
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Jumlah beli *</Label>
            <Input type="number" min={1} inputMode="numeric" aria-label="Jumlah beli" className="min-h-11" value={qty} onChange={(e) => setQty(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Harga beli per unit (Rp)</Label>
            <Input type="number" min={0} inputMode="numeric" aria-label="Harga beli per unit" className="min-h-11" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="Modal saat ini" />
          </div>
        </div>
        <div className="flex justify-end">
          <Button className="min-h-11" onClick={submit} disabled={saving}>{saving ? "Memproses..." : "Beli"}</Button>
        </div>
      </CardContent>
    </Card>
  );
}
