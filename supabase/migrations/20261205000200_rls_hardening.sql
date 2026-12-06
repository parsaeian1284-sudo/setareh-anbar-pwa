-- ============================================================
-- سخت‌سازی: حذف دسترسی‌هایی که RLS روی آن‌ها اثر ندارد
--
-- چرا: RLS در Postgres روی TRUNCATE اثر نمی‌کند و TRUNCATE
-- (برخلاف DELETE) هیچ سیاستی را دور نمی‌زند — بلکه از آن عبور می‌کند.
-- نقش‌های anon/authenticated نباید اجازه‌ی TRUNCATE/REFERENCES/TRIGGER
-- روی جدول‌های دامنه داشته باشند.
--
-- وضعیت: روی پروژه‌ی tile-warehouses اعمال شد
--         (migration: rls_hardening_revoke_truncate، 2026-12-05).
-- پیش‌نیاز: هیچ. برگشت‌پذیر است (بخش rollback پایین).
-- اثر روی برنامه: هیچ — کلاینت فقط SELECT/INSERT/UPDATE/DELETE می‌فرستد.
-- ============================================================

revoke truncate, references, trigger
  on public.warehouses,
     public.warehouse_memberships,
     public.warehouse_inventory,
     public.warehouse_private_state
  from anon, authenticated;

-- دسترسی‌های لازم را صریح نگه می‌داریم (idempotent)
grant select on public.warehouses to authenticated;
grant select on public.warehouse_memberships to authenticated;
grant select, insert, update, delete on public.warehouse_inventory to authenticated;
grant select, insert, update on public.warehouse_private_state to authenticated;

-- ------------------------------------------------------------
-- مورد نیازمند تصمیم شما (کامنت‌شده — بدون تأیید اجرا نشود)
--
-- جدول app_releases سیاستِ «خواندن عمومی» دارد:
--     policy app_releases_read for select to public using (true)
-- ولی هیچ نقشی (نه anon و نه authenticated) امتیاز SELECT روی آن ندارد،
-- پس این سیاست بی‌اثر است. اگر برنامه‌ای این جدول را از سمت کلاینت
-- می‌خواند، یکی از دو کار لازم است:
--
--   (الف) اگر انتشار عمومی است:
--         grant select on public.app_releases to anon, authenticated;
--
--   (ب) اگر استفاده نمی‌شود:
--         drop policy if exists app_releases_read on public.app_releases;
-- ------------------------------------------------------------

-- ============================================================
-- rollback (در صورت نیاز):
--   grant truncate, references, trigger
--     on public.warehouses, public.warehouse_memberships,
--        public.warehouse_inventory, public.warehouse_private_state
--     to anon, authenticated;
-- ============================================================
