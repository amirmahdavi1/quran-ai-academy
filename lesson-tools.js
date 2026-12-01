import {sourceUrl} from './study-material.js';

export const levels = ['مقدماتی', 'متوسط', 'پیشرفته'];
const guides = {
  quran: ['علوم قرآنی', 'استاد رفیعی', '👨🏻‍🏫', 'تعریف‌ها و معیارها را کنار هم مرور کن.', '#155e50'],
  tafsir: ['تفسیر', 'استاد حکیمی', '👩🏻‍🏫', 'آیه، واژه و دیدگاه مفسر را با هم بخوان.', '#5b3d78'],
  arabic: ['عربی', 'استاد ادیب', '👨🏽‍🏫', 'قاعده را با یک شاهد از درس تمرین کن.', '#8d5120'],
  hadith: ['حدیث', 'استاد محدّثی', '👨🏼‍🏫', 'اصطلاح، سند و نتیجهٔ بررسی را جداگانه مرور کن.', '#255578'],
  english: ['انگلیسی', 'استاد فرهادی', '👩🏽‍🏫', 'معنا و کاربرد را در متن تمرین کن.', '#813e59'],
};

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function guideCard(subject) {
  const [label, name, portrait, tip, color] = guides[subject];
  const card = element('aside', '', 'lesson-guide');
  card.style.setProperty('--guide-color', color);
  const face = element('span', portrait, 'guide-portrait');
  face.setAttribute('aria-hidden', 'true');
  const copy = element('div');
  copy.append(element('strong', name), element('p', label + ' · ' + tip));
  card.append(face, copy);
  return card;
}

export function lessonSelection(units, chapter, level) {
  return units.flatMap((unit, index) => {
    if (chapter !== '' && index !== Number(chapter)) return [];
    const rows = unit.rows.filter(row => row.level === null || row.level === level);
    return rows.length ? [{unit, index, rows}] : [];
  });
}

function shortText(text) {
  const line = text.replace(/\s+/g, ' ').trim();
  if (line.length <= 110) return line;
  return line.slice(0, 110).replace(/\s+\S*$/, '') + '…';
}

export function lessonMap(item, selected, chapter, choose) {
  const root = element('div', '', 'lesson-map');
  root.append(element('p', chapter === '' ? item.title : selected[0].unit.title, 'map-root'));
  const branches = element('ul', '', 'map-branches');
  if (chapter === '') {
    for (const {unit, index} of selected) {
      const branch = element('li');
      const node = element(choose ? 'button' : 'span', unit.title);
      if (choose) {
        node.type = 'button';
        node.onclick = () => choose(index);
      }
      branch.append(node);
      branches.append(branch);
    }
  } else {
    for (const {text} of selected[0].rows) {
      branches.append(element('li', shortText(text)));
    }
  }
  root.append(branches);
  return root;
}

export function renderSheet(item, selected, chapter, level, container) {
  container.append(guideCard(item.subject), element('h1', item.title),
    element('p', [item.book, levels[level]].join(' · '), 'muted'));
  const mapTitle = element('h2', 'نمودار درس');
  container.append(mapTitle, lessonMap(item, selected, chapter));
  for (const {unit, rows} of selected) {
    const section = element('section', '', 'sheet-topic');
    section.append(element('h2', unit.title));
    for (const row of rows) section.append(element('p', row.text));
    const source = element('a', 'متن اصلی این بخش');
    source.href = sourceUrl(item, unit);
    section.append(source);
    container.append(section);
  }
}

export function createNarrator(status, play, pause, stop) {
  const synth = globalThis.speechSynthesis;
  let generation = 0;
  let current;
  let paused = false;
  let running = false;
  function controls() {
    pause.disabled = stop.disabled = !running;
    pause.textContent = paused ? 'ادامهٔ پخش' : 'مکث';
    play.textContent = running ? 'پخش از ابتدا' : 'پخش صوتی';
  }
  function reset(message = '') {
    generation++;
    if (running) synth.cancel();
    current = undefined;
    running = paused = false;
    status.textContent = message;
    controls();
  }
  pause.onclick = () => {
    if (!running) return;
    if (paused) synth.resume();
    else synth.pause();
    paused = !paused;
    controls();
    status.textContent = paused ? 'پخش موقتاً متوقف شد.' : 'در حال خواندن متن درس…';
  };
  stop.onclick = () => reset('پخش متوقف شد.');
  controls();
  return {
    reset,
    play(text) {
      reset();
      if (!synth || !globalThis.SpeechSynthesisUtterance) {
        status.textContent = 'این مرورگر از خواندن صوتی پشتیبانی نمی‌کند.';
        return;
      }
      const token = generation;
      const voice = synth.getVoices().find(option => /^fa(?:[-_]|$)/i.test(option.lang));
      const chunks = text.match(/.{1,220}(?:\s|$)|\S{1,220}/gu) ?? [];
      if (!chunks.length) return;
      running = true;
      controls();
      status.textContent = 'در حال خواندن متن درس…';
      function next(index) {
        if (generation !== token) return;
        if (!chunks[index]) {
          reset('پخش به پایان رسید.');
          return;
        }
        const utterance = new SpeechSynthesisUtterance(chunks[index].trim());
        current = utterance;
        current.lang = 'fa-IR';
        current.rate = 0.92;
        if (voice) current.voice = voice;
        current.onend = () => next(index + 1);
        current.onerror = () => {
          if (generation === token) reset('صدای فارسی در این دستگاه در دسترس نیست. تنظیمات گفتار دستگاه را بررسی کنید.');
        };
        synth.speak(current);
      }
      next(0);
    },
  };
}
