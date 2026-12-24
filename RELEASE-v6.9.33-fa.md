# نسخه 6.9.33 — فعال‌سازی حالت هوشمند موبو

- پارامترهای درخواست مدل در `api/mobo-chat.js` با مدل‌های reasoning جدید OpenAI سازگار شد: `max_completion_tokens` و `reasoning_effort: low` به‌جای `temperature` و `max_tokens`.
- متغیرهای Production در Vercel تنظیم شدند: `MOBO_AI_API_KEY` (توسط مدیر)، `MOBO_AI_MODEL=gpt-6-luna`، `MOBO_SUPABASE_URL` و `MOBO_SUPABASE_ANON_KEY`.
- حالت هوشمند فقط برای مدیر واردشده انبار ستاره فعال است و کلید مدل هرگز به مرورگر فرستاده نمی‌شود.
- ۲۴۹ تست واحد پاس شدند.
