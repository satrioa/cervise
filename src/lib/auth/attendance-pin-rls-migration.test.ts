import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "supabase/migrations/20261202120000_attendance_pin_rls.sql"),
  "utf8",
).replace(/\s+/g, " ").toLowerCase();

describe("attendance_pin_attempts RLS", () => {
  it("mengaktifkan RLS tanpa memaksa owner", () => {
    expect(sql).toContain("alter table public.attendance_pin_attempts enable row level security");
    expect(sql).not.toContain("force row level security");
  });

  it("menolak akses klien tetapi mempertahankan akses service_role", () => {
    expect(sql).toContain("revoke all on public.attendance_pin_attempts from anon, authenticated");
    expect(sql).toContain("grant select, insert, update, delete on public.attendance_pin_attempts to service_role");
    expect(sql).toContain("for all to anon, authenticated");
    expect(sql).toContain("using (false) with check (false)");
  });
});
