import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

const sql = read("supabase/migrations/20261127120000_app_notifications.sql");
const boundary = read("supabase/migrations/20261211000000_app_notifications_boundary.sql");

describe("migrasi notifikasi in-app", () => {
  it("membuat dua tabel dengan RLS", () => {
    expect(sql).toContain("create table if not exists public.cervise_app_notifications");
    expect(sql).toContain("create table if not exists public.cervise_app_notification_reads");
    expect(sql).toContain("alter table public.cervise_app_notifications enable row level security");
    expect(sql).toContain("alter table public.cervise_app_notification_reads enable row level security");
  });

  it("mengikat reads ke auth.uid() dan tidak memasang trigger servis", () => {
    expect(sql).toContain("user_id = auth.uid()");
    expect(sql).not.toMatch(/create trigger[\s\S]*on public\.cervise_services/i);
  });

  it("select dibatasi audience role dan keanggotaan cabang", () => {
    expect(boundary).toContain("public.has_tenant_role(organization_id, audience_roles)");
    expect(boundary).toContain("public.is_tenant_branch_member(organization_id, branch_id)");
    // Notifikasi global organisasi tetap boleh dibaca.
    expect(boundary).toMatch(/branch_id is null\s+or public\.is_tenant_branch_member/);
  });

  it("read receipt hanya untuk notifikasi yang terlihat", () => {
    expect(boundary).toContain("user_id = auth.uid()");
    expect(boundary).toMatch(/exists \(\s*select 1\s*from public\.cervise_app_notifications/);
  });
});
