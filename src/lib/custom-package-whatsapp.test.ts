import { describe, expect, it } from "vitest";
import { buildCustomPackageWhatsAppUrl, CUSTOM_PACKAGE_MESSAGE } from "./custom-package-whatsapp";

describe("buildCustomPackageWhatsAppUrl", () => {
  it("fallback ke signup bila nomor belum diisi", () => {
    expect(buildCustomPackageWhatsAppUrl(undefined)).toBe("/signup");
    expect(buildCustomPackageWhatsAppUrl("  ")).toBe("/signup");
  });

  it("membuat link wa.me dengan pesan template ter-encode", () => {
    const url = new URL(buildCustomPackageWhatsAppUrl("+62 812-3456-7890"));
    expect(url.hostname).toBe("wa.me");
    expect(url.pathname).toBe("/6281234567890");
    expect(url.searchParams.get("text")).toBe(CUSTOM_PACKAGE_MESSAGE);
    expect(url.searchParams.get("text")).toContain("Jumlah cabang:");
  });
});
