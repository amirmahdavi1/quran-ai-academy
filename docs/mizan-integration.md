# اتصال بسته‌های المیزان

MIZ-001 تا MIZ-011؛ ۲۳۸ واحد سه‌سطحی، ۲۳۸ فلش‌کارت، ۲۳۸ تست و ۸۸ تمرین. ۱۰۹ صفحه مسیر تکمیلی. رابط mizan-hub.html در همان شاخه؛ محتوای HTML قبلی بدون تغییر و PDF بدون استخراج مجدد. فایل‌های اصلی از طریق fetch هم‌مبدأ و DOMParser خوانده می‌شوند؛ دو ساختار HTML پشتیبانی می‌شود. ساختار ۱۱ بسته (تعداد واحد، کارت، تست، تمرین و چهار گزینه و محدوده کلید) در زمان پیاده‌سازی با خواندن فایل‌های موجود بررسی شد، نه ممیزی علمی. گروه‌بندی در سطح واحد؛ بسته‌های ۴ و ۸ دو سوره‌ای‌اند. جست‌وجو، ثبت مطالعه سه سطح، مرور موعددار/جدید/غلط/همه با فواصل ۱۰ دقیقه، ۱ روز و ۱/۳/۷/۱۴/۳۰ روز، آزمون تصادفی با نمره منفی، پاسخ تشریحی و گزارش ۱/۷/۳۰ روزه و کل. پیشرفت محلی با کلید quranAcademy.mizan.hub.v1. علامت‌های مطالعه قدیمی MIZ-001 در اولین ورود خوانده می‌شوند؛ نمرات مستقل بسته‌ها به صورت جداگانه نمایش داده می‌شوند، نه سوابق تک‌سؤال. تمرین‌ها و نکات در سطح بسته حفظ شده‌اند؛ بسته نخست پاسخ تمرین دارد و سایر بسته‌ها فقط متن تمرین. لینک از سربرگ آکادمی با افزودن یک IIFE مستقل به فایل اسکریپت موجود mabadi-supp-progress.js، برای حفظ index.html حجیم. لینک بازگشت به تفسیر اصلی و بسته‌ها موجود؛ صفحه tafsir-sciences.html حجیم دست‌نخورده. اجرای مرورگر و انتشار GitHub Pages احراز نشده؛ فقط بررسی ساختار و نحو JS. خطای بارگذاری بسته به کاربر نشان داده می‌شود. بدون ادغام main.


## آزمون عملکردی آفلاین
JavaScript واقعی با ۱۱ HTML ثبت‌شده و آداپتور محدود DOM اجرا شد (نه مرورگر واقعی). قبل:
- PASS 11 packs, 238 units/cards/quizzes, 88 exercises
- PASS three surah filters, search, empty result, pagination
- PASS study levels and reload
- PASS card reveal, repeat 10min, hard 1d, good 1d and 3d
- FAIL quiz live answered count — answered count remains stale
- PASS quiz scoring, feedback, missed cards, report, reload
- FAIL legacy migration persists on boot — migration not persisted
- PASS missing package reported without discarding ten others
بعد:
- PASS 11 packs, 238 units/cards/quizzes, 88 exercises
- PASS three surah filters, search, empty result, pagination
- PASS study levels and reload
- PASS card reveal, repeat 10min, hard 1d, good 1d and 3d
- PASS quiz live answered count
- PASS quiz scoring, feedback, missed cards, report, reload
- PASS legacy migration persists on boot
- PASS missing package reported without discarding ten others
اصلاح شمارنده پاسخ، ثبت فوری انتقال مطالعه قدیمی، حذف دکمه اضافی صفحه بعد و توضیح محدوده ثابت آزمون. دستور تکرار: node tests/mizan-hub-smoke.cjs. شبکه زنده، CSS، مرورگر و موبایل واقعی آزموده نشده. بدون تغییر محتوای آموزشی یا main.
