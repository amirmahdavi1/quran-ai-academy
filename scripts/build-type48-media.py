#!/usr/bin/env python3
from pathlib import Path
from html import escape as e
import re
root=Path(__file__).resolve().parent.parent
source=root/'type48-media/lessons.txt'
items=[]
for record in source.read_text().strip().split('\n\n'):
 lines=record.splitlines(); assert len(lines)==8
 k,t,p=lines[0].split('|'); assert re.fullmatch(r'[a-z0-9-]+',k)
 v=f'type48-media/{k}.mp4';a=f'type48-media/{k}.mp3'
 for f in (v,a): assert (root/f).stat().st_size>1024
 scripts=[l.split('|')[-1] for l in lines[1:4]]
 dialog=''.join(f'<li><strong>{"دانشجو" if j%2==0 else "استاد"}:</strong> {e(line)}</li>' for j,line in enumerate(lines[4:]))
 narration=''.join(f'<p>{e(x)}</p>' for x in scripts)
 n=len(items)+1
 nfa=str(n).translate(str.maketrans('0123456789','۰۱۲۳۴۵۶۷۸۹'))
 pack='048-A' if n<=10 else '048-B'
 items.append((f'<li><a href="#{k}">{nfa}. {e(t)}</a></li>',f'''<section class="panel" id="{k}" aria-labelledby="{k}-heading"><h2 id="{k}-heading">{e(t)}</h2><p>صفحهٔ چاپی {e(p)} · <a href="itqan-persian.html?package=ITQ-PH-{pack}">درس‌نامه و نکات منبع</a></p>
 <video aria-label="موشن آموزشی: {e(t)}" controls playsinline preload="none" src="{v}"></video>
 <p><a download href="{v}">دانلود موشن تک‌راوی (MP4)</a></p>
 <audio aria-label="گفت‌وگوی آموزشی: {e(t)}" controls preload="none" src="{a}"></audio>
 <p><a download href="{a}">دانلود ویسِ استاد و دانشجو (MP3)</a></p>
 <details><summary>متن نریشن موشن</summary>{narration}</details><details><summary>متن گفت‌وگو</summary><ol>{dialog}</ol></details><p><a href="#lessons">بازگشت به فهرست</a></p></section>'''))
nav=''.join(x[0] for x in items); sections=''.join(x[1] for x in items)
assert len(items)==13
html=f'''<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>مشکل قرآن و اختلاف ظاهری | الاتقان</title><link rel="stylesheet" href="itqan-persian.css"><link rel="icon" href="icon.svg">
<style>main.wrap{{display:grid;gap:1rem;padding-block:1.5rem 3rem}}.panel{{max-width:100%;min-width:0;background:#fff;border:1px solid #ccd9de;border-radius:1rem;padding:clamp(12px,4vw,24px);scroll-margin-top:12px}}.panel audio,.panel video{{display:block;width:min(100%,660px);max-width:100%;margin-block:10px 5px}}.panel video{{background:#172e39;aspect-ratio:16/9}}.lesson-list{{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,225px),1fr));gap:.6rem;list-style:none;padding:0}}.lesson-list a{{display:block;padding:.55rem .7rem;background:#edf5fa;border-radius:.55rem}}details{{margin-block:.7rem}}summary{{cursor:pointer}}</style>
</head><body><header><div class="wrap"><nav><a href="masters.html">مرور ارشد</a> · <a href="itqan-media.html">رسانه‌های نوع ۴۷: ناسخ و منسوخ</a></nav>
<h1>مشکل قرآن و اختلاف ظاهری</h1><p>الاتقان، نوع ۴۸</p></div></header><main class="wrap">
<section class="panel" id="lessons"><h2>۱۳ درس کوتاهِ این صفحه</h2><p>بر پایهٔ دو درس‌نامهٔ ثبت‌شده از ترجمهٔ فارسی، صفحات چاپی ۸۹ تا ۱۰۱. این ۱۳ عنوان، تقسیم آموزشی برای مرور هستند، نه تیترهای عین کتاب. هر کدام موشن تک‌راوی و ویس گفت‌وگویی مستقل دارند.</p><ol class="lesson-list">{nav}</ol></section>
{sections}</main></body></html>'''
(root/'itqan-type48-media.html').write_text(html)
