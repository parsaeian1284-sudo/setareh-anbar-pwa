-- ============================================================
-- baseline: ساختار انبار + RLS
-- بازسازی‌شده از دیتابیس زنده‌ی پروژه‌ی tile-warehouses
-- (ref: bhyuhfmtiuigbmmzsvqb) در تاریخ 2026-12-05.
--
-- این فایل وضعیت فعلی production را مستند می‌کند تا مرز امنیتی
-- برنامه در مخزن قابل بازبینی و بازتولید باشد.
-- برای پروژه‌ی موجود اجرا لازم نیست (already applied).
-- ============================================================

create table if not exists public.warehouses (
  id text primary key,
  display_name text not null,
  created_at timestamptz not null default now(),
  constraint warehouses_id_check check (id = any (array['amin'::text, 'setareh'::text]))
);

create table if not exists public.warehouse_memberships (
  warehouse_id text not null references public.warehouses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null,
  created_at timestamptz not null default now(),
  primary key (warehouse_id, user_id),
  constraint warehouse_memberships_role_check check (role = any (array['manager'::text, 'viewer'::text]))
);

create table if not exists public.warehouse_inventory (
  warehouse_id text not null references public.warehouses(id) on delete cascade,
  item_id text not null,
  code text not null default '',
  name text not null default '',
  size text not null default '',
  grade text not null default '',
  stock_m2 numeric not null default 0,
  brand text not null default '',
  updated_at timestamptz not null default now(),
  m2_per_carton numeric,
  cartons_per_pallet integer,
  weight_per_carton numeric,
  location text,
  description text,
  primary key (warehouse_id, item_id)
);

create table if not exists public.warehouse_private_state (
  warehouse_id text not null references public.warehouses(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id),
  primary key (warehouse_id)
);

-- ---------- فعال‌سازی RLS ----------
alter table public.warehouses enable row level security;
alter table public.warehouse_memberships enable row level security;
alter table public.warehouse_inventory enable row level security;
alter table public.warehouse_private_state enable row level security;

-- ---------- دسترسی‌های پایه (بدون TRUNCATE — به migration سخت‌سازی مراجعه کنید) ----------
grant select on public.warehouses to authenticated;
grant select on public.warehouse_memberships to authenticated;
grant select, insert, update, delete on public.warehouse_inventory to authenticated;
grant select, insert, update on public.warehouse_private_state to authenticated;

-- ---------- سیاست‌ها ----------
-- انبار: هر عضو فقط انبارهای خودش را می‌بیند
drop policy if exists "members can read their warehouses" on public.warehouses;
create policy "members can read their warehouses" on public.warehouses
  for select to authenticated
  using (exists (
    select 1 from public.warehouse_memberships m
    where m.warehouse_id = warehouses.id
      and m.user_id = (select auth.uid())
  ));

-- عضویت: هر کاربر فقط سطر خودش (بدون امکان ارتقای نقش از سمت کلاینت)
drop policy if exists "members can read own memberships" on public.warehouse_memberships;
create policy "members can read own memberships" on public.warehouse_memberships
  for select to authenticated
  using (user_id = (select auth.uid()));

-- موجودی: اعضا می‌خوانند، فقط مدیر می‌نویسد
drop policy if exists "members read inventory" on public.warehouse_inventory;
create policy "members read inventory" on public.warehouse_inventory
  for select to authenticated
  using (exists (
    select 1 from public.warehouse_memberships m
    where m.warehouse_id = warehouse_inventory.warehouse_id
      and m.user_id = (select auth.uid())
  ));

drop policy if exists "managers insert inventory" on public.warehouse_inventory;
create policy "managers insert inventory" on public.warehouse_inventory
  for insert to authenticated
  with check (exists (
    select 1 from public.warehouse_memberships m
    where m.warehouse_id = warehouse_inventory.warehouse_id
      and m.user_id = (select auth.uid())
      and m.role = 'manager'
  ));

drop policy if exists "managers update inventory" on public.warehouse_inventory;
create policy "managers update inventory" on public.warehouse_inventory
  for update to authenticated
  using (exists (
    select 1 from public.warehouse_memberships m
    where m.warehouse_id = warehouse_inventory.warehouse_id
      and m.user_id = (select auth.uid())
      and m.role = 'manager'
  ))
  with check (exists (
    select 1 from public.warehouse_memberships m
    where m.warehouse_id = warehouse_inventory.warehouse_id
      and m.user_id = (select auth.uid())
      and m.role = 'manager'
  ));

drop policy if exists "managers delete inventory" on public.warehouse_inventory;
create policy "managers delete inventory" on public.warehouse_inventory
  for delete to authenticated
  using (exists (
    select 1 from public.warehouse_memberships m
    where m.warehouse_id = warehouse_inventory.warehouse_id
      and m.user_id = (select auth.uid())
      and m.role = 'manager'
  ));

-- وضعیت خصوصی (کل انبار: حواله، مشتری، قیمت): فقط مدیر
drop policy if exists "managers read private state" on public.warehouse_private_state;
create policy "managers read private state" on public.warehouse_private_state
  for select to authenticated
  using (exists (
    select 1 from public.warehouse_memberships m
    where m.warehouse_id = warehouse_private_state.warehouse_id
      and m.user_id = (select auth.uid())
      and m.role = 'manager'
  ));

drop policy if exists "managers insert private state" on public.warehouse_private_state;
create policy "managers insert private state" on public.warehouse_private_state
  for insert to authenticated
  with check (exists (
    select 1 from public.warehouse_memberships m
    where m.warehouse_id = warehouse_private_state.warehouse_id
      and m.user_id = (select auth.uid())
      and m.role = 'manager'
  ));

drop policy if exists "managers update private state" on public.warehouse_private_state;
create policy "managers update private state" on public.warehouse_private_state
  for update to authenticated
  using (exists (
    select 1 from public.warehouse_memberships m
    where m.warehouse_id = warehouse_private_state.warehouse_id
      and m.user_id = (select auth.uid())
      and m.role = 'manager'
  ))
  with check (exists (
    select 1 from public.warehouse_memberships m
    where m.warehouse_id = warehouse_private_state.warehouse_id
      and m.user_id = (select auth.uid())
      and m.role = 'manager'
  ));

-- ---------- انتشار موجودی برای دوستان ----------
-- امنیت: SECURITY INVOKER (اجرا با نقش صداکننده → RLS اعمال می‌شود)،
-- search_path قفل‌شده، و بررسی نقش مدیر داخل خود تابع.
create or replace function public.publish_inventory(p_warehouse_id text, p_rows jsonb)
returns integer
language plpgsql
set search_path to 'public'
as $function$
declare
  n integer;
begin
  if not exists (
    select 1 from public.warehouse_memberships m
    where m.warehouse_id = p_warehouse_id
      and m.user_id = auth.uid()
      and m.role = 'manager'
  ) then
    raise exception 'فقط مدیر این انبار می‌تواند موجودی را منتشر کند';
  end if;

  delete from public.warehouse_inventory where warehouse_id = p_warehouse_id;

  -- coalesce روی ستون‌های NOT NULL: اگر یک فیلد در payload نباشد،
  -- کل انتشار نباید با «null value in column» شکست بخورد.
  insert into public.warehouse_inventory
    (warehouse_id, item_id, code, name, size, grade, stock_m2, brand,
     m2_per_carton, cartons_per_pallet, weight_per_carton, location, description, updated_at)
  select p_warehouse_id,
         coalesce(r->>'item_id', ''),
         coalesce(r->>'code', ''),
         coalesce(r->>'name', ''),
         coalesce(r->>'size', ''),
         coalesce(r->>'grade', ''),
         coalesce((r->>'stock_m2')::numeric, 0),
         coalesce(r->>'brand', ''),
         nullif(r->>'m2_per_carton', '')::numeric,
         nullif(r->>'cartons_per_pallet', '')::integer,
         nullif(r->>'weight_per_carton', '')::numeric,
         r->>'location',
         r->>'description',
         now()
  from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) as r;

  get diagnostics n = row_count;
  return n;
end
$function$;

revoke all on function public.publish_inventory(text, jsonb) from public, anon;
grant execute on function public.publish_inventory(text, jsonb) to authenticated;
