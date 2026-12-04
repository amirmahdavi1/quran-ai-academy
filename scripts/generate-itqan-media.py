"""Generate honest package coverage from tracked Itqan sources. Not a full-edition index."""
import html, json, re
from pathlib import Path
root=Path(__file__).resolve().parent.parent
src=root/'docs/itqan'
packages=[]
for path in sorted(src.glob('ITQ-PH-*.md')):
 title=re.sub(r'^#\s*'+re.escape(path.stem)+r'\s*[—:–-]?\s*','',path.read_text().splitlines()[0], count=1)
 packages.append((path.stem,title))
manifest_file=root/'itqan-media-assets.json'
manifest=json.loads(manifest_file.read_text()) if manifest_file.exists() else {}
def embed(item, kind, ext, label):
 path=manifest.get(item,{}).get(kind)
 if not path:
  return f'<p class="pending">{label} هنوز اضافه نشده است.</p>'
 if not re.fullmatch(r'itqan-media/[a-z0-9-]+\.'+ext,path) or not (root/path).is_file():
  raise SystemExit(f'Unverified {kind} asset for {item}')
 return f'<{kind} controls preload="none" src="{path}" aria-label="{label}"'+(' playsinline poster="itqan-media/itqan-naskh-poster.webp"' if kind=='video' and item=='type-47-intro' else (' playsinline' if kind=='video' else ''))+f'></{kind}><p><a download href="{path}">دانلود {label}</a></p>'
pilot='type-47-intro'
pair=embed(pilot,'video','mp4','موشن تک‌راوی')+embed(pilot,'audio','mp3','ویس گفت‌وگویی')
notes_link = ('<p><a href="itqan-media/naskh-notes.pdf">جزوهٔ تصویری ۱۰صفحه‌ای ناسخ و منسوخ (PDF)</a></p>' if (root/'itqan-media/naskh-notes.pdf').is_file() else '')
rows=''.join(f'<li><a href="itqan-persian.html?package={i}">{html.escape(t.strip(" |") or i)}</a><span dir="ltr">{i}</span><em>رسانهٔ این بسته هنوز ثبت نشده</em></li>' for i,t in packages)
lessons = json.loads((root/'itqan-media/type47-lessons.json').read_text())
sections = []
for lesson in lessons:
 key = lesson['id']
 video = embed(key,'video','mp4','موشن تک‌راوی')
 audio = embed(key,'audio','mp3','پادکست استاد و دانشجو')
 unit = lesson['unit']
 sections.append(f'<section class="box" id="{key}"><h2>{html.escape(lesson["title"])}</h2><p>الاتقان، نوع ۴۷ · صفحهٔ {lesson["pages"]} فایل ترجمه</p>{video}{audio}<nav><a href="itqan-v407.html#unit-{unit}">متن و نکات همین بخش</a> · <a href="itqan-v407.html#cards">فلش‌کارت‌های نوع ۴۷</a> · <a href="itqan-v407.html#quiz">آزمون نوع ۴۷</a> · <a href="subject-notes/quran.pdf">جزوهٔ مرور علوم قرآنی</a></nav></section>')
lesson_sections = ''.join(sections)
complete = sum(bool(manifest.get(x['id'], {}).get('video') and manifest.get(x['id'], {}).get('audio')) for x in lessons)
fa = str.maketrans("0123456789","۰۱۲۳۴۵۶۷۸۹")
def fa_n(v): return str(v).translate(fa)
jumps = ''.join(f'<li><a href="#{x["id"]}">{fa_n(x["unit"])}. {html.escape(x["title"])}</a></li>' for x in lessons)
jump_index = f'<section class="box" aria-labelledby="jump-title"><h2 id="jump-title">رفتن به زیربخش‌های نوع ۴۷</h2><p>{fa_n(complete)} از ۲۸ زیربخش این درس‌نامه، موشن تک‌راوی و ویس گفت‌وگویی مستقل دارند. این عدد مربوط به همین نوع است، نه همهٔ الاتقان.</p><ol class="jump-list">{jumps}</ol></section>'

next_link = '<p><a href="itqan-type48-media.html">نوع ۴۸: مشکل قرآن و اختلاف ظاهری (۱۳ موشن و ویس)</a></p>' if (root/'itqan-type48-media.html').is_file() else ''
page=f'''<!DOCTYPE html>
<html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>رسانه‌های الاتقان | آکادمی قرآن</title>
<link rel="icon" href="icon.svg"><link rel="stylesheet" href="itqan-persian.css">
<style>main.wrap{{padding-block:20px 38px}}.coverage{{display:grid;gap:16px}}.box{{border:1px solid var(--line);background:white;padding:clamp(14px,4vw,24px);border-radius:15px}}.coverage video,.coverage audio{{display:block;max-width:100%;width:min(100%,680px);margin-block:10px}}.pending{{color:#65501e;background:#fff6dc;padding:8px 12px;border-radius:8px}}.jump-list{{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:8px}}.jump-list a{{display:block;padding:8px 10px;background:#eff6f8;border-radius:8px}}.packages{{list-style:none;padding:0;margin:0;display:grid;gap:9px}}.packages li{{border-top:1px solid var(--line);padding-block:10px;display:flex;gap:5px 15px;flex-wrap:wrap;align-items:center}}.packages span,.packages em{{color:var(--muted);font-size:.88rem;font-style:normal}}.packages em{{margin-inline-start:auto}}@media(max-width:520px){{.packages em{{margin-inline-start:0;width:100%}}}}</style>
</head><body><header><div class="wrap"><nav><a href="masters.html">کنکور ارشد</a><a href="itqan-persian.html">بسته‌های مطالعه</a></nav><h1>رسانه‌های الاتقان</h1><p>همراه با منبع و وضعیت واقعی پوشش</p></div></header>
<main class="wrap coverage">{next_link}{jump_index}<section class="box" id="naskh" aria-label="ناسخ و منسوخ"><h2>ناسخ و منسوخ | آشنایی با مبحث</h2><p>نمونهٔ آغاز نوع ۴۷ بر پایهٔ ترجمهٔ حائری قزوینی، صفحات ۳۹۹ تا ۴۰۸ فایل PDF. این نمونه جای آموزش همهٔ زیربخش‌های نوع ۴۷ را نمی‌گیرد.</p>{pair}{notes_link}<p><a href="itqan-v407.html#v407">مطالعهٔ کاملِ درس‌نامهٔ نوع ۴۷</a></p></section>
{lesson_sections}<section class="box"><h2>بسته‌های متنی موجود در نسخهٔ فارسی</h2><p>این فهرست فقط بسته‌های متنی ثبت‌شده در این شاخه را نشان می‌دهد، نه همهٔ فصل‌های نسخهٔ چاپی. رسانهٔ نمونهٔ بالا جداگانه است.</p><ul class="packages">{rows}</ul></section></main></body></html>'''
(root/'itqan-media.html').write_text(page)
print(f'{len(packages)} tracked textual packages; sample motion={bool(manifest.get(pilot,{}).get("video"))}, dialogue={bool(manifest.get(pilot,{}).get("audio"))}')
