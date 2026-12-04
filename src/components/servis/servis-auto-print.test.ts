import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("alur tambah servis", () => {
  const form = readFileSync(
    join(process.cwd(), "src", "components", "servis", "servis-form.tsx"),
    "utf8",
  );

  it("setelah simpan mengarah ke halaman sukses, bukan auto-print", () => {
    expect(form).toContain("/app/servis/baru/berhasil?id=");
    expect(form).not.toContain("printNota(");
    expect(form).not.toContain("printReceipt(");
  });

  it("tombol batal kembali ke beranda dengan konfirmasi discard", () => {
    expect(form).toContain("confirmLeave()");
    expect(form).toContain('window.location.assign("/app")');
  });
});
