"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { playPageTransition } from "@/components/layout/page-transition";
import type { Branch } from "@/lib/branch-context";
import { distributeCentralStock, type CentralItemRow } from "@/app/app/sparepart/central-actions";

/** Distribusi satu unit serialized: pilih item, IMEI, cabang tujuan. */
export function DistribusiUnitPanel({
  items,
  branches,
  currentBranchId,
  onDone,
}: {
  items: CentralItemRow[];
  branches: Branch[];
  currentBranchId: string;
  onDone: () => void;
}) {
  const [itemId, setItemId] = useState("");
  const [target, setTarget] = useState("");
  const [imei, setImei] = useState("");
  const [saving, setSaving] = useState(false);

  const targets = branches.filter((branch) => branch.id !== "all" && branch.id !== currentBranchId);
  const selected = items.find((item) => item.id === itemId) ?? null;

  const submit = async () => {
    if (!selected) {
      toast.error("Pilih item dulu");
      return;
    }
    if (!target) {
      toast.error("Pilih cabang tujuan");
      return;
    }
    if (selected.is_serialized && !imei.trim()) {
      toast.error("IMEI wajib untuk item serialized");
      return;
    }
    setSaving(true);
    try {
      await distributeCentralStock({
        id: selected.id,
        targetBranchId: target,
        qty: 1,
        expectedStock: selected.stock_qty,
        imei: selected.is_serialized ? imei.trim() : undefined,
      });
      playPageTransition();
      toast.success("Unit didistribusikan");
      setItemId("");
      setImei("");
      onDone();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mendistribusikan unit");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Distribusi Unit (IMEI)</CardTitle>
        <CardDescription>Kirim satu unit serialized ke cabang. IMEI harus milik unit yang ada di gudang pusat.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1.5">
          <Label>Item *</Label>
          <select
            value={itemId}
            onChange={(event) => setItemId(event.target.value)}
            aria-label="Pilih item serialized"
            className="min-h-11 w-full rounded-md border bg-background px-2 text-sm"
          >
            <option value="">Pilih item...</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.sku} — {item.name}{item.imei ? ` (IMEI ${item.imei})` : ""} (stok {item.stock_qty})
              </option>
            ))}
          </select>
        </div>
        {selected?.is_serialized ? (
          <div className="space-y-1.5">
            <Label>IMEI *</Label>
            <Input
              inputMode="numeric"
              maxLength={15}
              aria-label="IMEI unit"
              className="min-h-11 font-mono"
              value={imei}
              onChange={(event) => setImei(event.target.value.replace(/\D/g, "").slice(0, 15))}
              placeholder="15 digit"
            />
          </div>
        ) : null}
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
        <div className="flex justify-end">
          <Button className="min-h-11" onClick={submit} disabled={saving}>{saving ? "Memproses..." : "Distribusi"}</Button>
        </div>
      </CardContent>
    </Card>
  );
}
