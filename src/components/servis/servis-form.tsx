"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectTrigger, SelectPopup, SelectItem, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import JellyRadio from "@/components/ui/jelly-radio";
import { KerusakanTagInput } from "./kerusakan-tag-input";
import { KelengkapanSelect } from "./kelengkapan-select";
import { GaransiField } from "./garansi-field";
import { CustomerAutocomplete } from "./customer-autocomplete";
import { PatternLock } from "./pattern-lock";
import { KondisiAwalForm } from "./kondisi-awal-form";
import { teknisiLabel } from "@/lib/servis-technisi-label";
import { toast } from "sonner";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";
import { createServis, getTeknisi, updateKondisiAwal } from "@/app/app/servis/actions";
import { playPageTransition } from "@/components/layout/page-transition";
import type { KondisiAwal } from "@/lib/servis-constants";
import { friendlyErrorMessage } from "@/lib/error-message";
import { firstFieldError, validateServisForm } from "./servis-form-validation";

type ServisFormProps = {
  closeGuardRef?: MutableRefObject<(() => boolean) | null>;
  onSuccess?: (id: string) => void;
  onCancel?: () => void;
};

export function ServisForm({ closeGuardRef, onSuccess, onCancel }: ServisFormProps = {}) {
  // Satu kunci per percobaan simpan: retry aksi yang sama tidak membuat tiket kedua.
  const idempotencyKeyRef = useRef<string | null>(null);

  // device
  const [merk, setMerk] = useState("");
  const [tipe, setTipe] = useState("");
  const [imei1, setImei1] = useState("");
  const [imei2, setImei2] = useState("");
  const [kerusakan, setKerusakan] = useState<string[]>([]);
  const [kelengkapan, setKelengkapan] = useState<string[]>([]);
  const [passwordType, setPasswordType] = useState<"PIN" | "POLA">("PIN");
  const [passwordValue, setPasswordValue] = useState("");

  // customer
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custAddr, setCustAddr] = useState("");

  // teknisi & garansi & estimasi
  const [teknisiId, setTeknisiId] = useState("");
  const [teknisiOpts, setTeknisiOpts] = useState<{ id: string; full_name: string | null; phone: string | null }[]>([]);
  const [garansiVal, setGaransiVal] = useState<number | "">("");
  const [garansiUnit, setGaransiUnit] = useState<"hari" | "bulan" | "tahun">("hari");
  const [priceEstimasi, setPriceEstimasi] = useState<number | "">("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Alur kondisi awal. `kondisiYa` = periksa kondisi setelah servis tersimpan;
  // "Tidak" = simpan lalu langsung selesai. `kondisiOpen` menampilkan formnya.
  const [kondisiYa, setKondisiYa] = useState(true);
  const [kondisiOpen, setKondisiOpen] = useState(false);

  // post-save: form kondisi menggantikan tampilan form, bukan modal di atasnya.
  const [savedId, setSavedId] = useState<string | null>(null);

  useEffect(() => {
    getTeknisi().then(setTeknisiOpts).catch(() => {});
  }, []);

  const isDirty =
    !!merk || !!tipe || !!imei1 || !!imei2 || kerusakan.length > 0 || kelengkapan.length > 0 || !!passwordValue || !!custName || !!custPhone || !!custAddr || !!teknisiId || garansiVal !== "" || priceEstimasi !== "";

  const { confirmLeave } = useUnsavedGuard(isDirty && !savedId, "Discard changes? Perubahan belum disimpan.");
  if (closeGuardRef) closeGuardRef.current = confirmLeave;

  const finish = (id: string) => {
    if (onSuccess) {
      onSuccess(id);
      return;
    }
    window.location.assign(`/app/servis/baru/berhasil?id=${encodeURIComponent(id)}`);
  };

  const validate = () => {
    const errors = validateServisForm({
      teknisiId, merk, tipe, kerusakan, custName, custPhone,
      passwordType, passwordValue, garansiVal, priceEstimasi,
    });
    setFieldErrors(errors);
    return firstFieldError(errors);
  };

  /** Memvalidasi lalu menyimpan servis. Satu jalur untuk dua pemicu. */
  const saveServis = async () => {
    const msg = validate();
    if (msg) {
      setError(msg);
      return null;
    }
    setLoading(true);
    setError(null);
    idempotencyKeyRef.current ??= crypto.randomUUID();
    try {
      const res = await createServis({
        idempotencyKey: idempotencyKeyRef.current,
        teknisi_id: teknisiId,
        merk: merk.trim(),
        tipe: tipe.trim(),
        imei1: imei1.trim() || null,
        imei2: imei2.trim() || null,
        kerusakan,
        kelengkapan,
        password_type: passwordType,
        password_value: passwordValue.trim() || undefined,
        customer_name: custName.trim(),
        customer_address: custAddr.trim() || undefined,
        customer_phone: custPhone.trim(),
        garansi_value: garansiVal === "" ? null : Number(garansiVal),
        garansi_unit: garansiVal === "" ? undefined : garansiUnit,
        price_estimasi: priceEstimasi === "" ? null : Number(priceEstimasi),
      });
      playPageTransition();
      return res;
    } catch (err: unknown) {
      setError(friendlyErrorMessage(err, "Gagal menyimpan"));
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Sudah tersimpan (mis. lewat Check Kondisi lalu switch kondisi dimatikan):
    // jangan buat servis kedua, langsung selesaikan.
    if (savedId) {
      finish(savedId);
      return;
    }
    const res = await saveServis();
    if (!res) return;
    setSavedId(res.id);
    // "Ya" membuka langkah kondisi; "Tidak" langsung selesai.
    if (kondisiYa) setKondisiOpen(true);
    else finish(res.id);
  };

  const handleKondisiSave = async (data: KondisiAwal) => {
    if (!savedId) return;
    try {
      await updateKondisiAwal(savedId, data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menyimpan kondisi awal");
      return;
    }
    playPageTransition();
    finish(savedId);
  };
  const handleSkip = () => {
    if (savedId) finish(savedId);
  };

  const handleCancel = () => {
    if (!confirmLeave()) return;
    if (onCancel) {
      onCancel();
      return;
    }
    window.location.assign("/app");
  };

  return (
    <>
      {/*
        Setelah servis tersimpan dan langkah kondisi dibuka, form kondisi
        MEGANTIKAN tampilan form servis -- bukan modal di atasnya. Alasannya
        modalnya tumpang tindih dengan form yang masih kelihatan di belakang,
        dan form itu sudah tidak bisa diedit tanpa menggantungkan pengguna di
        dua tempat. Data form sudah tersimpan, jadi tidak ada yang hilang.
      */}
      {kondisiOpen && savedId ? (
        <KondisiAwalForm onSave={handleKondisiSave} onSkip={handleSkip} />
      ) : (
      <form onSubmit={handleSubmit} className="mx-auto max-w-3xl space-y-6 px-4 sm:px-6 lg:px-0 py-6">
        {error && <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}

        {/* Teknisi - wajib */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Teknisi</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              <Label>Teknisi *</Label>
              <Select value={teknisiId} onValueChange={(v) => setTeknisiId(v as string)}>
                <SelectTrigger aria-invalid={Boolean(fieldErrors.teknisiId)}>
                  {/* Children WAJIB diisi eksplisit. `Select.Value` milik base-ui
                     menampilkan value mentah kalau tidak diberi children --
                     jadi tanpa baris ini trigger menampilkan UUID teknisi,
                     bukan namanya. Select lain di repo ini sudah melakukan
                     hal yang sama. */}
                  <SelectValue placeholder="Pilih teknisi">
                    {teknisiLabel(teknisiOpts.find((t) => t.id === teknisiId))}
                  </SelectValue>
                </SelectTrigger>
                <SelectPopup matchTriggerWidth>
                  {teknisiOpts.length === 0 ? <SelectItem value="__empty" disabled>Tidak ada teknisi</SelectItem> : teknisiOpts.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{teknisiLabel(t)}</SelectItem>
                  ))}
                </SelectPopup>
              </Select>
              {fieldErrors.teknisiId ? <p className="text-xs text-destructive">{fieldErrors.teknisiId}</p> : null}
            </div>
          </CardContent>
        </Card>

        {/* Informasi Device */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Informasi Device</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Merk Handphone *</Label>
                <Input aria-invalid={Boolean(fieldErrors.merk)} placeholder="Samsung, iPhone, Oppo..." value={merk} onChange={(e) => setMerk(e.target.value)} />
                {fieldErrors.merk ? <p className="text-xs text-destructive">{fieldErrors.merk}</p> : null}
              </div>
              <div className="space-y-1.5">
                <Label>Tipe Handphone *</Label>
                <Input aria-invalid={Boolean(fieldErrors.tipe)} placeholder="A54, 14 Pro, Reno 8..." value={tipe} onChange={(e) => setTipe(e.target.value)} />
                {fieldErrors.tipe ? <p className="text-xs text-destructive">{fieldErrors.tipe}</p> : null}
              </div>
              <div className="space-y-1.5">
                <Label>IMEI / SN 1</Label>
                <Input placeholder="Opsional" value={imei1} onChange={(e) => setImei1(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>IMEI / SN 2 (Opsional)</Label>
                <Input placeholder="Opsional" value={imei2} onChange={(e) => setImei2(e.target.value)} />
              </div>
            </div>

            <Separator />

            <div className="space-y-1.5">
              <Label>Kerusakan (Tag) *</Label>
              <KerusakanTagInput value={kerusakan} onChange={setKerusakan} />
              {fieldErrors.kerusakan ? <p className="text-xs text-destructive">{fieldErrors.kerusakan}</p> : null}
            </div>

            <div className="space-y-1.5">
              <Label>Kelengkapan</Label>
              <KelengkapanSelect value={kelengkapan} onChange={setKelengkapan} />
            </div>

            <Separator />

            <div className="space-y-3">
              <Label>Password Device (opsional)</Label>
              <div className="flex gap-2">
                <button type="button" onClick={() => { setPasswordType("PIN"); setPasswordValue(""); }} className={`flex-1 rounded-lg border px-4 py-2 text-sm font-medium ${passwordType === "PIN" ? "bg-foreground text-background border-foreground" : "bg-background hover:bg-muted border-border"}`}>PIN</button>
                <button type="button" onClick={() => { setPasswordType("POLA"); setPasswordValue(""); }} className={`flex-1 rounded-lg border px-4 py-2 text-sm font-medium ${passwordType === "POLA" ? "bg-foreground text-background border-foreground" : "bg-background hover:bg-muted border-border"}`}>POLA</button>
              </div>
              {passwordType === "PIN" ? (
                <Input aria-invalid={Boolean(fieldErrors.passwordValue)} placeholder="Masukkan PIN (4-8 digit)" value={passwordValue} onChange={(e) => setPasswordValue(e.target.value.replace(/\D/g, ""))} maxLength={8} inputMode="numeric" />
              ) : (
                <PatternLock value={passwordValue} onChange={setPasswordValue} />
              )}
              {fieldErrors.passwordValue ? <p className="text-xs text-destructive">{fieldErrors.passwordValue}</p> : null}
            </div>
          </CardContent>
        </Card>

        {/* Informasi Customer */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Informasi Customer</CardTitle>
          </CardHeader>
          <CardContent>
            <CustomerAutocomplete name={custName} phone={custPhone} address={custAddr} onNameChange={setCustName} onPhoneChange={setCustPhone} onAddressChange={setCustAddr} nameError={fieldErrors.custName} phoneError={fieldErrors.custPhone} />
          </CardContent>
        </Card>

        {/* Garansi */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Garansi (opsional)</CardTitle>
            <CardDescription>Kosongkan untuk memakai garansi default saat status Sudah Diambil.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <Label>Garansi</Label>
            <GaransiField value={garansiVal} unit={garansiUnit} onValueChange={setGaransiVal} onUnitChange={setGaransiUnit} />
            {fieldErrors.garansiVal ? <p className="text-xs text-destructive">{fieldErrors.garansiVal}</p> : null}
          </CardContent>
        </Card>

        {/* Estimasi Biaya - opsional */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Estimasi Biaya <span className="font-normal text-muted-foreground">(Opsional)</span></CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <Label>Estimasi (Rp)</Label>
            <Input aria-invalid={Boolean(fieldErrors.priceEstimasi)} type="number" min={0} placeholder="Kosongkan jika belum tahu, cth: 350000" value={priceEstimasi} onChange={(e) => { const v = e.target.value; if (v === "") setPriceEstimasi(""); else setPriceEstimasi(Math.max(0, Number(v))); }} />
            {fieldErrors.priceEstimasi ? <p className="text-xs text-destructive">{fieldErrors.priceEstimasi}</p> : null}
            <p className="text-[11px] text-muted-foreground">Hanya info awal. Total bayar final dari riwayat pembayaran di detail servis.</p>
          </CardContent>
        </Card>

        {/* Kondisi awal — dipisah dari Estimasi biaya. "Ya" membuka form
            pemeriksaan setelah servis tersimpan; "Tidak" langsung selesai. */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Kondisi Awal</CardTitle>
            <CardDescription>Periksa kondisi perangkat sebelum dikerjakan.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <JellyRadio
              items={[{ value: "ya", label: "Ya" }, { value: "tidak", label: "Tidak" }]}
              value={kondisiYa ? "ya" : "tidak"}
              onChange={(v: string) => setKondisiYa(v === "ya")}
              chipColor="#e4e4e7"
              activeColor="#18181b"
              textColor="#18181b"
              activeTextColor="#f5f5f5"
              invertDark
              size="md"
              gap={8}
              radius={18}
              ariaLabel="Check kondisi awal"
            />
            <p className="text-[11px] text-muted-foreground">
              {kondisiYa ? "Form pemeriksaan muncul setelah servis disimpan." : "Servis langsung selesai tanpa pemeriksaan kondisi."}
            </p>
          </CardContent>
        </Card>

        <div className="flex gap-2 justify-end">
          <Button type="button" variant="outline" onClick={handleCancel} disabled={loading}>Batal</Button>
          <Button type="submit" disabled={loading}>{loading ? "Menyimpan..." : "Simpan Servis (Masuk)"}</Button>
        </div>
      </form>
      )}
    </>
  );
}
