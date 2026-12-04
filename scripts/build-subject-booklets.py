"""Build printable illustrated reviews from the referenced teaching units."""
from html import escape, unescape
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
template = (ROOT / 'itqan-media/naskh-notes.html').read_text()
style = template.split('<style>')[1].split('</style>')[0]
avatars = re.findall(r'<svg .*?</svg>', template)[:2]
# Source file, one-based teaching unit, learner's question.
reviews = {
'quran': ('علوم قرآنی',[
('hojjati-history-hqt-009',2,'سیوطی چرا به دسته‌ای از سوره‌ها مثانی می‌گوید؟'),
('hojjati-history-hqt-009',3,'اگر ملاک تعداد آیات باشد، این نظر را به چه کسی نسبت بدهم؟'),
('hojjati-history-hqt-009',4,'آیا طبرسی و فرّاء برای تشخیص مثانی یک معیار دارند؟'),
('hojjati-history-hqt-009',5,'چطور ممکن است مثانی برای کل قرآن هم به کار برود؟'),
('itqan-v407',2,'اگر از روی کتابی بنویسم، اصلش باقی است. این کدام معنای نسخ است؟'),
('itqan-v407',5,'جمله شکل خبری دارد. همین کافی است تا احتمال نسخ را کنار بگذارم؟'),
('itqan-v407',7,'از اول برای اجرای حکم مدتی تعیین شده. پایان مدت چه چیزی را ثابت می‌کند؟'),
('itqan-v407',13,'وقتی گروهی از دایرهٔ یک حکم بیرون می‌مانند، از کجا بفهمم بحث تخصیص است؟'),
('bayan-naskh-v435',1,'اگر خویی قول آمدی را نقل کند، می‌توانم آن را نظر خود خویی بنویسم؟'),
('itqan-v407',21,'برای جمع‌بندی، کسی که مدعی نسخ است چه شاهدی باید ارائه کند؟')]),
'tafsir': ('تفسیر قرآن',[
('majma-albayan-v528',1,'اگر «هل من مزید» درخواست باشد، پرسش چه معنایی می‌دهد؟'),('majma-albayan-v528',2,'همین پرسش با برداشت دوم چگونه فهمیده می‌شود؟'),('majma-albayan-v528',3,'مفسر از تعبیر زبان حال چه می‌خواهد؟'),('majma-albayan-v528',4,'در برداشت گفتار حقیقی، چه چیزی تغییر می‌کند؟'),('majma-albayan-v528',6,'آیا با تعیین گوینده، معنای استفهام را هم تعیین کرده‌ام؟'),('majma-albayan-v546',4,'پایان سورهٔ نجم چگونه به آغاز سورهٔ قمر وصل می‌شود؟'),('majma-albayan-v546',5,'در پنج آیهٔ اول چه رشته‌ای از معناها را دنبال کنم؟'),('majma-albayan-v546',6,'بعد از انذار، صحنه چگونه عوض می‌شود؟'),('majma-albayan-v546',8,'در واژهٔ داع چه تفاوتی در قرائت مطرح است؟'),('majma-albayan-v546',10,'در مرور نهایی، دو صورت واژهٔ خشوع را چگونه مقایسه کنم؟')]),
'arabic': ('ادبیات عرب',[
('arabic-sarf-004',1,'آیا هر اسم خاصی جمع مذکر سالم می‌گیرد؟'),('arabic-sarf-004',2,'اگر کلمه صفت باشد چه شرط دیگری مهم می‌شود؟'),('arabic-sarf-004',3,'علامت واو و یاء را دیدم. این واژه الزاماً جمع سالم حقیقی است؟'),('arabic-sarf-004',4,'برای جمع مؤنث سالم با تاء آخر مفرد چه کنم؟'),('arabic-sarf-004',5,'چرا پایان اسم مقصور یا ممدود در ساخت جمع مهم است؟'),('arabic-complement-003',2,'یک بار انجام دادن را چگونه از شیوهٔ انجام دادن جدا کنم؟'),('arabic-complement-003',4,'اگر کلتا به اسم ظاهر اضافه شود از کجا اعرابش را بخوانم؟'),('arabic-complement-003',7,'از میان ذوو و ذوات کدام صورت مناسب جمله است؟'),('arabic-complement-003',8,'اگر طائفة مفرد است، چرا گاهی مطابقت معنایی می‌بینم؟'),('arabic-complement-003',10,'برای مرور، نمل از نظر لفظ و دلالت چه وضعی دارد؟')]),
'hadith': ('علوم حدیث',[
('hadith-diraya-v373',2,'برای دسته‌بندی خبر از جهت پیوستگی، نخست چه چیزی را بررسی کنم؟'),('hadith-diraya-v373',3,'اگر همهٔ نام‌ها نوشته شده باشند، اتصال ثابت است؟'),('hadith-diraya-v373',4,'چرا شناختن هر راوی برای این بررسی اهمیت دارد؟'),('hadith-diraya-v373',5,'اگر یک واسطه جا افتاده باشد، داوری چه تغییری می‌کند؟'),('hadith-diraya-v373',6,'آیا متصل بودن و مقطوع بودن همیشه یکدیگر را نفی می‌کنند؟'),('hadith-diraya-v373',9,'آیا متصل بودن به تنهایی برای حکم صحت کافی است؟'),('hadith-diraya-v388',1,'در روش عرض، چه کسی متن را می‌خواند؟'),('hadith-diraya-v388',2,'اگر خودم نخوانده باشم، حضورم در مجلس چه نقشی دارد؟'),('hadith-diraya-v388',4,'از کدام تعبیرِ نقل می‌فهمیم که استاد شنونده بوده است؟'),('hadith-diraya-v388',5,'در نمونهٔ تهذیب کدام نشانه مرا به روش دریافت می‌رساند؟')]),
'english': ('انگلیسی عمومی و تخصصی',[
('english-translation-en002',1,'در جملهٔ مثبت any را همیشه «هیچ» ترجمه کنم؟'),('english-translation-en002',2,'وقتی جمله منفی است any چه تغییری در ترجمه ایجاد می‌کند؟'),('english-translation-en002',3,'برای many به تعداد توجه کنم یا مقدار؟'),('english-translation-en002',4,'آیا several همان many است؟'),('english-translation-en002',5,'در ترجمهٔ both چه چیزی دربارهٔ اندازهٔ گروه می‌دانیم؟'),('english-encyclopedia-ec005',1,'وقتی نویسنده از scientific elements می‌گوید، چه رویکرد تفسیری را توصیف می‌کند؟'),('english-encyclopedia-ec005',2,'در معرفی بنت‌الشاطئ، pseudonym با نام واقعی چه فرقی دارد؟'),('english-encyclopedia-ec005',3,'عبارت methodological issues به چه جنبه‌ای از بحث اشاره دارد؟'),('english-encyclopedia-ec005',4,'در متن معرفی شلتوت، thematic را چطور ترجمه کنم؟'),('english-encyclopedia-ec005',5,'فعل adduce در یک استدلال تفسیری چه کاری را توصیف می‌کند؟')])}
def plain(s):
    return unescape(re.sub('<[^>]*>', '', s)).strip()
pattern = r'<h[23][^>]*>((?:(?!</h[23]>).)+)</h[23]>\s*(?:<small>(.*?)</small>)?\s*<p><b>[^<]*</b>\s*(.*?)</p>\s*<p><b>[^<]*</b>\s*(.*?)</p>\s*<p><b>[^<]*</b>\s*(.*?)</p>'
for key,(name,items) in reviews.items():
    pages = []
    for n,(src,index,question) in enumerate(items,1):
        raw = (ROOT/(src+'.html')).read_text()
        title,ref,base,answer,trap = re.findall(pattern,raw,re.S)[index-1]
        if not ref:
            ref = re.search('<small>(.*?)</small>',title)[1]
            title = title.split('<small>')[0]
        title = re.sub(r'^\d+\.\s*','',plain(title))
        def bubble(icon,who,words):
            return f'<article>{icon}<div><b>{who}</b><p>{escape(plain(words))}</p></div></article>'
        book = next(x['book'] for x in __import__('json').loads((ROOT/'study-catalog.json').read_text()) if x['path']==src+'.html')
        pages.append(f'<section class="page"><header><b>{name}</b><span>مرور مصور مباحث منتخب</span></header><h1>{escape(title)}</h1><div class="intro">{escape(plain(base))}</div>{bubble(avatars[0],"دانشجو",question)}{bubble(avatars[1],"استاد",answer)}<div class="tag"><b>نکتهٔ مرور</b><br>{escape(plain(trap))}</div><footer><span>{book} · {plain(ref)}</span><b>{n} / ۱۰</b></footer></section>')
    (ROOT/'subject-notes'/f'{key}.html').write_text(f'<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><title>مرور مصور {name}</title><style>{style} h1{{font-size:26px}} article{{position:relative}} article:after{{content:"";position:absolute;right:91px;border:7px solid transparent;border-left-color:#d0e6dc}} article div{{background:#edf6f2;border-radius:12px;padding:7px 10px}}</style><body>'+''.join(pages)+'</body></html>')

# Draw each page at A5 with shaped, selectable RTL text and the same two characters.
import fitz
for key,(name,_) in reviews.items():
    document = fitz.open()
    source = (ROOT/'subject-notes'/f'{key}.html').read_text()
    for n,item in enumerate(re.findall(r'<section class="page">(.*?)</section>',source,re.S),1):
        page=document.new_page(width=420,height=595)
        page.draw_rect(page.rect,fill=(.97,.98,.95),color=None)
        def words(box,content,size,color='#173e40'):
            result=page.insert_htmlbox(fitz.Rect(box),f'<div dir="rtl" style="text-align:right;color:{color};font-size:{size}pt">{content}</div>',scale_low=.75)
            if result[0]<0: raise ValueError((key,n,content))
        words((28,16,390,52),'آکادمی قرآن  /  '+name,13)
        page.draw_line((28,55),(392,55),color=(.68,.76,.71))
        words((28,65,392,123),re.search('<h1>(.*?)</h1>',item)[1],21)
        words((28,126,392,193),re.search('class="intro">(.*?)</div>',item)[1],15)
        for j,(svg,who,speech) in enumerate(re.findall(r'<article>(<svg.*?</svg>)<div><b>(.*?)</b><p>(.*?)</p>',item)):
            y=197+j*103; page.draw_rect((28,y,326,y+93),color=None,fill=(.9,.94,.91) if j==0 else (.91,.94,.97))
            with fitz.open('svg',svg.encode()) as portrait:
                with fitz.open('pdf',portrait.convert_to_pdf()) as pdf:page.show_pdf_page(fitz.Rect(333,y+12,391,y+77),pdf,0)
            words((38,y+5,315,y+29),who,11)
            words((38,y+28,315,y+89),speech,14)
        page.draw_rect((28,413,392,520),color=None,fill=(.97,.92,.82))
        words((40,420,380,517),re.search('class="tag">(.*?)</div>',item)[1],14)
        words((30,544,391,578),re.search('<footer><span>(.*?)</span>',item)[1]+'  •  '+str(n)+' / ۱۰',12)
    document.subset_fonts()
    document.save(ROOT/'subject-notes'/f'{key}.pdf',garbage=4,deflate=True)
