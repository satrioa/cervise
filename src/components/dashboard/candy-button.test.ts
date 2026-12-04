import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CANDY_BUTTON_TONES } from "@/components/ui/candy-button";
import { CANDY_CARD_COLOR } from "./bento-card";

const read = (relative: string) => readFileSync(join(process.cwd(), relative), "utf8");

/**
 * Komentar dibuang sebelum diperiksa. Komentar candy-button memang menyebut
 * hex lama itu sebagai penjelasan apa yang diganti, jadi tanpa filter ini
 * test akan gagal karena dokumentasinya, bukan karena kodenya.
 */
const readCode = (relative: string) =>
  read(relative)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((line) => !(/(?<!:)\/\//.test(line) || line.trimStart().startsWith("//")))
    .join("\n");

const frontliner = read("src/components/dashboard/frontliner-dashboard.tsx");
const technician = read("src/components/dashboard/technician-dashboard.tsx");
/** Versi tanpa komentar, untuk assertion yang menyoroti nama kelas. */
const frontlinerCode = readCode("src/components/dashboard/frontliner-dashboard.tsx");
const technicianCode = readCode("src/components/dashboard/technician-dashboard.tsx");
const taskNoteCard = read("src/components/dashboard/task-note-card.tsx");
const bentoCard = readCode("src/components/dashboard/bento-card.tsx");
const globalsCss = read("src/app/globals.css");
const smoothButton = read("src/components/smoothui/smooth-button/index.tsx");
/** PearlButton pernah dicoba lalu dibuang; filenya tidak boleh kembali. */
const pearlButtonExists = existsSync(join(process.cwd(), "src/components/ui/pearl-button.tsx"));
const manifest = read("src/lib/nav/manifest.ts");
const candyButton = readCode("src/components/ui/candy-button.tsx");

/**
 * Dua widget candy yang berbeda, dan tugasnya dipisah:
 *
 * - CandyShortcut pernah dipakai untuk GRID PINTASAN. Sekarang grid itu sudah
 *   diganti BentoCard (delapan sel bento), jadi widget ini tidak lagi dirender
 *   di dashboard mana pun. Komponennya sengaja belum dihapus.
 * - CandyButton untuk TOMBOL BIASA satu aksi. Gradien, satu warna, tanpa
 *   chevron. Registry VengeanceUI menyebutnya "Candy Button" dan usage-nya
 *   sesederhana <CandyButton>Candy Button</CandyButton>.
 *
 * Yang dijaga test di bawah: CandyButton tidak boleh bocor ke grid bento, dan
 * "Servis baru" di grid bento tetap boleh memakai gaya candy.
 */
describe("CandyButton untuk aksi tunggal", () => {
  it(`tombol header "Tutup Toko" memakai coss, bukan candy`, () => {
    // Kartu bento memakai permukaan candy SmoothUI langsung. Tombol header
    // sekarang mengikuti bentuk coss (border, rounded-lg, shadow tipis).
    expect(frontliner).toMatch(/<CossButton[\s\S]*?Tutup Toko/);
    expect(frontliner).toMatch(/from "@\/components\/ui\/coss-button"/);
    expect(technician).not.toMatch(/CandyButton/);
    // Tidak ada tombol SmoothUI utuh di dalam kartu aksi - itu yang bikin
    // kartu jadi dua permukaan yang saling bersaing.
    expect(bentoCard).not.toMatch(/<SmoothButton/);
  });

  it("memakai usage sederhana seperti di registry", () => {
    // children langsung jadi isi tombol; tidak ada mode widget yang
    // mengharuskan props khusus.
    expect(candyButton).toMatch(/children = "Candy Button"/);
  });

  it("dipakai untuk aksi nyata di dashboard frontliner", () => {
    expect(frontliner).toMatch(/<CossButton[\s\S]*?Tutup Toko[\s\S]*?<\/CossButton>/);
  });

  it("nada cukup untuk empat kolom dan tidak ada yang kembar", () => {
    expect(CANDY_BUTTON_TONES.length).toBeGreaterThanOrEqual(4);
    expect(new Set(CANDY_BUTTON_TONES).size).toBe(CANDY_BUTTON_TONES.length);
  });
});

describe("warna CandyButton disesuaikan, bukan hex mentah dari registry", () => {
  it("tidak ada warna hex biru hardcoded milik registry", () => {
    // Kode aslinya memakai bg gradien biru dan shadow biru; sekarang warnanya
    // datang dari CANDY_BUTTON_TONES dan token primary.
    expect(candyButton).not.toMatch(/#54A1FD|#005FD6|#209BFF|#1187FF/);
    expect(candyButton).toMatch(/CANDY_BUTTON_TONES|var\(--color-primary\)/);
  });

  it("setiap nada punya latar DAN warna teks, supaya terbaca di light dan dark", () => {
    for (const tone of CANDY_BUTTON_TONES) {
      const entry = candyButton.split(`"${tone}"`)[1] ?? "";
      expect(entry).toMatch(/text-/);
    }
  });

  it("punya focus-visible supaya bisa dijangkau keyboard", () => {
    expect(candyButton).toMatch(/focus-visible:outline/);
  });
});

describe("catatan tugas dipakai bersama oleh kedua dashboard", () => {
  it("keduanya memakai TaskNoteCard yang sama, bukan dua salinan", () => {
    expect(technician).toMatch(/TaskNoteCard/);
    expect(frontliner).toMatch(/TaskNoteCard/);
    expect(technician).not.toMatch(/function TodoCard/);
    expect(frontliner).not.toMatch(/function TodoCard/);
  });
});

describe("grid bento delapan sel", () => {
  it("kedua dashboard memakai BentoCard untuk grid utama", () => {
    expect(technician).toMatch(/BentoCard/);
    expect(frontliner).toMatch(/BentoCard/);
    // CandyShortcut sudah tidak dirender di dashboard mana pun. Yang tersisa
    // hanya file komponennya sendiri.
    expect(technician).not.toMatch(/from "\.\/candy-shortcut"/);
    expect(frontliner).not.toMatch(/from "\.\/candy-shortcut"/);
  });

  it("teknisi: tujuh sel sesuai konsep Figma", () => {
    // To-Do dan Servis terbaru memakai `motion.div` langsung + frame coss.
    const cells =
      (technician.match(/<BentoCard/g) ?? []).length +
      (technician.match(/<motion\.div\s+\{\.\.\.cardProps\}/g) ?? []).length;
    // Kelas gridnya tinggal di satu tempat (`BENTO_GRID_CLASS`), jadi kedua
    // dashboard hanya mengimpor, bukan menyalin.
    expect(technician).toMatch(/BENTO_GRID_CLASS/);
    // Tidak semua sel ditulis eksplisit: StatTile dan friends ikut memakai
    // BentoCard, jadi hitungan di bawah hanya untuk sel yang langsung tertulis.
    expect(cells).toBeGreaterThanOrEqual(6);
    // Kartu aksi memakai permukaan candy, bukan kartu abu-abu yang memuat
    // tombol di dalam.
    expect(technician).toMatch(/candy="accent"/);
    expect(technician).not.toMatch(/BentoAction/);
    expect(frontliner).not.toMatch(/BentoAction/);
    // To-Do 2x2, Servis terbaru 2 baris, Target saya 2 kolom.
    expect(technician).toMatch(/sm:col-span-2 sm:row-span-2/);
    expect(technician).toMatch(/sm:row-span-2/);
  });

  it("frontliner: sembilan sel, tiga sel aksi berwarna", () => {
    // Tiga sel data memakai `motion.div` langsung + frame coss; sisanya BentoCard.
    const cells =
      (frontliner.match(/<BentoCard/g) ?? []).length +
      (frontliner.match(/<motion\.div\s+\{\.\.\.cardProps\}/g) ?? []).length;
    expect(frontliner).toMatch(/BENTO_GRID_CLASS/);
    expect(cells).toBeGreaterThanOrEqual(9);
    // Tiga sel aksi: Servis baru, Catat Kas, Penjualan.
    expect(frontliner).not.toMatch(/action="sand"|action="yellow"|action="green"/);
    // Ringkasan Servis satu kolom, tepat di sebelah kanan Penjualan.
    expect(frontliner).toMatch(/RingkasanServis/);
    // Ringkasan Hari ini membentang tiga baris.
    expect(frontliner).toMatch(/sm:row-span-3/);
    // Sel ke-9: Pengambilan Device (candy biru). Karena sel ini ada,
    // Servis terbaru cukup satu baris supaya grid 4x3 tetap penuh.
    expect(frontliner).toMatch(/PengambilanDeviceCard/);
    expect(frontliner).toMatch(/candy="blue"/);
    expect(frontliner).toMatch(/title="Pengambilan Device"/);
  });

  it("Ringkasan Hari ini dibangun dari ShiftReport, bukan query terpisah", () => {
    // Semua baris di kartu ini sudah ada di `getShiftPreview`, jadi tidak
    // ada fetch tambahan untuk kartu kas.
    expect(frontliner).toMatch(/getShiftPreview/);
    expect(frontliner).toMatch(/RingkasanHariIni/);
    for (const label of [
      "Saldo Awal",
      "Omzet servis",
      "Omzet Penjualan",
      "Transaksi Manual",
      "Harus ada di laci",
    ]) {
      expect(frontliner).toContain(label);
    }
    expect(frontliner).toMatch(/totals\.services/);
    expect(frontliner).toMatch(/totals\.sales/);
    expect(frontliner).toMatch(/totals\.manualNet/);
    expect(frontliner).toMatch(/expectedCash/);
  });

  it("pembayaran hanya sebagai gerbang pengambilan, bukan tombol bayar di dashboard", () => {
    // Dashboard tidak punya tombol bayar mandiri. ServisPaymentDialog dipakai
    // untuk servis yang mau diambil tapi belum lunas: bayar dulu, baru form
    // tanda tangan (lihat startPickup).
    expect(frontliner).toMatch(/<ServisPaymentDialog/);
    expect(frontliner).toMatch(/startPickup\(/);
    expect(frontliner).toMatch(/`\/app\/servis\/\$\{item\.id\}`/);
    expect(technician).toMatch(/`\/app\/servis\/\$\{item\.id\}`/);
  });

  it("warna candy diambil dari sumbu color SmoothUI, bukan hex manual", () => {
    // 4 warna dengan makna: accent, amber, green, blue. `destructive` dan
    // `neutral` sengaja tidak ada - tidak ada kartu yang maknanya "bahaya".
    expect([...CANDY_CARD_COLOR]).toEqual(["accent", "amber", "green", "blue"]);
    expect(new Set(CANDY_CARD_COLOR).size).toBe(CANDY_CARD_COLOR.length);
    for (const source of [technicianCode, frontlinerCode]) {
      // Hex warna tidak boleh ditulis di dashboard; semuanya lewat prop
      // `candy` yang warnanya milik SmoothUI. Kode tanpa komentar: komentar
      // boleh menyebut hex lama sebagai penjelasan, asalkan kelasnya tidak
      // memakainya.
      expect(source).not.toMatch(/#[0-9A-Fa-f]{6}/);
      expect(source).not.toMatch(/action="/);
    }
  });

  it("To-Do hanya dipangkas kalau pemanggil meminta", () => {
    // Batas baris bukan bawaan kartu: sel 1x1 frontliner dulu dipaksa satu
    // baris, jadi delapan dari sembilan tugas cuma terlihat di popover.
    expect(taskNoteCard).not.toMatch(/compactLimit = \d/);
    expect(technician).toMatch(/<TaskNoteCard[^>]*compactLimit=\{5\}/);
    expect(frontliner).not.toMatch(/<TaskNoteCard[^>]*compactLimit=/);
    expect(taskNoteCard).toMatch(/Lihat semua/);
    expect(taskNoteCard).toMatch(/Popover/);
  });

  it("Target saya jadi progress bar datar, bukan gauge busur", () => {
    // Konsep Figma memakai bar horizontal dengan persentase di kanan atas.
    // Gauge busur 270 derajat yang pernah dibuat sudah dihapus.
    expect(technician).toMatch(/role="progressbar"/);
    expect(technician).toMatch(/Servis selesai/);
    expect(technician).not.toMatch(/TargetGauge/);
    expect(frontliner).not.toMatch(/TargetGauge/);
  });

  it("KPI frontliner: masuk, selesai, diambil - tanpa Batal", () => {
    expect(frontliner).toMatch(/"Masuk"/);
    expect(frontliner).toMatch(/"Selesai"/);
    expect(frontliner).toMatch(/"Diambil"/);
    // Sisa antrean lintas hari, bukan angka harian seperti tiga di atasnya.
    expect(frontliner).toMatch(/Antrian/);
    expect(frontliner).toMatch(/kpi\?\.proses/);
    // "Batal" bukan angka KPI; kata itu hanya ada di tombol dialog pengambilan.
    expect(frontliner).not.toMatch(/"Batal"/);
  });

  it("satu warna netral untuk semua kartu data", () => {
    // Konsep Figma: semua kartu data punya latar abu-abu yang sama. Warna
    // hanya untuk kartu aksi, lewat `candy` yang warnanya milik SmoothUI -
    // jadi BentoCard tidak punya daftar warna sendiri.
    expect(bentoCard).not.toMatch(/BENTO_TONES/);
    expect(bentoCard).not.toMatch(/TONE_BG/);
    expect(bentoCard).not.toMatch(/ACTION_COLOR|ACTION_IDLE|ACTION_RING/);
    expect(bentoCard).toMatch(/candy\?: CandyCardColor/);
    expect(bentoCard).toMatch(
      /candy \? CANDY_CARD : surface === "white" \? WHITE : surface === "plain" \? PLAIN : NEUTRAL/,
    );
  });

  it("kartu netral putih di kanvas abu, hover tanpa lift", () => {
    // Kartu putih (#fff) di atas kanvas #EFEFEF. Hover turun satu tingkat,
    // tanpa shadow yang menumpuk.
    expect(bentoCard).toMatch(/bg-white/);
    expect(bentoCard).toMatch(/hover:bg-\[#FAFAFA\]/);
    expect(bentoCard).not.toMatch(/hover:shadow/);
    expect(bentoCard).not.toMatch(/0_10px_28px|10px_28px/);
  });

  it("kartu aksinya permukaannya sendiri, bukan tombol di dalam kartu", () => {
    // Permukaan candy diambil dari varian `candy` SmoothUI, bukan disalin.
    // Kalau BentoAction masih ada, kartu jadi dua permukaan yang saling
    // bersaing - itu yang diminta untuk dibuang.
    expect(bentoCard).toMatch(/CANDY_CARD/);
    expect(bentoCard).toMatch(/candyCardColorClass/);
    expect(bentoCard).not.toMatch(/BentoAction/);
    expect(bentoCard).not.toMatch(/smoothButtonVariants/);
    for (const source of [technician, frontliner]) {
      expect(source).not.toMatch(/BentoAction/);
    }
    // Jejak percobaan sebelumnya harus hilang total.
    expect(pearlButtonExists).toBe(false);
    expect(globalsCss).not.toMatch(/pearl-button/);
  });

  it("kelas candy punya satu sumber kebenaran di smooth-button", () => {
    // Varian `candy` dan sumbu warnanya diekstrak ke konstanta, lalu dipakai
    // baik tombol maupun kartu. Kalau kartu menyalin kelasnya sendiri, dua
    // tempat bisa berbeda begitu SmoothUI diperbarui.
    expect(smoothButton).toMatch(/const CANDY_CLASSES/);
    expect(smoothButton).toMatch(/candy: CANDY_CLASSES/);
    expect(smoothButton).toMatch(/const CANDY_COLOR_CLASSES/);
    expect(smoothButton).toMatch(/export const CANDY_CARD = CANDY_CLASSES/);
  });

  it("warna candy berbeda per kartu aksi", () => {
    // Semantik: accent = Servis baru (pekerjaan utama, warna brand),
    // blue = Sparepart, amber = Catat Kas, green = Penjualan.
    // Kedua kartu aksi teknisi harus berbeda, kalau tidak pink mendominasi.
    expect(frontliner).toMatch(/candy="accent"\s+href="\/app\/servis\/baru"/);
    expect(frontliner).toMatch(/candy="amber"\s+onClick/);
    expect(frontliner).toMatch(/candy="green"\s+href="\/app\/penjualan"/);
    expect(technician).toMatch(/candy="accent"\s+href="\/app\/servis\/baru"/);
    expect(technician).toMatch(/candy="blue"\s+href="\/app\/inventori"/);
  });

  it("tidak ada dua kartu aksi bersebelahan dengan warna sama", () => {
    // Warna candy hanya ada di kartu aksi. Kalau satu warna dipakai dua kali
    // di satu dashboard, perbedaannya hilang dan kartu terlihat kembar.
    for (const [name, source] of [
      ["teknisi", technician],
      ["frontliner", frontliner],
    ] as const) {
      // `\s+` bukan spasi tunggal: kartu "Servis baru" menaruh `onClick` di
      // baris berikutnya, jadi atributnya tidak lagi sebaris.
      const used = [...source.matchAll(/<BentoCard\s+candy="(\w+)"/g)].map((m) => m[1]);
      expect(used.length, name).toBeGreaterThanOrEqual(2);
      expect(new Set(used).size, name).toBe(used.length);
    }
  });

  it("bento mengisi viewport, baris data 12rem", () => {
    // Baris 1-2 = 12rem supaya isi Ringkasan Servis (gauge ~86px) tidak
    // terpotong; pada 10.5rem sisanya hanya ~76px. Kartu aksi di baris yang
    // sama ikut melar mengisi baris - tidak ada celah kosong.
    // Baris 3 menyerap sisa tinggi, jadi hanya kartu data yang memanjang.
    expect(bentoCard).toMatch(
      /sm:grid-rows-\[12rem_12rem_minmax\(10\.5rem,1fr\)\]/,
    );
    expect(bentoCard).not.toMatch(/sm:auto-rows/);
    expect(bentoCard).not.toMatch(/max-h-\[calc\(100dvh/);
    // Mobile dua kolom, desktop empat kolom.
    expect(bentoCard).toMatch(/grid-cols-2/);
    expect(bentoCard).toMatch(/sm:grid-cols-4/);
    for (const source of [technicianCode, frontlinerCode]) {
      expect(source).toMatch(/BENTO_GRID_CLASS/);
      // Rantai tinggi disambung dari `main` shell, bukan `h-dvh` sendiri:
      // grid berhenti di atas bottom-nav karena main sudah punya `pb-24`.
      expect(source).toMatch(/flex h-full min-h-0 flex-col/);
      expect(source).not.toMatch(/h-dvh overflow-hidden/);
    }
  });

  it("kartu netral mengisi sel, kartu hug ikut isinya", () => {
    // `h-full` + `min-h-0` mengisi sel grid; `hug` membalik itu untuk
    // kartu yang isinya pendek, supaya tidak terlihat setengah kosong.
    expect(bentoCard).toMatch(/hug \? "h-fit" : "h-full"/);
    expect(bentoCard).toMatch(/hug && "self-start"/);
    // "Servis Selesai Belum dibayar" mengisi selnya sendiri (tanpa `hug`),
    // jadi tingginya mengikuti tinggi bento dan daftarnya menggulir di dalam.
    expect(frontliner).not.toMatch(/span=\{2\} hug/);
    expect(frontliner).toMatch(/<ServisSelesaiBelumDibayar queue=\{queue\} \/>/);
    expect(frontliner).toMatch(/sm:col-span-2 max-sm:col-span-2 max-sm:order-7/);
  });

  it("Servis Selesai Belum dibayar menggantikan Transaksi Terbaru", () => {
    expect(frontliner).toMatch(/Servis Selesai Belum dibayar/);
    expect(frontliner).not.toMatch(/Transaksi Terbaru/);
    // Antrean dari getFrontlinerQueue sudah membuang servis yang punya nota,
    // jadi filter yang tersisa cukup status selesai.
    expect(frontliner).toMatch(/item\.status === "Selesai"/);
    expect(frontliner).toMatch(/formatCurrencyPlain\(item\.price\)/);
  });

  it("kartu data dirender server, bukan skeleton saat load pertama", () => {
    // Angka dashboard datang sebagai prop dari Server Component, jadi tidak
    // ada fase "loading" pertama yang perlu digambar.
    expect(frontliner).not.toMatch(/Skeleton/);
    expect(frontliner).not.toMatch(/const \[loading, setLoading\] = useState\(true\)/);
    expect(frontliner).toMatch(/initialData: FrontlinerHomeData/);
  });

  it("To-Do hanya teks: tidak ada input tanggal", () => {
    expect(taskNoteCard).not.toMatch(/type="date"/);
    expect(taskNoteCard).toMatch(/dueAt: null/);
  });

  it("sel yang isinya panjang menggulir di dalam, kartunya tidak", () => {
    for (const source of [technician, frontliner]) {
      expect(source).toMatch(/overflow-y-auto/);
    }
  });

  it("interaksi agenda: baris penuh bisa diketuk, coret menempel pada teks", () => {
    // Diported dari komponen MinimalAgendaWidget: tombolnya membungkus seluruh
    // baris (bukan hanya checkbox di kiri), dan garis coret lebarnya mengikuti
    // lebar teks - bukan lebar baris.
    expect(taskNoteCard).toMatch(/function AgendaTitle/);
    expect(taskNoteCard).toMatch(/transition-\[width\]/);
    expect(taskNoteCard).toMatch(/w-full.*group-data-done|done \? "w-full" : "w-0"/);
    // Baris bisa diketuk untuk toggle, dengan aria-pressed seperti aslinya.
    expect(taskNoteCard).toMatch(/aria-pressed=/);
  });

  it("To-Do memuat data asli, bukan agenda mock", () => {
    // Komponen MinimalAgendaWidget aslinya memuat tiga item hardcoded
    // di useState. Kalau itu masuk apa adanya, daftar tugas asli hilang.
    expect(taskNoteCard).toMatch(/getMyTodos/);
    expect(taskNoteCard).toMatch(/toggleTodo/);
    expect(taskNoteCard).toMatch(/deleteTodo/);
    expect(taskNoteCard).toMatch(/updateTodo/);
    expect(taskNoteCard).not.toMatch(/Design review|Client sync|Ship components/);
  });

  it("kartu Servis Masuk 460px sudah dibuang dari frontliner", () => {
    expect(frontliner).not.toMatch(/h-\[460px\]/);
    expect(frontliner).not.toMatch(/queue\.slice\(0, 12\)/);
  });

  it("tidak ada lagi highlight candy di bento 'Servis baru'", () => {
    // Semua sel bento sekarang rata: tidak ada gradasi, tidak ada glow.
    // Gaya candy hanya boleh lewat CandyButton (mis. tombol Scan). Header
    // Tutup Toko memakai coss.
    expect(bentoCard).not.toMatch(/CANDY_BENTO_CLASS/);
    expect(bentoCard).not.toMatch(/radial-gradient/);
    expect(bentoCard).not.toMatch(/candy\?: boolean/);
    for (const source of [technician, frontliner]) {
      expect(source).not.toMatch(/candy=\{/);
      expect(source).not.toMatch(/candy: true/);
    }
  });

  it("CandyButton tetap ada untuk aksi tunggal non-header", () => {
    expect(frontliner).toMatch(/<CandyButton[\s\S]*?Scan[\s\S]*?<\/CandyButton>/);
    expect(CANDY_BUTTON_TONES.length).toBeGreaterThanOrEqual(4);
  });

  it("frontliner: serah terima mengubah tombol header jadi Lanjutkan Shift", () => {
    expect(frontliner).toMatch(/pendingHandover/);
    expect(frontliner).toMatch(/Lanjutkan Shift/);
  });

  it("label menu beranda sudah 'Home', key-nya tetap", () => {
    expect(manifest).toMatch(/key: "dashboard",[\s\S]*?label: "Home"/);
  });
});
