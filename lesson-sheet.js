import {material} from './study-material.js';
import {lessonSelection, renderSheet} from './lesson-tools.js';

const container = document.getElementById('sheet');
const button = document.getElementById('print-sheet');
const params = new URLSearchParams(location.search);
const path = params.get('source');
const chapter = params.get('chapter') ?? '';
const level = Number(params.get('level') ?? 0);

try {
  const response = await fetch('study-catalog.json');
  if (!response.ok) throw new Error('Catalog unavailable');
  const items = await response.json();
  const item = items.find(entry => entry.path === path);
  if (!item || ![0, 1, 2].includes(level) || (chapter !== '' && !/^\d+$/.test(chapter))) {
    throw new Error('Unknown lesson');
  }
  const selected = lessonSelection(await material(item), chapter, level);
  if (!selected.length) throw new Error('No rows');
  document.title = item.title + ' | برگهٔ آموزشی';
  container.replaceChildren();
  renderSheet(item, selected, chapter, level, container);
  button.disabled = false;
  button.onclick = () => window.print();
} catch {
  container.textContent = 'برگهٔ آموزشی بارگذاری نشد. منبع و سطح را دوباره از درس‌نامه انتخاب کنید.';
}
