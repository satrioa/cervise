-- Transfer antar cabang harus menjaga tautan ke katalog pusat. Versi lama
-- membuat baris tujuan tanpa central_item_id, sehingga stoknya tidak terlihat
-- di halaman Sparepart dan tidak bisa ditransfer lagi.
create or replace function public.transfer_sparepart_stock(
  p_sparepart_id uuid,
  p_target_branch_id uuid,
  p_qty integer,
  p_expected_stock integer default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_src public.cervise_spareparts%rowtype;
  v_target public.cervise_spareparts%rowtype;
begin
  if p_qty is null or p_qty <= 0 then
    raise exception 'jumlah transfer harus lebih dari nol';
  end if;

  select * into v_src from public.cervise_spareparts where id = p_sparepart_id;
  if not found then
    raise exception 'sparepart tidak ditemukan';
  end if;

  if p_target_branch_id = v_src.branch_id then
    raise exception 'cabang tujuan harus berbeda';
  end if;

  if not (
    public.is_platform_admin()
    or (
      public.has_tenant_branch_role(
        v_src.organization_id,
        v_src.branch_id,
        array['MASTER_ADMIN'::text, 'ADMIN'::text]
      )
      and public.has_tenant_branch_role(
        v_src.organization_id,
        p_target_branch_id,
        array['MASTER_ADMIN'::text, 'ADMIN'::text]
      )
    )
  ) then
    raise exception 'role tidak diizinkan mentransfer stok';
  end if;

  insert into public.cervise_spareparts (
    organization_id, branch_id, central_item_id, sku, name, category, stock_qty, cost, price, is_active
  ) values (
    v_src.organization_id, p_target_branch_id, v_src.central_item_id, v_src.sku, v_src.name,
    v_src.category, 0, v_src.cost, v_src.price, true
  )
  on conflict (branch_id, sku) do update
    set central_item_id = coalesce(excluded.central_item_id, cervise_spareparts.central_item_id),
        updated_at = now()
  returning * into v_target;

  perform public.apply_sparepart_stock_delta(p_sparepart_id, -p_qty, p_expected_stock, 'transfer_out', null);
  perform public.apply_sparepart_stock_delta(v_target.id, p_qty, null, 'transfer_in', null);

  return v_target.id;
end;
$$;

revoke all on function public.transfer_sparepart_stock(uuid, uuid, integer, integer) from public;
revoke all on function public.transfer_sparepart_stock(uuid, uuid, integer, integer) from anon;
grant execute on function public.transfer_sparepart_stock(uuid, uuid, integer, integer) to authenticated;
