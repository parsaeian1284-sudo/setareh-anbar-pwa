# ممیزی امنیتی RLS — پروژه‌ی `tile-warehouses`

**project ref:** `bhyuhfmtiuigbmmzsvqb` · **تاریخ ممیزی:** ۲۰۲۶-۱۲-۰۵ · **بازبینی:** ۲۰۲۶-۱۲-۰۷ · **روش:** خواندن مستقیم `pg_policies`، `pg_class`، `pg_proc`، `information_schema` و `pg_constraint` از دیتابیس زنده (فقط‌خواندنی، بدون تغییر).
**نسخه‌ی Postgres:** 17.12 · **محدوده:** جدول‌های `warehouses`, `warehouse_memberships`, `warehouse_inventory`, `warehouse_private_state`, `app_releases`.

## نتیجه‌ی کلی

**RLS در وضعیت خوبی است.** هر چهار جدول دامنه، RLS فعال دارند و نوشتن در `warehouse_private_state` (کل داده‌ی حواله، مشتری، قیمت) فقط برای نقش `manager` مجاز است. هیچ view یا materialized view‌ای وجود ندارد که بتواند RLS را دور بزند.

> **اصلاح یک ادعای قبلی:** در ریویو کد نوشته بودم «امنیت داده‌ی مشتریان فقط به RLS وابسته است و RLS قابل بازبینی نیست، پس ممکن است ضعیف باشد». الان که سیاست‌ها را واقعاً دیده‌ام: **درست هستند.** نگرانی من بی‌پایه بود. مورد باقی‌مانده صرفاً این است که این سیاست‌ها در مخزن نسخه‌بندی نشده بودند — که با پوشه‌ی `supabase/migrations/` حل شد.

## ماتریس دسترسی (وضعیت زنده)

| جدول | عملیات | نقش مجاز | شرط |
|---|---|---|---|
| `warehouses` | SELECT | authenticated | عضویت در همان انبار |
| `warehouse_memberships` | SELECT | authenticated | فقط سطر خودِ کاربر |
| `warehouse_inventory` | SELECT | authenticated | عضویت در همان انبار |
| `warehouse_inventory` | INSERT / UPDATE / DELETE | authenticated | عضویت + `role = 'manager'` |
| `warehouse_private_state` | SELECT / INSERT / UPDATE | authenticated | عضویت + `role = 'manager'` |
| `warehouse_state_backups` | SELECT / INSERT / DELETE | authenticated | عضویت + `role = 'manager'` |
| `app_releases` | SELECT | public (`true`) | ← **بی‌اثر، پایین را ببینید** |

- `anon` روی هیچ‌یک از جدول‌های دامنه امتیاز SELECT ندارد → بدون ورود، هیچ داده‌ای خوانده نمی‌شود.
- `warehouse_memberships` برای `authenticated` فقط SELECT دارد → کاربر نمی‌تواند نقش خودش را به `manager` ارتقا دهد. ✅
- `saman_signing_keys` (اپ دیگر، همان پروژه) RLS فعال و **صفر سیاست** دارد → deny-all برای نقش‌های API. ✅
- تابع `saman_find_auth_user` که `SECURITY DEFINER` است، **فقط برای `service_role`** قابل اجراست → از سمت anon/authenticated قابل سوءاستفاده برای شناسایی ایمیل‌ها نیست. ✅

## تابع `publish_inventory`

- `SECURITY INVOKER` است، نه DEFINER → با نقش صداکننده اجرا می‌شود و RLS اعمال می‌شود. ✅
- `search_path` روی `public` قفل شده (در برابر حمله‌ی search_path). ✅
- بررسی نقش مدیر **داخل خود تابع** هم تکرار شده (دفاع لایه‌ای). ✅
- تمام سطرها با `p_warehouse_id` درج می‌شوند، نه با مقدار داخل JSON → امکان جعل `warehouse_id` نیست. ✅
- `delete` و `insert` در یک فراخوانی تابع، پس اتمیک است. ✅
- `PRIMARY KEY (warehouse_id, item_id)` از سطر تکراری در انتشار هم‌زمان جلوگیری می‌کند. ✅
- `execute` برای anon/`public` باطل و برای `authenticated` صریح داده شده. ✅

## یافته‌ها (همه کم‌شدت، اما واقعی)

### ۱. نقش‌های API امتیاز `TRUNCATE` روی جدول‌های دامنه دارند
`authenticated` روی `warehouse_inventory` و `warehouse_private_state` امتیاز `TRUNCATE` (همراه `REFERENCES` و `TRIGGER`) دارد. **RLS روی TRUNCATE اثر نمی‌کند** — سیاست‌ها برای TRUNCATE هیچ فیلتری اعمال نمی‌کنند.

**میزان خطر عملی: پایین.** PostgREST فقط SELECT/INSERT/UPDATE/DELETE را روی HTTP سرو می‌کند و TRUNCATE را expose نمی‌کند؛ در حال حاضر هم هیچ تابع `SECURITY INVOKER` با SQL داینامیک وجود ندارد که TRUNCATE را اجرا کند. اما این امتیازها هیچ کاربردی برای کلاینت ندارند و نگه‌داشتنشان یعنی یک مسیر آینده‌ی ناخواسته (مثلاً اگر روزی یک تابع RPC اضافه شود) می‌تواند کل وضعیت انبار را پاک کند.

**اصلاح — انجام شد:** `supabase/migrations/20261205000200_rls_hardening.sql` روی پروژه اعمال شد (migration name: `rls_hardening_revoke_truncate`، ۲۰۲۶-۱۲-۰۵). پیش از اعمال، داخل یک تراکنش با `rollback` اعتبارسنجی شد. تأیید پس از اعمال:

| بررسی | نتیجه |
|---|---|
| `TRUNCATE` برای `authenticated` و `anon` | باطل شد ✅ |
| `SELECT/INSERT/UPDATE/DELETE` موردنیاز برنامه | دست‌نخورده ✅ |
| `execute` روی `publish_inventory` | دست‌نخورده ✅ |
| تعداد ردیف‌های `warehouse_inventory` | ۳۰۴ — بدون تغییر ✅ |

**برگشت:** `grant truncate, references, trigger on …, … to anon, authenticated;` (در همان فایل کامنت شده است).

### ۲. `app_releases`: هم سیاست بی‌اثر، هم TRUNCATE باز — **اصلاح شد (۲۰۲۶-۱۲-۰۷)**

سیاست روی `public using (true)` تعریف شده، ولی **هیچ نقشی** امتیاز `SELECT` روی جدول ندارد. بازبینی زنده‌ی همین تاریخ (با `has_table_privilege`) نشان داد این محدودیت حتی شامل `service_role` هم می‌شود:

| نقش | SELECT | TRUNCATE | REFERENCES | TRIGGER |
|---|---|---|---|---|
| `anon` | ❌ | ✅ → **❌** | ✅ → **❌** | ✅ → **❌** |
| `authenticated` | ❌ | ✅ → **❌** | ✅ → **❌** | ✅ → **❌** |
| `service_role` | ❌ | ✅ | ✅ | ✅ |

یعنی جدولِ ۱۴ سطری از مسیر API برای همه ناخوانا بود، ولی همان نقش‌های بی‌خواننده اجازه‌ی `TRUNCATE` داشتند — دقیقاً همان کلاس مشکلی که برای چهار جدول دامنه رفع شده بود و در ممیزی قبلی **از قلم افتاده بود** (آن بخش فقط به SELECT پرداخته بود).

**اصلاح:** `supabase/migrations/20261207000100_app_releases_revoke_truncate.sql` اعمال شد (migration: `app_releases_revoke_truncate`). پس از اعمال:

- `anon` و `authenticated` هیچ‌یک از `TRUNCATE/REFERENCES/TRIGGER` را ندارند؛ در کل schema `public` دیگر **صفر** امتیاز از این سه نوع برای این دو نقش باقی نمانده.
- هیچ کد برنامه‌ای به `app_releases` ارجاع نمی‌دهد (grep روی مخزن) و SELECT از قبل کار نمی‌کرد، پس چیزی که کار می‌کرد تغییر نکرد.
- داده دست‌نخورده: ۱۴ سطر پیش و پس از migration.
- هشت امتیاز موردنیاز خود برنامه دوباره بررسی شد و همه دست‌نخورده‌اند (`warehouse_private_state` → SELECT/INSERT/UPDATE، `warehouse_inventory` → SELECT، `warehouse_memberships` → SELECT، `warehouses` → SELECT، `warehouse_state_backups` → INSERT/DELETE).

**تصحیح یک ادعای غلط در همین سند (۲۰۲۶-۱۲-۰۷):** در نسخه‌ی قبلی نوشته بودم «مخزن ارجاعی ندارد، پس احتمالاً دست‌نخورده مانده». محتوای جدول بررسی شد و **این ادعا غلط بود**. `app_releases` بی‌استفاده نیست؛ دفتر ثبت انتشار چهار اپ است:

| اپ | تعداد نسخه | نمونه |
|---|---|---|
| `kashichin` | ۱۲ | v2.1 → v2.12 (سامان هلدینگ) |
| `amin` | ۱ | 5.8.2 |
| `setareh` | ۱ | 5.7.2 |
| **جمع** | **۱۴** | |

هر سطر شامل `drive_link` (بکاپ zip روی Google Drive)، `repo_state` (کامیت و وضعیت دیپلوی Vercel) و `notes` (خلاصه‌ی تغییرات) است. یعنی جدول **مرجع بازیابی انتشارها** است، نه داده‌ی زائد. (این نیز درست است که هیچ کد برنامه‌ای آن را نمی‌خواند — پس گرفتن SELECT چیزی را نشکست؛ ولی «استفاده نمی‌شود» با «بی‌ارزش است» یکی نیست.)

**توصیه: جدول حذف نشود.** `TRUNCATE` گرفتن کافی بود و مشکل اصلی همان بود. وضعیت فعلی — بی‌خوانا برای همه‌ی نقش‌های API — محافظه‌کارانه‌ترین حالت است و همان چیزی است که امروز برقرار است.

**هشدار درباره‌ی «بکاپ دارم، پس پاک‌شدن مهم نیست»:** این جدول خودش فهرست بکاپ‌هاست؛ اگر پاک شود، ردِ بکاپ‌ها گم می‌شود ولی فایل‌های zip در Drive می‌مانند. تفکیک مهم:

| منبع | با پاک شدن این جدول | با پاک شدن localStorage گوشی |
|---|---|---|
| فایل‌های zip در Google Drive | سالم ✅ | سالم ✅ |
| `app_releases` (فهرست بکاپ‌ها) | **از بین می‌رود** ❌ | سالم |
| داده‌ی واقعی انبار (حواله/موجودی/مشتری) | دست‌نخورده ✅ | **از بین می‌رود** ❌ |

منبع سوم هیچ نسخه‌ی خودکاری روی Drive ندارد؛ تنها نسخه‌ی ابری‌اش `warehouse_state_backups` است (۳۰ نسخه، همان دیتابیس). **پس بکاپ Drive، جایگزین پشتیبان‌گیری ابری انبار نیست.**

**اگر روزی SELECT لازم شد** (مثلاً نمایش «آخرین نسخه» در اپ)، به‌جای باز کردن `anon` روی جدولی که لینک Drive دارد، از یک RPC یا view محدود استفاده شود. در حال حاضر هیچ کدی این جدول را نمی‌خواند، پس باز کردن دسترسی فایده‌ای ندارد و فقط فهرست لینک‌ها را برای عموم قابل شمارش می‌کند (مخزن عمومی است).

### ۳. فهرست انبارها در دو جا هاردکد شده
`check (id = any (array['amin','setareh']))` در دیتابیس و `<option value="amin">` در `viewer.html`. افزودن انبار سوم نیاز به DDL دارد و پیام خطای آن برای کاربر نامفهوم است.

### ۴. دو اپ در یک پروژه
`saman_members`, `saman_signing_keys` از اپ دیگری در همین پروژه‌اند. یک خطای RLS در یکی، داده‌ی دیگری را هم در معرض می‌گذارد. جداکردن پروژه‌ها تمیزتر است، ولی فوری نیست.

## چه چیزی اصلاح شد

- `supabase/migrations/20261205000100_baseline_warehouse_schema.sql` — بازسازی کامل ساختار و سیاست‌ها از دیتابیس زنده، تا مرز امنیتی در مخزن قابل بازبینی و بازتولید باشد (برای پروژه‌ی موجود اجرا لازم نیست).
- `supabase/migrations/20261205000200_rls_hardening.sql` — حذف امتیازهای بی‌مصرف و خطرناک از چهار جدول دامنه. **اعمال‌شده روی پروژه** و تأییدشده.
- `supabase/migrations/20261207000100_app_releases_revoke_truncate.sql` — همان سخت‌سازی برای `app_releases` (که در ممیزی اولیه جا افتاده بود). **اعمال‌شده و تأییدشده** (۲۰۲۶-۱۲-۰۷).

## پیوست: جدول `warehouse_state_backups` (۲۰۲۶-۱۲-۰۵)

جدول جدید پشتیبان‌گیری خودکار، با همان الگوی سیاست‌های موجود ساخته شد (فقط `role='manager'`).

**یک نکته‌ی مهم که در همین مسیر کشف شد:** Supabase به‌صورت پیش‌فرض روی هر جدول جدید در schema `public` به `anon` و `authenticated` امتیاز **ALL** می‌دهد — از جمله `TRUNCATE`. یعنی جدول تازه، بی‌آنکه کسی بخواهد، همان مشکل «TRUNCATE دور از RLS» را دوباره می‌آورد. در migration صریحاً گرفته شد:

```sql
revoke all on public.warehouse_state_backups from anon;
revoke truncate, references, trigger on public.warehouse_state_backups from authenticated;
```

تأییدشده روی پروژه: `anon` بدون SELECT، `authenticated` بدون TRUNCATE، سه سیاست فعال، trigger نگهداری (۳۵ درج → ۳۰ ردیف باقی)، و درج/خواندن snapshot فارسی بدون مشکل.

**محدودیت این تأیید:** ساختار و دسترسی‌ها با نقش owner بررسی شد، اما سیاست‌ها با یک نشست واقعی کاربر `authenticated` اجرا نشد (نیازمند ورود با ایمیل/رمز مدیر است). الگوی سیاست‌ها دقیقاً همان جدول‌هایی است که قبلاً تأیید شدند.

## پیوست: آزمون واقعی سیاست‌ها با نقش `authenticated` (۲۰۲۶-۱۲-۰۵)

سیاست‌ها فقط خوانده نشدند؛ **اجرا** شدند. روش: داخل یک تراکنش، `set local role authenticated` و تنظیم `request.jwt.claims` با `sub` کاربر واقعی — یعنی همان چیزی که Supabase هنگام یک درخواست API تنظیم می‌کند. همه چیز با `rollback` بسته شد.

**به‌عنوان حساب مدیر:**

| عملیات | نتیجه |
|---|---|
| درج پشتیبان در `warehouse_state_backups` | مجاز ✅ |
| خواندن `warehouse_private_state` | مجاز ✅ |
| فراخوانی `publish_inventory` | ۱ ردیف منتشر شد ✅ |

**به‌عنوان حساب بیننده (دوست):**

| عملیات | نتیجه |
|---|---|
| خواندن `warehouse_private_state` (داده‌ی مشتری/حواله) | **۰ ردیف** ✅ |
| خواندن `warehouse_inventory` | ۳۰۴ ردیف ✅ (طبق طراحی) |
| درج پشتیبان | `new row violates row-level security policy` ✅ |
| تغییر وضعیت خصوصی | ۰ ردیف متأثر ✅ |
| حذف موجودی | ۰ ردیف متأثر ✅ |
| ارتقای نقش خودش به manager | `permission denied` ✅ |
| فراخوانی `publish_inventory` | `فقط مدیر این انبار می‌تواند موجودی را منتشر کند` ✅ |

**نتیجه:** مرز امنیتی در عمل همان چیزی است که در طراحی دیده می‌شد. داده‌ی واقعی پس از آزمون دست‌نخورده است (۳۰۴ ردیف موجودی، ۲ ردیف وضعیت، ۴ عضویت).

### یک شکنندگی که در همین آزمون پیدا شد

فراخوانی `publish_inventory` با payloadی که یک فیلد الزامی (`brand`) نداشت، با `null value in column "brand" ... violates not-null constraint` **کل انتشار را شکست می‌داد**. کد فعلی برنامه همیشه همه‌ی فیلدها را می‌فرستد، پس این باگ در عمل فعال نبود — ولی یک تله بود: هر تغییر کوچک در کلاینت می‌توانست انتشار موجودی را کامل بخواباند.

**اصلاح:** ستون‌های NOT NULL در تابع با `coalesce(..., '')` پر می‌شوند. پس از اصلاح تأیید شد: payload ناقص → ۱ ردیف منتشر شد؛ حساب بیننده همچنان مسدود ماند.
