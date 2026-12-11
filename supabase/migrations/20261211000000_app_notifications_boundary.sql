-- Boundary notifikasi in-app: audience role akun + keanggotaan cabang.
--
-- Sebelumnya select hanya mengecek keanggotaan tenant, jadi anggota cabang A
-- bisa membaca notifikasi cabang B dan role lain lewat API langsung. Notifikasi
-- global organisasi (`branch_id` null) tetap terlihat oleh semua anggota
-- tenant yang audience-nya cocok.

drop policy if exists app_notifications_select on public.cervise_app_notifications;
create policy app_notifications_select on public.cervise_app_notifications
  for select to authenticated
  using (
    public.has_tenant_role(organization_id, audience_roles)
    and (
      branch_id is null
      or public.is_tenant_branch_member(organization_id, branch_id)
    )
  );

-- Read receipt hanya boleh dibuat untuk notifikasi yang memang terlihat oleh
-- akun tersebut; tanpa ini user bisa menandai notifikasi cabang/role lain.
drop policy if exists app_notification_reads_insert on public.cervise_app_notification_reads;
create policy app_notification_reads_insert on public.cervise_app_notification_reads
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1
      from public.cervise_app_notifications notification
      where notification.id = notification_id
        and public.has_tenant_role(notification.organization_id, notification.audience_roles)
        and (
          notification.branch_id is null
          or public.is_tenant_branch_member(notification.organization_id, notification.branch_id)
        )
    )
  );
