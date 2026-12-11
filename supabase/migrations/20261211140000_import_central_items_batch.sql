-- Impor katalog dalam satu transaksi: semua item dibuat (dan stok awalnya
-- didistribusikan ke cabang aktif) atau tidak sama sekali. Sebelumnya action
-- memanggil create_central_item per baris, jadi kegagalan di tengah impor
-- meninggalkan sebagian item.
create or replace function public.import_central_items(
  p_organization_id uuid,
  p_branch_id uuid,
  p_items jsonb
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_id uuid;
  v_qty integer;
  v_count integer := 0;
begin
  if not (
    public.is_platform_admin()
    or public.has_tenant_role(p_organization_id, array['MASTER_ADMIN'::text])
  ) then
    raise exception 'hanya master admin yang boleh impor produk';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'file tidak berisi baris produk';
  end if;
  if not exists (
    select 1 from public.branches
    where id = p_branch_id and organization_id = p_organization_id
  ) then
    raise exception 'cabang aktif tidak valid';
  end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_id := public.create_central_item(
      p_organization_id,
      'PRODUCT',
      v_item ->> 'sku',
      v_item ->> 'name',
      coalesce(v_item ->> 'category', 'Lainnya'),
      coalesce((v_item ->> 'cost')::integer, 0),
      coalesce((v_item ->> 'price')::integer, 0),
      coalesce((v_item ->> 'stock_qty')::integer, 0),
      coalesce((v_item ->> 'is_serialized')::boolean, false),
      v_item ->> 'imei',
      v_item ->> 'parent_key',
      v_item ->> 'barcode',
      coalesce(v_item ->> 'variant_type', 'BARU'),
      v_item ->> 'storage',
      v_item ->> 'warna',
      (v_item ->> 'bh_percent')::integer,
      v_item ->> 'kondisi_notes',
      (v_item ->> 'garansi_days')::integer
    );

    v_qty := coalesce((v_item ->> 'stock_qty')::integer, 0);
    if v_qty > 0 then
      perform public.distribute_central_stock(
        v_id, p_branch_id, v_qty, v_qty,
        case when coalesce((v_item ->> 'is_serialized')::boolean, false)
          then v_item ->> 'imei' else null end
      );
    end if;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.import_central_items(uuid, uuid, jsonb) from public;
revoke all on function public.import_central_items(uuid, uuid, jsonb) from anon;
grant execute on function public.import_central_items(uuid, uuid, jsonb) to authenticated;
