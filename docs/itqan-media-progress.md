# Quran AI Academy: الاتقان media rollout

- Source of truth for the pilot: translation by Mahdi Haeri Qazvini, PDF pp. 399–408, type 47; see [source lesson](../itqan-v407.html#v407) and [source audit](audits/v407-itqan-naskh-p399-408.md).
- [Pilot: introductory Nasikh and Mansukh](../itqan-media.html#naskh): single-voice animated MP4 (about 55 s) and independently scripted two-voice dialogue MP3 (about 92 s), produced with local Persian voices. The 10-page illustrated booklet is explicitly a **topic** booklet, not a substitute for an all-subject review.
- Technical audio verified with FFprobe and per-segment levels. Neither the pronunciation nor likeness to the user's fluid-pressure style reference has been verified by listening, and the sample does not cover all units inside type 47.
- Reproducible participant-facing status page: run `python scripts/generate-itqan-media.py` after changing the verified assets manifest. `docs/itqan/` has 25 text packages; those are not the complete printed-edition syllabus and none is reported as having a dedicated full media pair by this pilot.
- Next: paginate the full book index against the source edition; split the 28 existing learning units in type 47 by their actual source headings and retain their corresponding source links; extend the manifest only as genuine pairs are added. Catalogue the remaining books separately. Do not change Emtehanat or main.

## دستهٔ بعد از 5397bb97 — ۱۴۰۵/۰۹/۱۳

- علوم قرآنی ← الاتقان ← نوع ۴۷ ← واحدهای ۱ تا ۳. سه موشن مستقل و سه گفت‌وگوی مستقل در [صفحهٔ رسانه](../itqan-media.html#history) و پیوند واحدهای متن. ارجاعات از درس‌نامهٔ ممیزی‌شدهٔ همین شاخه هستند. مقابلهٔ دوباره با اسکن اصلی انجام نشده است.
- واحد ۱ پیشینه و ضرورت، PDF ۳۹۹؛ واحد ۲ معانی لغوی، PDF ۳۹۹؛ واحد ۳ حکمت و عدم بداء، PDF ۳۹۹–۴۰۰. پوشش فنی رسانه‌های اختصاصی نوع ۴۷ برابر ۳/۲۸ (۱۰٫۷٪) است. نمونهٔ آغاز در این کسر لحاظ نشده است.
- کنترل فنی: FFmpeg هر شش فایل را رمزگشایی کرد. سه MP4 دارای H.264 و AAC هستند. سه MP3 دو نقش با دو مدل محلی مستقل دارند. میانگین شدت صدا در شش فایل بین ‎−۱۸٫۶ و ‎−۱۷٫۸ dBFS بود. پخش پادکست اول در مرورگر شروع شد. آزمون شنیداری تلفظ، آزمایش روی دستگاه اندروید و مقایسه با «فشار مایعات» باز است. پیش از تولید انبوه باید نمونه شنیده شود.
- پنج جزوهٔ موضوعیِ منتخب برای مرور پنج درس ساخته شد. هر پنج PDF دوباره باز و ۱۰ صفحهٔ متنی در هر فایل کنترل شد. ارجاعات همان درس‌نامه‌های ثبت‌شده هستند. هر جزوه گزیدهٔ ده موضوع است. برای استفادهٔ تجاری، مجوز مدل‌های صدا و حقوق منابع باید جداگانه احراز شود.
- فهرست جست‌وجو اکنون عنوان‌های بعد از عنوان دوازدهم HTML را هم نمایه می‌کند. آزمون‌های موجود موتور یادگیری، مهاجرت داده و مرور المیزان گذشتند. [گزارش کتاب‌ها](media-coverage.md)
- نقطهٔ ادامه برای Muse یا Codex: شاخه را تازه بخوان، سپس واحد ۴ «نسخ قرآن با سنت» در PDF۳۹۹–۴۰۰ را بررسی کن. پیش از تولید، عنوان و فایل‌های manifest را تطبیق بده. آخرین واحد دارای جفت فایل «حکمت و عدم بداء» است. پیش‌نمایش خصوصی: https://quran-ai-academy-preview.finitedumpling2.chatgpt.site/itqan-media.html#history

کنترل پس از انتشار دستهٔ [455f4bd0](https://github.com/amirmahdavi1/quran-ai-academy/commit/455f4bd0b648ab2833d7063e9ccb3774e4273250): انتشار پیش‌نمایش خصوصی موفق بود (نسخهٔ میزبانی 59e28707). در آزمون با قاب مرورگر ۳۶۰ پیکسلی، عرض محتوای قابل استفاده ۳۴۵ پیکسل و عرض کل هر دو صفحه ۳۴۵ بود. هر شش پخش‌کننده پیشروی زمانی داشتند. بازکردن کارت و انتخاب گزینه در صفحهٔ نوع ۴۷ موفق بود. پنج PDF پاسخ ۲۰۰ با بدنهٔ غیرخالی دادند. برای مشاهدهٔ نسخهٔ خصوصی، ورود مالک لازم است. این آزمون روی ساخت محلی منطبق با فایل‌های منتشرشده و بدون داوری شنیداری انجام شد.

## ادامه: واحدهای ۴ و ۵

- [نسخ قرآن با سنت](../itqan-media.html#quran-sunna) و [موضوع قابل نسخ](../itqan-media.html#naskh-scope)، بر اساس درس‌نامهٔ ممیزی‌شدهٔ PDF ۳۹۹–۴۰۰. دو MP4 فارسی تک‌راوی و دو MP3 دومدل با گفت‌وگوی مستقل استاد و دانشجو؛ متن‌ها در type47-lessons.json.
- پوشش اختصاصی نوع ۴۷: ۵ از ۲۸؛ نمونهٔ مقدماتی خارج از شمارش. آزمون فنی صدا انجام شد؛ تلفظ با گوش و ویدیوی مرجع مقایسه نشده.
- نقطهٔ ادامه: واحد ۶ «تقسیم برحسب ماهیت تغییر».

## تکمیل جفت رسانه‌های واحدهای ۶ تا ۲۸

- به عنوان مواد مرورِ درس‌نامه، ۲۳ موشن صدادار و ۲۳ گفت‌وگوی مستقل تازه در پیش‌نمایش خصوصی قرار می‌گیرند. متن‌ها در [پروندهٔ سناریوها](../itqan-media/type47-remaining.txt) و صفحهٔ هر واحد در درس‌نامه به رسانهٔ خودش پیوند دارد.
- پوشش درس‌نامهٔ نوع ۴۷: ۲۸ واحد از ۲۸، جدا از نمونهٔ آغاز. واحدهای ۲۷ و ۲۸ پایان این درس‌نامه هستند؛ نوع ۴۸ نقطهٔ شروعِ کار بعدی است. هیچ ادعایی دربارهٔ پوشش کل کتاب یا آزمون و فلش‌کارت مستقل هر زیربخش ثبت نمی‌شود.
- متن‌ها بر درس‌نامهٔ قبلاً ممیزی‌شده متکی‌اند؛ مقابلهٔ تازهٔ ترجمه و داوری شنیداریِ تلفظ انجام نشده است.

## نوع ۴۸: مشکل قرآن و اختلاف ظاهری

- [۱۳ زیربخش مرور](../itqan-type48-media.html) با جفت رسانهٔ مستقل، بر اساس [بستهٔ ثبت‌شدهٔ 048-A](itqan/ITQ-PH-048-A.md) و پایان نوع در [بستهٔ 048-B](itqan/ITQ-PH-048-B.md). صفحات چاپی ۸۹ تا ۱۰۱ طبق یادداشت ممیزی؛ شمارهٔ آغاز در منبع استنباطی است. عنوان‌های رسانه‌ای تقسیم آموزشی‌اند، نه فهرست چاپی عین کتاب.
- متن گفت‌وگو و نریشن روی صفحه و در [سناریوها](../type48-media/lessons.txt) آمده است. تطبیق تازه با اسکن اصلی و داوری شنیداری تلفظ انجام نشده. نوع ۴۹ در این دوره تولید نشده است.
