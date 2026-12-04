# CascadePageTransition tanpa remount overlay

## Konteks

Bug "tidak bisa diklik setelah transisi" terjadi saat `playPageTransition()` dipicu bersamaan `router.refresh()`. Penyebab yang teridentifikasi: `CascadePageTransition` memberikan `key={trigger}` pada root overlay (`CascadePageTransition.tsx:170`), sehingga seluruh 14 panel di-unmount dan di-mount ulang tiap kali transisi dipicu. Unmount/remount Motion bersamaan dengan commit RSC membuat React kehilangan node dan tree menjadi mati. Percobaan dengan reload penuh pada pindah cabang menghilangkan gejala, sehingga transisi terbukti menjadi pemicu.

## Tujuan

- Transisi cascade tetap berjalan (termasuk stagger dan hold saat pindah tenant).
- Tidak ada unmount/remount node overlay saat trigger berubah.
- Tidak ada tabrakan dengan `router.refresh()` dari aksi pemanggil.

## Keputusan

- Hapus `key={trigger}` dari root overlay.
- Panel dirender sekali dengan `initial={false}` dan dianimasikan lewat `variants` + `custom` index (untuk delay stagger per panel).
- Tambah state `reset` berdurasi 0 untuk memposisikan ulang panel ke titik awal sebelum `entering`, agar animasi tidak melintang dari posisi `exit` ke posisi `enter`.
- State `covered` dengan durasi 0 dipertahankan untuk `holdAtCovered` (tenant switch).
- Overlay tetap `pointer-events-none` di root dan panel.

## Komponen dan alur

### `src/components/ui/CascadePageTransition.tsx`
- `panelVariants`:
  - `enter`: `{ ...getTransform("enter"), transition: { duration: 0, ease, delay: 0 } }` (reset instan);
  - `entering`: `{ x: 0, y: 0, transition: { duration, ease, delay: delayFor(i) } }`;
  - `covered`: `{ x: 0, y: 0, transition: { duration: 0 } }`;
  - `exiting`: `{ ...getTransform("exit"), transition: { duration, ease, delay: delayFor(i) } }`;
  - `idle`: `{ ...getTransform("exit"), transition: { duration: 0 } }`.
- `delayFor(i)` memakai perhitungan `delayMultiplier`/`isOutToIn` yang sudah ada.
- `<motion.div key={i} variants={panelVariants} custom={i} initial={false} animate={transitionState} ...>`.
- Root `<div>` tanpa `key`.
- Timer effect: saat trigger berubah, set `transitionState("enter")` dulu, lalu `entering` di tick berikutnya; urutan `covered → exiting → idle` tetap seperti sekarang. `holdAtCovered` menghentikan `exiting`/`idle` seperti sebelumnya.
- `initialCovered` (tenant reveal) tetap memulai dari `covered`, lalu `exiting`, lalu `idle`.

### `src/components/layout/page-transition.tsx`
- Tidak ada perubahan. Event transisi sudah ditunda satu tick.

### Test
- `src/components/ui/cascade-page-transition.test.ts`:
  - source tidak boleh mengandung `key={trigger}`;
  - source harus mengandung `variants={panelVariants}` dan `custom={i}`;
  - panel tetap `pointer-events-none`.
- Verifikasi: `npx tsc --noEmit`, `npm test -- --run`, `npm run build`.

## Alternatif yang ditolak

- Portal ke `document.body`: masih satu React tree, tidak menjamin konflik hilang.
- Web Animations API: lebih kebal tapi menulis ulang seluruh animasi dan stagger.

## Error handling dan edge case

- `trigger === 0` dengan `initialCovered === false`: overlay tetap `idle` dan tidak dirender.
- `holdAtCovered === true`: state berhenti di `covered`, tidak ada `exiting`/`idle`.
- Perubahan cepat beberapa trigger berturut-turut: timer lama dibersihkan di cleanup effect seperti sekarang.

## Lingkup

Satu file komponen + satu file tes. Tidak mengubah data, rute, atau pemanggil.
