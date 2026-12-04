import {createHash} from 'node:crypto';
import {readFileSync, realpathSync, statSync} from 'node:fs';
import {resolve, sep} from 'node:path';
import {runInNewContext} from 'node:vm';
import {DOMParser} from 'linkedom';

export const tidy = (text = '') => text.replace(/\s+/gu, ' ').trim();
const textOf = node => tidy(node?.textContent);
export const normalize = text => tidy(text.normalize('NFKC').toLowerCase()
  .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\p{M}ـ]/gu, '')
  .replace(/[^\p{L}\p{N}]+/gu, ' '));
const hash = text => createHash('sha256').update(text).digest('hex').slice(0, 20);
const practice = /^(?:[۰-۹\d]+\s*)?(?:فلش|کارت|آزمون|تست|بانک|تمرین|سؤال(?:‌های)? تمرینی|پاسخ|منبع و محدوده|پیمایش|فهرست|پیوند|راهنمای)/u;
const bookAliases = {
  'البیان · خویی': 'البیان · نسخ',
  'الاتقان · سیوطی': 'الاتقان',
  'مبادی العربیة و مکمل نحو': 'مبادی العربیة',
  'خلاصهٔ صرف': 'خلاصه صرف',
  'درسنامهٔ فهم حدیث · مسعودی': 'فهم حدیث · مسعودی',
  'فن ترجمهٔ انگلیسی': 'فن ترجمه انگلیسی',
};
const mediaExtensions = {video: '.mp4', audio: '.mp3', pdf: '.pdf'};

export function localFile(root, path) {
  try {
    const file = realpathSync(resolve(root, path));
    if (file.startsWith(root + sep) && statSync(file).isFile()) return file;
  } catch (error) {
    if (!['ENOENT', 'ENOTDIR'].includes(error.code)) throw error;
  }
}

function loadBankParser(read) {
  const script = read('academy-bank.js');
  const start = script.indexOf('const clean=');
  const end = script.indexOf('function next()', start);
  if (start < 0 || end < 0) throw new Error('ساختار موتور بانک آکادمی عوض شده است.');
  const context = {window: {}, DOMParser: class { parseFromString(html) { return indexHtml(html); } }};
  runInNewContext(read('itqan-package-parser.js'), context);
  return runInNewContext(script.slice(start, end) + '\n({parse, readArray})', context);
}

function importDataScript(read, path, names) {
  const script = read(path).replace(/^export const /gm, 'const ');
  return runInNewContext(script + '\n({' + names.join(',') + '})', {}, {timeout: 1000});
}

function indexHtml(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  Object.defineProperty(doc, 'scripts', {get: () => doc.querySelectorAll('script')});
  return doc;
}

function headingSections(container, fromHeading) {
  const sections = [];
  const cards = new Set(), prompts = new Set(), written = [];
  let active, headingTitle;
  for (const node of container.querySelectorAll('h2,h3,h4,p,li,blockquote,table,details,legend')) {
    if (node.closest('nav,footer')) continue;
    if (node.tagName === 'LEGEND') {
      const prompt = textOf(node);
      const form = node.closest('form')?.id;
      (active?.prompts || prompts).add(form?.startsWith('practice') ? form + ':' + prompt : prompt);
      continue;
    }
    if (node.tagName === 'DETAILS' && !node.closest('fieldset,form')) {
      const front = textOf(node.querySelector('summary'));
      if (/تمرین|تشریحی/u.test(headingTitle || '') && front) {
        const copy = node.cloneNode(true);
        copy.querySelector('summary')?.remove();
        if (textOf(copy)) written.push([front, textOf(copy)]);
      } else {
        (active?.fronts || cards).add(front);
      }
      continue;
    }
    if (node.closest('form,fieldset,details')) continue;
    if (/^H[234]$/u.test(node.tagName)) {
      const title = textOf(node);
      headingTitle = title;
      const metadata = node.tagName === 'H4' && /^(?:PDF|صفحهٔ)/u.test(title);
      if (metadata) continue;
      const anchor = node.id || node.parentElement?.closest('[id]')?.id;
      const isLesson = /^unit-\d+$/u.test(anchor || '') || !practice.test(title);
      active = node !== fromHeading && title && isLesson
        ? {title, anchor, parts: [], fronts: new Set(), prompts: new Set()} : null;
      if (active) sections.push(active);
    } else if (active && !node.parentElement?.closest('p,li,blockquote,table')) {
      const content = textOf(node);
      if (content) active.parts.push(content);
    }
  }
  return {
    sections: sections.map(({parts, ...item}) => ({...item, body: parts.join('\n').slice(0, 10000)})),
    fronts: cards, prompts, written,
  };
}

function collectHtmlChapters(doc, row) {
  const main = doc.querySelector('main') || doc.body;
  const versions = [...main.querySelectorAll('section[id],article[id]')]
    .filter(node => /^v\d+$/u.test(node.id) && node.querySelector('h2,h3'));
  const vocabulary = row.book === 'واژگان انگلیسی RMS' ? [...main.querySelectorAll('section')].filter(node =>
    node.querySelector(':scope > h2') && node.querySelector('article[id^="word-"]')) : [];
  const hasChapters = versions.length || vocabulary.length;
  const containers = versions.length ? versions : vocabulary.length ? vocabulary : [main];
  return containers.map(container => {
    const header = hasChapters ? container.querySelector('h2,h3') : main.querySelector('h1') || doc.querySelector('h1');
    const title = textOf(header) || row.title;
    const structure = headingSections(container, header);
    const paragraphs = [...container.querySelectorAll('p,li')].filter(node =>
      !node.closest('details,fieldset,nav,form,footer')).map(textOf);
    return {
      title, ...structure, anchor: container.id || header?.id,
      body: paragraphs.filter(Boolean).join('\n').slice(0, 12000),
    };
  });
}

function collectMarkdown(raw, row) {
  const sections = raw.split(/^#{2,4}[ \t]+/mu).slice(1)
    .map(part => {
      const [title, ...lines] = part.split(/\r?\n/u);
      return {title: tidy(title), body: lines.join('\n').trim().slice(0, 10000)};
    })
    .filter(item => !practice.test(item.title));
  return [{title: row.title, sections, body: sections.map(item => item.body).join('\n').slice(0, 12000)}];
}

function archiveQuestions(doc, readArray) {
  const keys = new Map([...doc.scripts].flatMap(script => {
    const form = script.textContent.match(/getElementById\(['"](practice\d*)['"]\)/u)?.[1];
    const answers = readArray(script.textContent, 'key');
    return form && answers ? [[form, answers]] : [];
  }));
  return [...doc.querySelectorAll('form[id] fieldset')].flatMap(field => {
    const form = field.closest('form').id;
    const index = field.querySelector('input[type="radio"]')?.name.match(/^q(\d+)$/u)?.[1];
    const answer = keys.get(form)?.[Number(index)];
    const prompt = textOf(field.querySelector('legend'));
    const opts = [...field.querySelectorAll('label')].flatMap(label => {
      const radio = label.querySelector('input[type="radio"]');
      return radio ? [{text: textOf(label), value: radio.value}] : [];
    });
    if (!prompt || !Number.isInteger(answer) || opts.length < 2 ||
        opts.filter(option => option.value === String(answer)).length !== 1) return [];
    const detail = field.querySelector('details')?.cloneNode(true);
    detail?.querySelector('summary')?.remove();
    const explanation = textOf(detail).replace(/^\d+\s*[—–-]\s*/u, '');
    return [{id: form + ':' + index, form, prompt, opts, key: String(answer), explanation}];
  });
}

export function buildCatalog(directory) {
  const root = realpathSync(directory);
  const read = path => readFileSync(resolve(root, path), 'utf8');
  const {parse, readArray} = loadBankParser(read);
  const {subjects, lessons} = importDataScript(read, 'masters-lessons.js', ['subjects', 'lessons']);
  const {motionLessons} = importDataScript(read, 'masters-motion.js', ['motionLessons']);
  const rows = JSON.parse(read('study-catalog.json'));
  if (localFile(root, 'exam-1405.html')) {
    subjects.exam = {name: 'آزمون جامع'};
    rows.push({subject: 'exam', book: 'تمرین و تحلیل کنکور ارشد ۱۴۰۵', path: 'exam-1405.html',
      title: 'آزمون ارشد ۱۴۰۵'});
  }
  const entries = new Map(), chapters = new Map(), books = new Map();
  let cardsTotal = 0, questionsTotal = 0;

  function add(row, chapterTitle, chapterKey, title, sourcePath, item = {}) {
    const book = bookAliases[row.book] || row.book;
    const bookId = hash(row.subject + '/' + book);
    const chapterId = hash(bookId + '/' + chapterKey);
    const id = hash(chapterId + '/' + (item.key || title));
    const entry = {
      id, bookId, chapterId, subject: row.subject, book, chapter: chapterTitle, title, sourcePath,
      anchor: item.anchor, text: item.body || '', cards: item.cards || [], questions: item.questions || [],
      written: item.written || [], media: item.media || {},
    };
    if (entries.has(id)) throw new Error('شناسهٔ تکراری در فهرست مطالعه.');
    entries.set(id, entry);
    if (!books.has(bookId)) books.set(bookId, {id: bookId, subject: row.subject, title: book});
    if (!chapters.has(chapterId)) chapters.set(chapterId, {id: chapterId, bookId, title: chapterTitle});
    cardsTotal += entry.cards.length;
    questionsTotal += entry.questions.length;
    entry.search = normalize([title, chapterTitle, book, subjects[row.subject]?.name || row.subject].join(' '));
    entry.path = [subjects[row.subject]?.name || row.subject, book, chapterTitle, title].join(' ← ');
    return entry;
  }

  const mediaSections = new Map();
  for (const path of ['itqan-media.html', 'itqan-type48-media.html']) {
    const doc = indexHtml(read(path));
    for (const section of doc.querySelectorAll('section[id]')) {
      const video = section.querySelector('video[src]')?.getAttribute('src');
      const audio = section.querySelector('audio[src]')?.getAttribute('src');
      if (!video || !audio) continue;
      const title = textOf(section.querySelector('h1,h2,h3')) || section.getAttribute('aria-label');
      const textLink = [...section.querySelectorAll('a[href]')].map(link => link.getAttribute('href'))
        .find(link => /^itqan-v407\.html#unit-/u.test(link));
      const pdf = section.id === 'naskh'
        ? [...section.querySelectorAll('a[href]')].find(link => link.getAttribute('href') === 'itqan-media/naskh-notes.pdf')?.getAttribute('href')
        : undefined;
      const media = {video, audio, ...(pdf && {pdf})};
      const item = {title, path, anchor: section.id, media,
        body: [...section.querySelectorAll('details p')].map(textOf).join('\n') || textOf(section.querySelector('p'))};
      mediaSections.set(textLink?.split('#')[1] || path + '#' + section.id, item);
    }
  }

  for (const row of rows) {
    const raw = read(row.path);
    const isHtml = row.path.endsWith('.html');
    const doc = isHtml ? indexHtml(raw) : null;
    const groups = doc ? collectHtmlChapters(doc, row) : collectMarkdown(raw, row);
    // The site bank already knows the legacy keys and the Markdown formats.
    const bank = parse(raw, row.path, row.subject);
    if (row.subject === 'exam') bank.questions = archiveQuestions(doc, readArray);
    for (const [groupIndex, group] of groups.entries()) {
      const chapterKey = row.path + '#' + (group.anchor || groupIndex);
      const naskh = row.path === 'itqan-v407.html';
      const chapterTitle = naskh ? 'ناسخ و منسوخ' : group.title;
      const version = Number(group.anchor?.match(/^v(\d+)$/u)?.[1]);
      const bookRow = row.path === 'hadith-sciences.html' && version >= 277 && version <= 298
        ? {...row, book: 'تاریخ حدیث · معارف'} : row;
      const claimedCards = new Set();
      const claimedQuestions = new Set();
      const sectionBank = group.sections.map(section => {
        const cards = bank.cards.filter(card => section.fronts?.has(tidy(card.front)) && !claimedCards.has(card.id));
        const questions = bank.questions.filter(question => section.prompts?.has(question.form ? question.form + ':' + tidy(question.prompt) : tidy(question.prompt)) && !claimedQuestions.has(question.id));
        cards.forEach(card => claimedCards.add(card.id));
        questions.forEach(question => claimedQuestions.add(question.id));
        return {cards, questions};
      });
      const writtenFronts = new Set((group.written || []).map(([front]) => front));
      const cards = bank.cards.filter(card => !claimedCards.has(card.id) && !writtenFronts.has(tidy(card.front)) &&
        (groups.length === 1 || group.fronts.has(tidy(card.front))));
      const questions = bank.questions.filter(question => !claimedQuestions.has(question.id) &&
        (groups.length === 1 || group.prompts.has(question.form ? question.form + ':' + tidy(question.prompt) : tidy(question.prompt)) ||
          (row.subject === 'exam' && question.form === ('practice' + (version === 304 ? '' : version)))));
      const intro = naskh && mediaSections.get('itqan-media.html#naskh');
      if (!group.sections.length || cards.length || questions.length || intro || group.written?.length) {
        add(bookRow, chapterTitle, chapterKey, naskh ? 'ناسخ و منسوخ | معرفی و تمرین' :
          group.sections.length ? 'مرور و تمرین فصل' : chapterTitle, row.path, {
          key: 'overview', body: group.body, anchor: group.anchor, cards, questions, written: group.written, media: intro?.media,
        });
      }
      const occurrences = new Map();
      for (const [index, section] of group.sections.entries()) {
        const media = naskh && mediaSections.get(section.anchor)?.media;
        const repeat = occurrences.get(section.title) || 0;
        occurrences.set(section.title, repeat + 1);
        add(bookRow, chapterTitle, chapterKey, section.title, row.path, {
          ...section, ...sectionBank[index], key: (section.anchor || section.title) + '#' + section.title + '#' + repeat, media,
        });
      }
    }
  }

  for (const item of mediaSections.values()) {
    if (item.path !== 'itqan-type48-media.html') continue;
    add({subject: 'quran', book: 'الاتقان'}, 'مشکل قرآن و اختلاف ظاهری | مرور صوتی‌تصویری', 'itqan-type48-media',
      item.title, item.path, {...item, key: item.anchor});
  }
  for (const lesson of lessons) {
    const motion = motionLessons[lesson.id];
    const dedicated = motion && Object.values(motionLessons).filter(item => item.video === motion.video).length === 1;
    add(lesson, lesson.chapter, 'masters:' + lesson.chapter, lesson.title, lesson.source, {
      key: lesson.id, body: [...lesson.points, lesson.example, lesson.trap].filter(Boolean).join('\n'),
      cards: lesson.cards.map(([front, back]) => ({front, back})),
      written: lesson.questions, media: dedicated ? {video: motion.video} : {},
    });
  }

  const reviewBook = 'مرور موضوعی آکادمی';
  for (const [subject, {name}] of Object.entries(subjects)) {
    if (subject === 'exam') continue;
    const row = {subject, book: reviewBook};
    const topicLessons = lessons.filter(lesson => lesson.subject === subject);
    const shared = Object.entries(Object.groupBy(topicLessons.filter(lesson => motionLessons[lesson.id]),
      lesson => motionLessons[lesson.id].video)).find(([, pair]) => pair.length > 1);
    add(row, 'جزوهٔ منتخب ' + name, 'masters:booklet', 'جزوهٔ تصویری مرور ' + name, 'masters.html', {
      key: 'booklet', media: {pdf: 'subject-notes/' + subject + '.pdf'},
    });
    if (shared) {
      const [video, pair] = shared;
      add(row, 'مرور چندمبحثی ' + name, 'masters:shared-motion', pair.map(lesson => lesson.chapter).join(' و '),
        'masters.html', {key: 'motion', media: {video}});
    }
  }

  for (const entry of entries.values()) {
    for (const kind of Object.keys(entry.media)) {
      if (!entry.media[kind].endsWith(mediaExtensions[kind]) || !localFile(root, entry.media[kind])) delete entry.media[kind];
    }
  }
  for (const {subject} of entries.values()) subjects[subject] ||= {name: subject};
  return {root, subjects, entries, chapters, books, cardsTotal, questionsTotal};
}
