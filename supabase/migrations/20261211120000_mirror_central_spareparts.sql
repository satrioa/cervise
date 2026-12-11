-- Katalog sparepart terpusat: setiap cabang punya baris stok untuk SEMUA
-- sparepart gudang pusat, dengan jumlah stok masing-masing (mulai 0 sampai
-- didistribusikan). Sebelumnya baris cabang hanya dibuat saat distribusi,
-- sehingga cabang tidak melihat item pusat yang belum pernah ia terima.

-- 1. Backfill: hubungkan/isi baris cabang untuk seluruh item pusat.
--    Stok yang sudah ada tidak disentuh (hanya kolom tautan yang di-update).
insert into public.cervise_spareparts (
  organization_id, branch_id, central_item_id, sku, name, category,
  stock_qty, cost, price, is_active
)
select
  c.organization_id, b.id, c.id, c.sku, c.name, c.category,
  0, c.cost, c.price, c.is_active
from public.cervise_central_items c
join public.branches b on b.organization_id = c.organization_id
where c.kind = 'SPAREPART'
on conflict (branch_id, sku) do update
  set central_item_id = excluded.central_item_id,
      updated_at = now();

-- 2. Item pusat baru langsung muncul di semua cabang organisasi.
create or replace function public.seed_central_item_to_branches()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind <> 'SPAREPART' then
    return new;
  end if;
  insert into public.cervise_spareparts (
    organization_id, branch_id, central_item_id, sku, name, category,
    stock_qty, cost, price, is_active
  )
  select
    new.organization_id, b.id, new.id, new.sku, new.name, new.category,
    0, new.cost, new.price, new.is_active
  from public.branches b
  where b.organization_id = new.organization_id
  on conflict (branch_id, sku) do update
    set central_item_id = excluded.central_item_id,
        is_active = excluded.is_active,
        updated_at = now();
  return new;
end;
$$;
revoke all on function public.seed_central_item_to_branches() from public, anon, authenticated;

drop trigger if exists seed_central_item_to_branches on public.cervise_central_items;
create trigger seed_central_item_to_branches
  after insert on public.cervise_central_items
  for each row execute function public.seed_central_item_to_branches();

-- 3. Cabang baru langsung mendapat seluruh katalog sparepart pusat.
create or replace function public.seed_central_items_to_branch()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.cervise_spareparts (
    organization_id, branch_id, central_item_id, sku, name, category,
    stock_qty, cost, price, is_active
  )
  select
    new.organization_id, new.id, c.id, c.sku, c.name, c.category,
    0, c.cost, c.price, c.is_active
  from public.cervise_central_items c
  where c.organization_id = new.organization_id
    and c.kind = 'SPAREPART'
  on conflict (branch_id, sku) do update
    set central_item_id = excluded.central_item_id,
        is_active = excluded.is_active,
        updated_at = now();
  return new;
end;
$$;
revoke all on function public.seed_central_items_to_branch() from public, anon, authenticated;

drop trigger if exists seed_central_items_to_branch on public.branches;
create trigger seed_central_items_to_branch
  after insert on public.branches
  for each row execute function public.seed_central_items_to_branch();
