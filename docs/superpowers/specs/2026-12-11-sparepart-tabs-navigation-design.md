# Tab Navigasi Halaman Sparepart — Design Spec

**Date:** 2026-12-11
**Status:** Approved by user (keputusan 1–5; desain bagian 1–3)

## Goal
Halaman `/app/sparepart` dipecah menjadi tab navigasi yang benar-benar mengganti panel: Stok Gudang, Stock Opname, Beli Stok, Distribusi, Distribusi Unit, Approve Request. Request Stok mendapat halaman sendiri.

## Keputusan yang disetujui
1. **Tab mengganti panel** (bukan sekadar pintu aksi).
2. **Stock Opname memakai ulang `OpnameClient`** yang ada; route `/app/sparepart/opname` tetap ada.
3. **Tab mengikuti hak akses role**, tab yang tidak diizinkan disembunyikan.
4. **Tombol non-tab tetap di panel Stok Gudang**; Request Stok punya halaman sendiri.
5. **Halaman Request Stok di route baru `/app/sparepart/request`**, diakses dari tombol di panel Stok Gudang.

## Struktur & state tab
- `page.tsx` (server): `requireMenu("kategori_sparepart")`, baca `searchParams.tab`, ambil `listSessions("sparepart")`, lalu kirim `isMasterAdmin`, `canRequest`, `canPost` (dari `OPNAME_POSTER_ROLES`), `opnameSessions`, dan `initialTab`.
- `sparepart-client.tsx`: `type TabKey = "stok" | "opname" | "beli" | "distribusi" | "distribusi-unit" | "approve"`. Tab dibaca dari `?tab=`; nilai tidak valid atau tidak diizinkan role jatuh ke `"stok"`. Pindah tab memakai `router.replace("/app/sparepart?tab=<key>", { scroll: false })`.
- Tab bar ditempatkan tepat di bawah `PageHeader`, memakai `Tabs`/`TabsList`/`TabsTab` yang sudah dipakai aplikasi. Wrapper bisa scroll horizontal di mobile; tidak ada tombol terpotong.
- `actions` di `PageHeader` dikosongkan.
- Role: MASTER_ADMIN melihat 6 tab; ADMIN/FRONTLINER melihat `stok` + `opname` (Request Stok lewat route); TECHNICIAN hanya `stok`.

## Isi panel
- **Stok Gudang (`stok`):** toggle Pusat/Cabang (master), Refresh, Tambah Item (master), Kategori, Request Stok (ADMIN/FRONTLINER → `/app/sparepart/request`), 4 kartu ringkasan, tabel stok, paginasi.
- **Stock Opname (`opname`):** `OpnameClient` dari `src/app/app/inventori/opname/opname-client.tsx` dengan `lockedDomain="sparepart"`, `products={[]}`, `spareparts={opnameSessions}`, `canPost`. Route `/app/sparepart/opname` menjadi alias yang mengarah ke tab ini.
- **Beli Stok (`beli`)**, **Distribusi (`distribusi`)**, **Distribusi Unit (`distribusi-unit`)**, **Approve Request (`approve`):** master-only. Logika dialog yang ada dipindah ke panel masing-masing (`purchaseCentralStock`, batch `confirmBatch`, `distributeCentralStock`, `approveStockRequest`/`rejectStockRequest`).
- `central-stock-dialogs.tsx` dipecah menjadi komponen panel per mode supaya tidak ada kode dobel; dialog lama yang isinya dipindah dihapus.

## Halaman Request Stok
- Route `src/app/app/sparepart/request/page.tsx`: `requireMenu("kategori_sparepart")`, hanya `MASTER_ADMIN/ADMIN/FRONTLINER`; TECHNICIAN ditolak.
- Isi: form request (pilih item dari katalog pusat yang relevan untuk cabang, qty) + tabel riwayat request cabang aktif (status, qty, decided qty, alasan tolak). Memakai `requestStock` dan `listStockRequests`; daftar item untuk picker diambil dari stok cabang yang sudah tertaut ke katalog pusat (`listSpareparts`) supaya cabang tidak melihat angka stok pusat.

## Akses
- UI menyembunyikan tab yang tidak diizinkan, dan tiap aksi server tetap menolak role salah. Tab dari URL yang tidak diizinkan di-reset ke `stok`, bukan error.

## Error handling
- Panel yang gagal memuat menampilkan pesan inline + tombol coba lagi di dalam panel; halaman tetap hidup.
- Form panel memakai state `saving` dan toast error seperti sekarang; stok basi memicu reload daftar tanpa menutup panel.

## Testing
- UI test (string-assertion): enam tab master, dua tab cabang, tab dari `?tab=`, fallback ke `stok` untuk tab tidak valid/tidak diizinkan, posisi tab bar di bawah `PageHeader`, dan panel opname memakai `OpnameClient` + `lockedDomain="sparepart"`.
- Test route request: role gates + form/riwayat.
- Regresi: `central-ui.test.ts` diperbarui untuk struktur panel baru; suite penuh + typecheck + ESLint file yang disentuh harus lulus.

## Out of scope
- Perubahan backend stok/ledger, perubahan RPC, dependency baru.
- Menu sidebar baru untuk Request Stok.
