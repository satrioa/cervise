import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(process.cwd(), "src/app/app/actions/notifications.ts"),
  "utf8",
);

describe("server action notifikasi", () => {
  it("mengambil role dari sesi, bukan dari argumen client", () => {
    expect(source).toContain("getActiveTenant()");
    expect(source).toMatch(/getNotifications\(\)\s*:/);
    expect(source).not.toMatch(/getNotifications\([^)]*role/);
    expect(source).toContain('.contains("audience_roles", [actor.role])');
  });

  it("memfilter cabang dari scope akun, bukan bypass admin", () => {
    expect(source).toContain("resolveReadBranchFilter(actor)");
    expect(source).not.toContain('actor.role === "MASTER_ADMIN"');
    // Notifikasi global organisasi tetap tampil di cabang mana pun.
    expect(source).toContain("branch_id.is.null");
    expect(source).toContain('.is("branch_id", null)');
  });

  it("hanya menandai notifikasi yang terlihat oleh akun", () => {
    expect(source).toContain("Notifikasi tidak ditemukan");
    expect(source).toContain('.eq("organization_id", actor.orgId)');
  });

  it("menulis read receipt memakai auth.uid()", () => {
    expect(source).toContain("supabase.auth.getUser()");
    expect(source).toContain("user_id: user.id");
  });
});
