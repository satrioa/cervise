import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("overlay tidak menelan klik", () => {
  it("panel transisi bersifat dekoratif (pointer-events-none)", () => {
    const source = read("src/components/ui/CascadePageTransition.tsx");
    expect(source).not.toContain("pointer-events-auto");
    expect(source).toContain("pointer-events-none relative flex flex-1");
  });

  it("backdrop sheet melepaskan klik saat animasi tutup", () => {
    const source = read("src/components/ui/sheet.tsx");
    expect(source).toContain("data-ending-style:pointer-events-none");
  });

  it("page transition dimatikan seluruhnya", () => {
    const source = read("src/components/layout/page-transition.tsx");
    expect(source).toContain("return null");
    expect(source).not.toContain("dispatchEvent");
    expect(source).not.toContain("useTheme");
  });

  it("tidak me-remount overlay saat trigger berubah", () => {
    const source = read("src/components/ui/CascadePageTransition.tsx");
    expect(source).not.toContain("key={trigger}");
    expect(source).toContain("variants={panelVariants}");
    expect(source).toContain("custom={i}");
    expect(source).toContain('transitionState === "enter"');
  });
});
