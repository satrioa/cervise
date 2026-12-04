"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrencyPlain } from "@/lib/format";
import { kalenderWIB } from "@/lib/operational/periode-bulan";
import { checkOpenCashSession, openCashSession, type CashSessionRow } from "@/app/app/actions/cash";
import { playPageTransition } from "@/components/layout/page-transition";
import { friendlyErrorMessage } from "@/lib/error-message";

/**
 * Saldo awal wajib untuk frontliner.
 *
 * Secara default tidak bisa ditutup dengan Escape atau klik backdrop: tanpa
 * saldo awal, Laporan Shift tidak punya pijakan. Sesi hanya bisa ditutup lewat
 * tombol Tutup Toko di dashboard.
 *
 * Manager membuka shift secara opsional dari Laporan Shift, jadi di sana
 * dialog dipasang dengan `dismissible` supaya bisa dibatalkan.
 *
 * `stale` memberi tahu ada shift lama yang belum ditutup. Index unik
 * satu-sesi-terbuka-per-cabang akan menolak sesi baru, jadi pengguna harus
 * menutup shift lama dulu — dialog mengarahkan ke sana.
 */
function sessionDate(session: CashSessionRow): string {
  const opened = new Date(session.openAt);
  if (Number.isNaN(opened.getTime())) return "sebelumnya";
  return kalenderWIB(opened);
}

export function OpeningBalanceDialog({
  open = true,
  onOpenChange,
  onOpened,
  onClose,
  staffName,
  dismissible = false,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onOpened?: (session: CashSessionRow) => void;
  onClose?: () => void;
  staffName?: string;
  /** Manager boleh membatalkan; frontliner tidak. */
  dismissible?: boolean;
}) {
  const setOpen = (next: boolean) => {
    onOpenChange?.(next);
    if (!next) onClose?.();
  };
  const [balance, setBalance] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState<CashSessionRow | null>(null);
  const [closedToday, setClosedToday] = useState<{
    closedAt: string;
    closingBalance: number | null;
  } | null>(null);
  const [suggested, setSuggested] = useState(false);
  const checkedOpenRef = useRef(false);

  useEffect(() => {
    if (!open) { checkedOpenRef.current = false; return; }
    if (checkedOpenRef.current) return;
    checkedOpenRef.current = true;
    let cancelled = false;
    checkOpenCashSession().then((result) => {
      if (cancelled || !result.ok) return;
      if (result.data.current) {
        // Sudah punya sesi hari ini — tidak perlu dialog sama sekali.
        setOpen(false);
        onOpened?.(result.data.current);
        return;
      }
      setStale(result.data.stale);
      setClosedToday(result.data.lastClosedToday);
      // Shift berikutnya biasanya mulai dari uang yang tersisa di laci shift
      // sebelumnya. Tetap bisa diubah: kadang laci diisi ulang dari brankas.
      if (result.data.lastClosingBalance !== null) {
        setBalance(String(result.data.lastClosingBalance));
        setSuggested(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, onOpened]);

  const submit = async () => {
    const value = Number(balance);
    if (!balance.trim() || !Number.isInteger(value) || value < 0) {
      setError("Saldo awal harus angka bulat dan tidak boleh negatif");
      return;
    }
    setSaving(true);
    setError(null);
    const result = await openCashSession({ openingBalance: value });
    if (!result.ok) {
      setError(friendlyErrorMessage(result.error));
      setSaving(false);
      return;
    }
    setOpen(false);
    playPageTransition();
    onOpened?.(result.data);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Frontliner: satu-satunya cara menutup adalah sesi berhasil dibuat.
        if (!next && !saving && !dismissible) return;
        setOpen(next);
      }}
    >
      <DialogContent showCloseButton={dismissible} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Saldo Awal Kas</DialogTitle>
          <DialogDescription>
            {staffName ? `${staffName} · ` : ""}Isi saldo uang di laci cabang ini sebelum mulai
            shift. Angka ini jadi pijakan Laporan Shift.
          </DialogDescription>
        </DialogHeader>

        {closedToday ? (
          <div className="rounded-lg border border-primary/40 bg-primary/5 p-3 text-xs">
            <div className="font-medium">
              Shift hari ini sudah ditutup pukul{" "}
              {new Date(closedToday.closedAt).toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
              })}
              {closedToday.closingBalance !== null
                ? ` · saldo akhir ${formatCurrencyPlain(closedToday.closingBalance)}`
                : ""}
            </div>
            <p className="mt-1 text-muted-foreground">
              Isi saldo berikutnya bila laci dipakai lagi hari ini.
            </p>
          </div>
        ) : null}

        {stale ? (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
            <div className="font-medium">Shift {sessionDate(stale)} belum ditutup</div>
            <p className="mt-1 text-muted-foreground">
              Sesi lama masih terbuka. Tutup dulu supaya laporan hari itu lengkap —{" "}
              <Link href="/app/laporan/shift" className="underline underline-offset-2">
                buka Laporan Shift
              </Link>
              .
            </p>
          </div>
        ) : null}

        <div className="grid gap-1.5">
          <Label htmlFor="opening">Saldo awal (Rp)</Label>
          <Input
            id="opening"
            aria-invalid={Boolean(error)}
            inputMode="numeric"
            autoFocus
            value={balance}
            onChange={(event) => {
              setBalance(event.target.value.replace(/\D/g, ""));
              setError(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") void submit();
            }}
            placeholder="0"
            className="font-mono"
          />
          {balance ? (
            <p className="text-xs text-muted-foreground">
              {formatCurrencyPlain(Number(balance))}
              {suggested ? " · saran dari saldo akhir shift sebelumnya" : ""}
            </p>
          ) : null}
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
        </div>

        <DialogFooter>
          <Button onClick={submit} disabled={saving} className="w-full">
            {saving ? "Menyimpan..." : closedToday ? "Buka Shift Baru" : "Buka Shift"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
