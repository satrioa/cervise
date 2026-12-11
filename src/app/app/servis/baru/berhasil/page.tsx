"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PrinterIcon, MessageCircleIcon, HomeIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getServisDetail, type ServisDetail } from "@/app/app/servis/actions";
import { getReceiptAppearance } from "@/app/app/pengaturan/tampilan/actions";
import { publicTrackingUrl, renderThermalHtml, toPrintData, type PrintContext } from "@/components/print-templates";
import { printReceipt } from "@/lib/printer";
import { formatCurrencyPlain } from "@/lib/format";
import { servisLabel } from "@/lib/operational/servis-list";
import { buildServisBaruWaUrl } from "@/lib/servis-wa";
import { useTenantOptional } from "@/lib/tenant-context";
import { useBranchOptional } from "@/lib/branch-context";

function customerOf(detail: ServisDetail | null) {
  const rel = (detail as any)?.cervise_customers;
  return Array.isArray(rel) ? rel[0] ?? null : rel ?? null;
}

function ServisBerhasilContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id") ?? "";
  const tenantCtx = useTenantOptional();
  const branchCtx = useBranchOptional();
  const activeTenant = useMemo(
    () => tenantCtx?.tenants.find((t) => t.id === tenantCtx.activeOrgId) ?? null,
    [tenantCtx?.tenants, tenantCtx?.activeOrgId],
  );
  const branch = branchCtx?.branch;
  const [detail, setDetail] = useState<ServisDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const [showCheck, setShowCheck] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setShowCheck(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!id) {
      setError("ID servis tidak ditemukan.");
      setLoading(false);
      return;
    }
    let cancelled = false;
    getServisDetail(id)
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Gagal memuat servis");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const customer = customerOf(detail);
  const device = detail ? `${(detail as any).merk ?? ""} ${(detail as any).tipe ?? ""}`.trim() || (detail as any).device : "-";
  const teknisi = (detail as any)?.teknisi?.full_name ?? (detail as any)?.teknisi?.email ?? "-";
  const estimasi = (detail as any)?.price_estimasi ?? (detail as any)?.price ?? null;
  const trackingUrl = detail ? publicTrackingUrl(activeTenant?.slug, (detail as any).tracking_code) : "";

  const waUrl = detail
    ? buildServisBaruWaUrl(customer?.phone, {
        serviceNumber: servisLabel({ id: detail.id, serviceNumber: detail.service_number }),
        device,
        complaint: detail.complaint || "-",
        customerName: customer?.name || "Pelanggan",
        trackingUrl,
      })
    : null;

  const handlePrint = async () => {
    if (!detail || printing) return;
    setPrinting(true);
    try {
      const appearance = await getReceiptAppearance().catch(() => ({ logoUrl: null, footerText: null }));
      const printContext: PrintContext = {
        brandName: activeTenant?.name ?? null,
        branchName: branch?.label ?? null,
        address: null,
        phone: branch?.phone ?? null,
        tenantSlug: activeTenant?.slug ?? null,
        receiptLogoUrl: appearance.logoUrl,
        receiptFooterText: appearance.footerText,
      };
      const data = toPrintData(detail, printContext, detail);
      const result = await printReceipt({
        kind: "service",
        html: renderThermalHtml(data),
        trackingUrl: publicTrackingUrl(data.service.tenantSlug, data.service.trackingCode),
        service: data,
      });
      if (!result.fallback) toast.success("Nota dikirim ke printer");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mencetak nota");
    } finally {
      setPrinting(false);
    }
  };

  const handleWhatsApp = () => {
    if (!waUrl) {
      toast.error("Nomor HP customer tidak valid");
      return;
    }
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="min-h-svh bg-transparent text-foreground">
      <div className="mx-auto flex min-h-svh max-w-2xl flex-col px-4 py-10 sm:px-6">
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600">
            <span className="t-success-check" data-state={showCheck ? "in" : "out"} aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" className="size-10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4.5 12.75l6 6 9-13.5" />
              </svg>
            </span>
          </div>
          <h1 className="font-heading text-2xl font-semibold">Berhasil mencatat Servis</h1>
          <p className="mt-2 text-sm text-muted-foreground">Servis baru sudah tersimpan dan siap diproses.</p>

          <Card className="mt-8 w-full text-left">
            <CardContent className="space-y-3 p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Ringkasan servis</p>
              {loading ? (
                <p className="text-sm text-muted-foreground">Memuat ringkasan...</p>
              ) : error ? (
                <p className="text-sm text-destructive">{error}</p>
              ) : detail ? (
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Nomor servis</dt><dd className="font-medium text-right">{servisLabel({ id: detail.id, serviceNumber: detail.service_number })}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Device</dt><dd className="font-medium text-right">{device}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Nama customer</dt><dd className="font-medium text-right">{customer?.name || "-"}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Teknisi</dt><dd className="font-medium text-right">{teknisi}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Keluhan</dt><dd className="font-medium text-right">{detail.complaint || "-"}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Estimasi biaya</dt><dd className="font-medium text-right">{estimasi != null ? formatCurrencyPlain(Number(estimasi)) : "-"}</dd></div>
                </dl>
              ) : null}
            </CardContent>
          </Card>

          <div className="mt-8 flex w-full flex-col gap-3">
            <Button onClick={handlePrint} disabled={loading || !!error || printing} className="w-full">
              <PrinterIcon className="size-4" />
              {printing ? "Mencetak..." : "Cetak nota"}
            </Button>
            <Button variant="outline" onClick={handleWhatsApp} disabled={loading || !!error} className="w-full">
              <MessageCircleIcon className="size-4" />
              Kirim WhatsApp
            </Button>
            <Button variant="ghost" asChild className="w-full">
              <a href="/app">
                <HomeIcon className="size-4" />
                Kembali ke beranda
              </a>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ServisBerhasilPage() {
  return (
    <Suspense fallback={<div className="min-h-svh bg-transparent" />}>
      <ServisBerhasilContent />
    </Suspense>
  );
}
