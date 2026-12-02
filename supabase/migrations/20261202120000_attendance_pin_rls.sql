-- Tabel rate-limit PIN absen hanya dipakai RPC security definer (owner postgres)
-- dan service_role. RLS tidak dinyalakan di migrasi awal -- perbaikan defense in
-- depth. Jangan FORCE: owner postgres dipakai RPC dan perlu bypass RLS.
alter table public.attendance_pin_attempts enable row level security;

-- Tidak ada akses langsung untuk klien; baris hanya bisa diubah lewat RPC.
revoke all on public.attendance_pin_attempts from anon, authenticated;
grant select, insert, update, delete on public.attendance_pin_attempts to service_role;

drop policy if exists attendance_pin_attempts_no_client_access on public.attendance_pin_attempts;
create policy attendance_pin_attempts_no_client_access on public.attendance_pin_attempts
  for all to anon, authenticated
  using (false) with check (false);
