import { describe, expect, it } from "vitest";
import { buildServisBaruWaMessage, buildServisBaruWaUrl } from "./servis-wa";

const input = {
  serviceNumber: "SV-001",
  device: "iPhone 13",
  complaint: "Layar retak",
  customerName: "Budi",
  trackingUrl: "https://kaggo.app/acme/lacak/abc123",
};

describe("buildServisBaruWaMessage", () => {
  it("menyertakan field notifikasi servis baru dan tracking", () => {
    const msg = buildServisBaruWaMessage(input);
    expect(msg).toContain("SV-001");
    expect(msg).toContain("iPhone 13");
    expect(msg).toContain("Layar retak");
    expect(msg).toContain("Budi");
    expect(msg).toContain("https://kaggo.app/acme/lacak/abc123");
  });

  it("menghilangkan baris tracking jika tidak ada", () => {
    const msg = buildServisBaruWaMessage({ ...input, trackingUrl: null });
    expect(msg).not.toContain("Lacak progres");
  });
});

describe("buildServisBaruWaUrl", () => {
  it("membuat wa.me dengan nomor dinormalisasi dan pesan ter-encode", () => {
    const url = buildServisBaruWaUrl("08123456789", input);
    expect(url).toBeTruthy();
    const parsed = new URL(url!);
    expect(parsed.hostname).toBe("wa.me");
    expect(parsed.pathname).toBe("/628123456789");
    expect(parsed.searchParams.get("text")).toContain("SV-001");
  });

  it("mengembalikan null jika nomor kosong", () => {
    expect(buildServisBaruWaUrl("", input)).toBeNull();
    expect(buildServisBaruWaUrl(null, input)).toBeNull();
  });
});
