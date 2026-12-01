"""Index the titles of published study material; original lesson files stay intact."""
import json
import re
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BOOKS = [
    ("quran", "العلوم القرآنیة · معرفت", r"quran-sciences(?:-part2)?"),
    ("quran", "الاتقان", r"itqan-(?:v\d+|majaz-supplement-v\d+|persian|selected)"),
    ("quran", "تاریخ قرآن · حجتی", r"hojjati-(?:history-hqt-\d+|academy)|quran-history-hojjati-v\d+"),
    ("quran", "تاریخ قرآن · رامیار", r"quran-history-ramyar-(?:original-)?v\d+"),
    ("quran", "البیان · نسخ", r"bayan-naskh(?:-v\d+)?"),
    ("quran", "اسباب النزول · حجتی", r"asbab-nuzul-v\d+"),
    ("tafsir", "المیزان", r"mizan-(?:miz-\d+|hub)|tafsir-sciences"),
    ("tafsir", "مجمع‌البیان", r"majma-(?:(?:al-?bayan-)?v\d+|study-hub)"),
    ("arabic", "مبادی العربیة", r"mabadi4|academy-library-legacy"),
    ("arabic", "خلاصه صرف", r"arabic-sarf-\d+"),
    ("arabic", "مکمل صرف و نحو", r"arabic-complement-\d+|arabic-hub"),
    ("arabic", "افعال عربی", r"arabic-verbs-(?:verb|comp)-\d+"),
    ("arabic", "ترجمه و اعراب عربی", r"arabic-(?:translation-ar|vocalization-voc)\d+"),
    ("hadith", "درایة الحدیث · نفیسی", r"hadith-diraya-.+|hadith-sciences|hadith-final-hub"),
    ("hadith", "تاریخ حدیث · معارف", r"hadith-history-supplement"),
    ("hadith", "فهم حدیث · مسعودی", r"hadith-understanding"),
    ("hadith", "رجال · خویی", r"rijal-sciences"),
    ("english", "واژگان انگلیسی RMS", r"english-vocabulary-.+"),
    ("english", "فن ترجمه انگلیسی", r"english-translation-.+"),
    ("english", "دائرةالمعارف انگلیسی", r"english-encyclopedia(?:-ec\d+)?"),
]
paths = {p.relative_to(ROOT).as_posix() for p in ROOT.glob("*.html")}
paths.update(p.relative_to(ROOT).as_posix() for p in ROOT.glob("docs/tafsir/majma/v*.md"))
paths.update(p.relative_to(ROOT).as_posix() for p in ROOT.glob("docs/itqan/ITQ-PH-*.md"))
rows = []
for subject, book, pattern in BOOKS:
    for path in sorted(paths):
        if not (re.fullmatch(pattern, Path(path).stem) and path.endswith(".html") or
                book == "مجمع‌البیان" and path.startswith("docs/tafsir/majma/") or
                book == "الاتقان" and path.startswith("docs/itqan/")):
            continue
        source = (ROOT / path).read_text(encoding="utf-8")
        match = re.search(r"<title[^>]*>(.*?)</title>", source, re.I | re.S)
        title = unescape(re.sub(r"<[^>]+>", "", match[1])).strip() if match else source.splitlines()[0].lstrip("# ").strip()
        title = title or book
        chapters = re.findall(r"<h[23]\b[^>]*>(.*?)</h[23]>", source, re.I | re.S)[:12] if match else []
        topics = [re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", " ", chapter))).strip()[:110] for chapter in chapters]
        if path.endswith(".md"):
            topics = [line.strip()[:110] for line in source.splitlines()[1:2]]
        if path == "academy-library-legacy.html":
            title, topics = "مبادی العربیة و منابع قدیمی عربی", []
        rows.append({"subject": subject, "book": book, "title": title, "path": path, "topics": topics})

(ROOT / "study-catalog.json").write_text(
    json.dumps(rows, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8"
)
