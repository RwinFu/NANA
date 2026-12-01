# NAZANIN — خانه‌ی ما، از طرف دانیال برای نازنین

نسخه‌ی شخصیِ جدا برای سالگرد دانیال و نازنین. همان بازی، با محتوای خودش:

- لینک اصلی: `https://rwinfu.github.io/NANA/NAZI/`
- بازدید کوتاه برای دوست‌ها: `https://rwinfu.github.io/NANA/NAZI/guest/`

## فایل‌ها

| چیز | جا |
| --- | --- |
| اسم‌ها، نامه، متن قاب‌ها، رنگ شخصیت‌ها | `src/nazi-content.js` |
| متن ثابت صفحه | `nazi.html` و `nazi-guest.html` |
| عکس‌ها | `nazi-public/NAZI/memories/` |
| تابلوی سردر (NAZANIN) | `src/nazi-sign-outline.js` ← `node tools/make-sign.mjs 'NAZANIN' src/nazi-sign-outline.js` |

عکس‌ها: `memory-01.jpg` تا `memory-18.jpg` قاب‌های دونفره‌ی راهرو، `solo-01.jpg` تا `solo-09.jpg` قاب‌های تکیِ
اتاق نازنین، و `video.mp4` / `video-poster.jpg` صفحه‌ی ویدیوی اتاق. برای عوض کردن یک قاب، فایل هم‌نام را جایگزین کن.
تا رسیدن عکس‌های واقعی، جای آن‌ها تصاویر نمونه‌ی خیالی گذاشته شده است.

اگر اسم یا متن پیش‌فرض عوض شد، `edition.storageKey` را یک نسخه جلو ببر.

## اجرا و ساخت

```bash
npm run dev:nazi -- --port 5173   # / و /NAZI/ خانه‌ی کامل، /NAZI/guest/ بازدید کوتاه
npm run build                     # dist/NAZI/ هم ساخته می‌شود
```

با push روی `main`، workflow گیت‌هاب این نسخه را در `/NANA/NAZI/` منتشر می‌کند.
