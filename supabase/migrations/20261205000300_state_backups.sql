-- ============================================================
-- پشتیبان‌گیری خودکار از وضعیت انبار
--
-- مسئله‌ای که حل می‌کند: تنها محل نگهداری داده، localStorage گوشی
-- مدیر است. پاک شدن حافظه‌ی مرورگر (یا «پاک‌کردن داده‌های سایت»)
-- یعنی از دست رفتن همه‌ی حواله‌ها و موجودی.
--
-- طراحی:
--   * هر پشتیبان یک سطر جدید است (نه بازنویسی) → تاریخچه داریم.
--   * نگهداری ۳۰ نسخه‌ی آخر به‌صورت خودکار با trigger، مستقل از
--     نسخه‌ی برنامه‌ی نصب‌شده روی گوشی‌ها.
--   * فقط role='manager' می‌تواند بخواند/بنویسد/حذف کند.
--   * عکس و امضا (base64) در snapshot نیستند؛ در فایل پشتیبان دستی هستند.
--   * نام مستعار زیرپرس‌وجوها نباید old/new باشد؛ با رکوردهای trigger تداخل دارد.
--
-- وضعیت: روی پروژه اعمال شد (migrations: state_backups_table).
-- تأییدشده: RLS فعال، ۳ سیاست، trigger نگهداری ۳۵ درج → ۳۰ ردیف،
--           anon بدون SELECT، authenticated بدون TRUNCATE.
-- ============================================================

create table if not exists public.warehouse_state_backups (
  id uuid primary key default gen_random_uuid(),
  warehouse_id text not null references public.warehouses(id) on delete cascade,
  snapshot jsonb not null,
  item_count integer not null default 0,
  waybill_count integer not null default 0,
  byte_size integer not null default 0,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists warehouse_state_backups_wh_created_idx
  on public.warehouse_state_backups (warehouse_id, created_at desc);

alter table public.warehouse_state_backups enable row level security;

-- دسترسی‌ها: TRUNCATE هرگز (RLS روی آن اثر ندارد)
-- توجه: Supabase به‌صورت پیش‌فرض روی هر جدول جدید به anon و authenticated
-- امتیاز ALL می‌دهد؛ پس TRUNCATE باید صریحاً گرفته شود.
revoke all on public.warehouse_state_backups from anon;
revoke truncate, references, trigger on public.warehouse_state_backups from authenticated;
grant select, insert, delete on public.warehouse_state_backups to authenticated;

-- ---------- سیاست‌ها: فقط مدیر ----------
drop policy if exists "managers read state backups" on public.warehouse_state_backups;
create policy "managers read state backups" on public.warehouse_state_backups
  for select to authenticated
  using (exists (
    select 1 from public.warehouse_memberships m
    where m.warehouse_id = warehouse_state_backups.warehouse_id
      and m.user_id = (select auth.uid())
      and m.role = 'manager'
  ));

drop policy if exists "managers insert state backups" on public.warehouse_state_backups;
create policy "managers insert state backups" on public.warehouse_state_backups
  for insert to authenticated
  with check (exists (
    select 1 from public.warehouse_memberships m
    where m.warehouse_id = warehouse_state_backups.warehouse_id
      and m.user_id = (select auth.uid())
      and m.role = 'manager'
  ));

drop policy if exists "managers delete state backups" on public.warehouse_state_backups;
create policy "managers delete state backups" on public.warehouse_state_backups
  for delete to authenticated
  using (exists (
    select 1 from public.warehouse_memberships m
    where m.warehouse_id = warehouse_state_backups.warehouse_id
      and m.user_id = (select auth.uid())
      and m.role = 'manager'
  ));

-- ---------- نگهداری ۳۰ نسخه‌ی آخر برای هر انبار ----------
create or replace function public.prune_state_backups()
returns trigger
language plpgsql
security invoker
set search_path = public
as $function$
begin
  delete from public.warehouse_state_backups b
  using (
    select id from (
      select id,
             row_number() over (order by created_at desc, id desc) as rn
      from public.warehouse_state_backups
      where warehouse_id = new.warehouse_id
    ) ranked
    where ranked.rn > 30
  ) as stale
  where b.id = stale.id;
  return null;
end
$function$;

drop trigger if exists prune_state_backups_after_insert on public.warehouse_state_backups;
create trigger prune_state_backups_after_insert
  after insert on public.warehouse_state_backups
  for each row execute function public.prune_state_backups();

-- ============================================================
-- rollback:
--   drop trigger if exists prune_state_backups_after_insert on public.warehouse_state_backups;
--   drop function if exists public.prune_state_backups();
--   drop table if exists public.warehouse_state_backups;
-- ============================================================
