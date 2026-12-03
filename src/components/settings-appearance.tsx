"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";
import { LacakPage } from "@/components/public/lacak-shell";
import { saveLacakAppearance } from "@/app/app/pengaturan/tampilan/actions";
import { playPageTransition } from "@/components/layout/page-transition";
import {
  DEFAULT_LACAK_APPEARANCE,
  LACAK_DENSITIES,
  LACAK_FONTS,
  LACAK_PALETTES,
  resolveLacakScheme,
  type LacakAppearance,
} from "@/lib/operational/lacak-appearance";
import { LandingSection } from "@/components/settings-appearance-landing";
import { IPhone17ProMax } from "@/components/ui/apple-iphone-17-pro";
import type { PublicTenant } from "@/lib/public/landing";
import type { PublicServisResult } from "@/lib/public/lookup";

const PALETTE_LABEL: Record<(typeof LACAK_PALETTES)[number], string> = {
  graphite: "Graphite",
  indigo: "Indigo",
  crimson: "Crimson",
  sage: "Sage",
  amber: "Amber",
  violet: "Violet",
};

const PALETTE_SWATCH: Record<(typeof LACAK_PALETTES)[number], [string, string]> = {
  graphite: ["#71717a", "#a1a1aa"],
  indigo: ["#3b82f6", "#1e40af"],
  crimson: ["#ef4444", "#991b1b"],
  sage: ["#22c55e", "#15803d"],
  amber: ["#f59e0b", "#b45309"],
  violet: ["#a855f7", "#7e22ce"],
};

const FONT_LABEL: Record<(typeof LACAK_FONTS)[number], string> = {
  geist: "Geist",
  inter: "Inter",
  mono: "Geist Mono",
};

/**
 * Nama keluarga untuk pratinjau huruf di kartu pilihan. Harus sama dengan
 * blok `.lacak-theme[data-font=...]` di `globals.css`, bukan dengan nama
 * `* Variable` yang tidak pernah dimuat.
 */
const FONT_SAMPLE_STACK: Record<(typeof LACAK_FONTS)[number], string> = {
  geist: "Geist, system-ui, sans-serif",
  inter: "Inter, system-ui, sans-serif",
  mono: '"Geist Mono", ui-monospace, "SF Mono", monospace',
};

const DENSITY_LABEL: Record<(typeof LACAK_DENSITIES)[number], string> = {
  comfortable: "Longgar",
  cozy: "Sedang",
  compact: "Padat",
};

export function StoreAppearancePage({ initial, tenant }: { initial: LacakAppearance; tenant: PublicTenant }) {
  const router = useRouter();
  const [tenantData, setTenant] = useState<PublicTenant>(tenant);
  const [draft, setDraft] = useState<LacakAppearance>(initial);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(initial);
  }, [initial]);

  useEffect(() => {
    setTenant(tenant);
  }, [tenant]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);

  const set = <K extends keyof LacakAppearance>(key: K, value: LacakAppearance[K]) =>
    setDraft((sekarang) => ({ ...sekarang, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveLacakAppearance(draft);
      playPageTransition();
      router.refresh();
      toast.success("Tampilan Lacak diperbarui");
    } catch (e: any) {
      toast.error(e?.message ?? "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => setDraft(initial);

  return (
    <div className="min-h-svh bg-background text-foreground">
      <PageHeader
        title="Tampilan Store"
        titleClassName="font-heading text-2xl"
        description="Atur tampilan halaman Lacak/Store publik (mode, warna, tipografi, banner, dan identitas). Pengaturan di sini tidak mengubah tampilan aplikasi yang Anda pakai sendiri."
      />

      {dirty ? (
        <div className="fixed bottom-[var(--dock-clearance)] left-1/2 z-40 flex w-fit max-w-[calc(100vw-16px)] -translate-x-1/2 items-center gap-3 rounded-2xl border bg-background/95 px-3 py-2.5 shadow-2xl shadow-black/15 backdrop-blur-xl supports-[backdrop-filter]:backdrop-blur-xl animate-in slide-in-from-bottom-2 fade-in-0 lg:bottom-6">
          <div aria-hidden className="absolute -top-1.5 left-1/2 hidden h-1 w-10 -translate-x-1/2 rounded-full bg-foreground/10 lg:block" />
          <span className="px-1 text-sm font-medium whitespace-nowrap">Ada perubahan</span>
          <span aria-hidden className="hidden h-4 w-px bg-border/60 sm:block" />
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" type="button" disabled={saving} onClick={handleDiscard}>
              Buang
            </Button>
            <Button size="sm" type="button" disabled={saving} onClick={handleSave}>
              {saving ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mx-auto max-w-6xl px-8 py-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div>
            <section>
              <SectionHeader title="Mode" hint="Terang, gelap, atau mengikuti perangkat pengunjung." />
              <div className="mt-4 grid max-w-2xl grid-cols-3 gap-3">
                <ModeCard
                  id="light"
                  label="Terang"
                  icon={<SunIcon className="size-3.5" />}
                  active={draft.mode === "light"}
                  onSelect={() => set("mode", "light")}
                  scheme="light"
                />
                <ModeCard
                  id="dark"
                  label="Gelap"
                  icon={<MoonIcon className="size-3.5" />}
                  active={draft.mode === "dark"}
                  onSelect={() => set("mode", "dark")}
                  scheme="dark"
                />
                <ModeCard
                  id="system"
                  label="Sistem"
                  icon={<MonitorIcon className="size-3.5" />}
                  active={draft.mode === "system"}
                  onSelect={() => set("mode", "system")}
                  scheme="split"
                />
              </div>
            </section>

            <section className="mt-10">
              <SectionHeader title="Palette" hint="Warna utama dan aksen." />
              <div className="mt-4 grid max-w-2xl grid-cols-3 gap-3 sm:grid-cols-6">
                {LACAK_PALETTES.map((p) => {
                  const swatch = PALETTE_SWATCH[p];
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => set("palette", p)}
                      aria-pressed={draft.palette === p}
                      className={`group relative flex flex-col items-center gap-2 rounded-xl border p-3 transition-colors ${
                        draft.palette === p
                          ? "border-foreground/60 bg-foreground/[0.04]"
                          : "border-border/60 bg-background/40 hover:border-border"
                      }`}
                    >
                      <div className="relative flex size-12 items-center justify-center">
                        <span
                          className="absolute size-12 rounded-full opacity-30 blur-md"
                          style={{ background: swatch[0] }}
                        />
                        <span
                          className="relative size-7 rounded-full ring-2 ring-background"
                          style={{ background: swatch[0] }}
                        />
                        <span
                          className="-ml-3 relative size-7 rounded-full ring-2 ring-background"
                          style={{ background: swatch[1] }}
                        />
                      </div>
                      <span className="font-medium text-xs">{PALETTE_LABEL[p]}</span>
                      {draft.palette === p ? (
                        <CheckIcon className="absolute top-1.5 right-1.5 size-3 opacity-80" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="mt-10">
              <SectionHeader title="Density" hint="Renggang untuk dibaca, rapat untuk layar kecil." />
              <div className="mt-4 max-w-2xl rounded-xl border border-border/60 bg-background/40 p-1">
                <div className="grid grid-cols-3 gap-1">
                  {LACAK_DENSITIES.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => set("density", d)}
                      aria-pressed={draft.density === d}
                      className={`rounded-lg px-3 py-2.5 text-sm transition-colors ${
                        draft.density === d
                          ? "bg-foreground text-background"
                          : "text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground"
                      }`}
                    >
                      {DENSITY_LABEL[d]}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="mt-10">
              <SectionHeader title="Font" hint="Berlaku untuk halaman Lacak, bukan untuk aplikasi." />
              <div className="mt-4 grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3">
                {LACAK_FONTS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => set("font", f)}
                    aria-pressed={draft.font === f}
                    className={`relative rounded-xl border p-4 text-left transition-colors ${
                      draft.font === f
                        ? "border-foreground/60 bg-foreground/[0.04]"
                        : "border-border/60 bg-background/40 hover:border-border"
                    }`}
                  >
                    <div className="text-xl tracking-tight" style={{ fontFamily: FONT_SAMPLE_STACK[f] }}>
                      AaBbCc 0123
                    </div>
                    <div className="mt-2 font-mono text-[10px] text-muted-foreground uppercase tracking-[0.25em]">
                      {FONT_LABEL[f]}
                    </div>
                    {draft.font === f ? (
                      <CheckIcon className="absolute top-2.5 right-2.5 size-3.5 opacity-80" />
                    ) : null}
                  </button>
                ))}
              </div>
            </section>
          </div>

          <aside className="lg:sticky lg:top-8 lg:self-start">
            <div className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.3em]">Pratinjau</div>
            <div className="mt-2 flex items-center justify-between text-muted-foreground text-xs">
              <span>Menampilkan halaman Lacak sungguhan.</span>
              <button
                type="button"
                onClick={() => setDraft({ ...DEFAULT_LACAK_APPEARANCE })}
                className="font-mono text-[10px] uppercase tracking-[0.25em] transition-colors hover:text-foreground"
              >
                Default
              </button>
            </div>
            <div className="mt-2">
              <LacakPreview appearance={draft} tenant={tenantData} />
            </div>
          </aside>
        </div>

        <LandingSection tenant={tenantData} onSaved={setTenant} />
      </div>
    </div>
  );
}

/**
 * Pratinjau merender `LacakPage` yang sama dengan halaman publik di dalam frame
 * iPhone, sehingga tidak ada bingkai tambahan yang menyimpang dari tampilan
 * sebenarnya. Tema memakai `draft` (belum disimpan) supaya perubahan langsung
 * terlihat.
 */
function LacakPreview({ appearance, tenant }: { appearance: LacakAppearance; tenant: PublicTenant }) {
  // `system` tidak bisa dibaca di server; pratinjau berjalan di klien.
  const prefersDark =
    typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const mode = resolveLacakScheme(appearance.mode, prefersDark) === "lacak-dark" ? "dark" : "light";

  const dummyResult: PublicServisResult = {
    serviceNumber: "SRV-0426",
    trackingCode: "F5FB0DFCB6",
    device: "iPhone 15 Pro Max",
    status: "Dikerjakan",
    createdAt: new Date().toISOString(),
    branchName: tenant.branchName ?? "Cabang Utama",
    teknisiName: "Budi Santoso",
    garansiUntil: null,
    garansi: { state: "aktif", pct: 40, daysLeft: 36, total: 90 },
    history: [
      { at: new Date().toISOString(), from: null, to: "Masuk" },
      { at: new Date().toISOString(), from: "Masuk", to: "Dikerjakan" },
    ],
  };

  const previewTenant = {
    ...tenant,
    bannerUrls:
      tenant.bannerUrls.length >= 2
        ? tenant.bannerUrls
        : tenant.bannerUrls.length === 1
          ? [...tenant.bannerUrls, ...demoBanners(tenant.name).slice(1)]
          : demoBanners(tenant.name),
  };

  return (
    <IPhone17ProMax frameColor="graphite" showStatusBar time="9:41" onScreenTap={() => {}} onDynamicIslandTap={() => {}}>
      <div className="h-full w-full overflow-y-auto bg-background [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <LacakPage
          tenant={previewTenant}
          appearance={{ ...appearance, mode }}
          initialResult={dummyResult}
          initialError={null}
        />
      </div>
    </IPhone17ProMax>
  );
}

function demoBanners(name: string): string[] {
  const label = (n: number) =>
    `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 600'>
        <defs><linearGradient id='g${n}' x1='0' y1='0' x2='1' y2='1'>
          <stop offset='0%' stop-color='${n === 1 ? "#2563eb" : n === 2 ? "#7c3aed" : "#059669"}'/>
          <stop offset='100%' stop-color='${n === 1 ? "#0ea5e9" : n === 2 ? "#db2777" : "#0d9488"}'/>
        </linearGradient></defs>
        <rect width='1200' height='600' fill='url(#g${n})'/>
        <text x='60' y='120' font-family='Arial,sans-serif' font-size='56' font-weight='700' fill='white'>${name || "Toko"}</text>
        <text x='60' y='200' font-family='Arial,sans-serif' font-size='34' fill='rgba(255,255,255,0.9)'>Banner ${n} (Pratinjau)</text>
      </svg>`,
    )}`;
  return [label(1), label(2), label(3)];
}

function SectionHeader({ title, hint }: { title: string; hint?: string }) {
  return (
    <div>
      <h2 className="font-heading text-base">{title}</h2>
      {hint ? <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function ModeCard({
  id,
  label,
  icon,
  active,
  onSelect,
  scheme,
}: {
  id: string;
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onSelect: () => void;
  scheme: "light" | "dark" | "split";
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={`flex flex-col items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
        active ? "border-foreground/60 bg-foreground/[0.04]" : "border-border/60 bg-background/40 hover:border-border"
      }`}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          {icon}
          {label}
        </span>
        {active ? <CheckIcon className="size-3.5 opacity-80" /> : null}
      </div>
      <ModePreview scheme={scheme} />
      {id ? <span className="sr-only">{label}</span> : null}
    </button>
  );
}

function ModePreview({ scheme }: { scheme: "light" | "dark" | "split" }) {
  if (scheme === "split") {
    return (
      <div className="flex h-14 w-full overflow-hidden rounded-md ring-1 ring-border/60">
        <div className="w-1/2 bg-[#fafafa]" />
        <div className="w-1/2 bg-[#0a0a0a]" />
      </div>
    );
  }
  return (
    <div
      className={`h-14 w-full rounded-md ring-1 ring-border/60 ${scheme === "light" ? "bg-[#fafafa]" : "bg-[#0a0a0a]"}`}
    />
  );
}
