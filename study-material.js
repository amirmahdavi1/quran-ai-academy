const LEVEL = /^(?:سطح\s+)?(پایه|ساده|مقدماتی|متوسط|میانی|پیشرفته|تخصصی)(?=\s|[:：—–-]|$)/;
const HEADING = 'h1,h2,h3,h4,h5';
const BODY = 'p,li,dd,blockquote,pre';
const CARD = /^فلش[‌ -]?کارت\s*[:：—–-]\s*/;
const EXAMPLE = /(?:^|[.!؟:\s])(?:مثال|نمونه|شاهد)(?=\s|[:：])/;
const exercise = /فلش[‌ -]?کارت|بانک تست|آزمون|تمرین|کنترل کیفیت/;
const tidy = value => value.replace(/\s+/g, ' ').trim();

export function normalize(value) {
  return value.normalize('NFKC').toLowerCase()
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/\p{M}/gu, '')
    .replace(/[۰-۹٠-٩]/g, d => String((d.charCodeAt(0) & 15)))
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function levelOf(text) {
  const label = text.match(LEVEL)?.[1];
  if (!label) return null;
  if (['پایه', 'ساده', 'مقدماتی'].includes(label)) return 0;
  return ['میانی', 'متوسط'].includes(label) ? 1 : 2;
}

function markdownUnits(raw, title) {
  const units = [];
  let section;
  for (const line of raw.split('\n').slice(1)) {
    const heading = line.match(/^#{2,5}\s+(.+)/);
    if (heading) {
      const name = heading[1].trim();
      section = exercise.test(name) ? null : {title: name, rows: []};
      if (section) units.push(section);
    } else if (line.trim()) {
      if (section === undefined) {
        section = {title, rows: []};
        units.push(section);
      }
      if (section) {
        const text = line.replace(/^\s*(?:[-*]\s+|[۰-۹٠-٩0-9]+[.)،]\s*)|\*\*/g, '').trim();
        section.rows.push({text, level: levelOf(text) ?? levelOf(section.title), example: EXAMPLE.test(text)});
      }
    }
  }
  return units;
}

function htmlUnits(raw, title) {
  const doc = new DOMParser().parseFromString(raw, 'text/html');
  const units = [];
  let unit = {title, rows: []};
  units.push(unit);
  let level = null;
  let skip = false;
  for (const node of doc.querySelectorAll(HEADING + ',' + BODY + ',summary')) {
    if (node.closest('nav,aside,footer,form,fieldset,template,[hidden]') ||
        node.parentElement.closest('li,blockquote,dd')) continue;
    const detail = node.closest('details');
    const text = tidy(node.textContent);
    if (!text) continue;
    if (node.matches('summary')) {
      if (!skip && detail && CARD.test(text)) {
        const front = text.replace(CARD, '');
        const copy = detail.cloneNode(true);
        copy.querySelector(':scope > summary')?.remove();
        const back = tidy(copy.textContent);
        if (front && back) (unit.cards ??= []).push({front, back});
      }
      continue;
    }
    const detailLevel = detail ? levelOf(tidy(detail.querySelector(':scope > summary')?.textContent ?? '')) : null;
    if (detail && detailLevel === null) continue;
    if (node.matches(HEADING)) {
      skip = exercise.test(text) && levelOf(text) === null;
      level = levelOf(text);
      unit = {title: text, anchor: node.closest('[id]')?.id, rows: []};
      if (!skip) units.push(unit);
    } else if (!skip) {
      const explicit = node.querySelector(':scope > b:first-child, :scope > strong:first-child');
      unit.rows.push({text, level: levelOf(explicit ? tidy(explicit.textContent) : text) ?? detailLevel ?? level, example: EXAMPLE.test(text)});
    }
  }
  return units;
}

const cache = new Map();
export async function material(item) {
  if (cache.has(item.path)) return cache.get(item.path);
  const response = await fetch(item.path);
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const raw = await response.text();
  const units = (item.path.endsWith('.md') ? markdownUnits(raw, item.title) : htmlUnits(raw, item.title))
    .filter(unit => unit.rows.length);
  if (cache.size >= 28) cache.delete(cache.keys().next().value);
  cache.set(item.path, units);
  return units;
}

export function sourceUrl(item, unit) {
  return item.path + (unit?.anchor ? '#' + encodeURIComponent(unit.anchor) : '');
}

export function bestPassages(units, item, terms, level) {
  return units.flatMap(unit => unit.rows.flatMap(row => {
    const body = normalize(row.text);
    const heading = normalize(unit.title);
    const hit = (text, word) => (' ' + text + ' ').includes(' ' + word + ' ');
    const matched = terms.filter(word => hit(body, word) || hit(heading, word));
    if (!matched.length) return [];
    const score = matched.reduce((total, word) => total + (hit(body, word) ? 3 : 0) + (hit(heading, word) ? 2 : 0), 0);
    return [{item, unit, row, score: score + (row.level === level ? 2 : 0) + (row.example ? 0.5 : 0), matches: matched.length}];
  }));
}
