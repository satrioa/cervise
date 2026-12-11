import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(join(process.cwd(), "src/app/layout.tsx"), "utf8");

describe("script no-flash tema", () => {
  it("memakai next/script beforeInteractive, bukan tag script React", () => {
    expect(source).toContain('import Script from "next/script"');
    expect(source).toMatch(/<Script\s+id="cervise-theme-no-flash"\s+strategy="beforeInteractive">/);
    expect(source).not.toMatch(/<script\s+dangerouslySetInnerHTML/);
  });

  it("memasang dunia tampilan sebelum paint agar tidak berkedip saat reload", () => {
    expect(source).toMatch(/<Script\s+id="cervise-world-no-flash"\s+strategy="beforeInteractive">/);
    expect(source).toContain('localStorage.getItem("cervise-style-world")');
    expect(source).toContain('setAttribute("data-ui-world",w)');
  });
});
