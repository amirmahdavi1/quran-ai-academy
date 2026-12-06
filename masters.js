import {lessons, subjects} from './masters-lessons.js';
import {recordings} from './masters-recordings.js';
import {motionLessons} from './masters-motion.js';
import {createNarrator} from './lesson-tools.js';

const byId = id => document.getElementById(id);
const engine = globalThis.AcademyLearning.create(localStorage);
const numeral = new Intl.NumberFormat('fa-IR');
const views = {notes:'جزوهٔ امتحانی', cards:'فلش‌کارت', questions:'نمونه‌سؤال', audio:'آموزش صوتی', motion:'موشن‌گرافی'};
const validLesson = id => lessons.find(lesson => lesson.id === id);
let state = readLocation();

function create(tag, label, className) {
  const node = document.createElement(tag);
  if (label) node.textContent = label;
  if (className) node.className = className;
  return node;
}

function readLocation() {
  const params = new URLSearchParams(location.search);
  const requested = validLesson(params.get('topic'));
  const group = Object.hasOwn(subjects, params.get('subject')) ? params.get('subject') : 'quran';
  return {
    lesson: requested ?? lessons.find(lesson => lesson.subject === group),
    view: Object.hasOwn(views, params.get('view')) ? params.get('view') : 'notes',
  };
}

function viewUrl(lesson, view) {
  return 'masters.html?' + new URLSearchParams({topic: lesson.id, view});
}

function route(label, lesson, view, active, target) {
  const link = create('a', label);
  link.href = viewUrl(lesson, view);
  if (active) link.setAttribute('aria-current', 'page');
  link.onclick = event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (lesson !== state.lesson || view !== state.view) {
      history.pushState(null, '', link.href);
      state = {lesson, view};
      render();
    }
    document.querySelector(target)?.focus({preventScroll: true});
    if (target !== '#views [aria-current]' && window.matchMedia('(max-width: 820px)').matches) {
      byId('study').scrollIntoView({block: 'start'});
      byId('study').focus({preventScroll: true});
    }
  };
  return link;
}

function updateProgress(lesson) {
  const entries = engine.state().cards;
  const reviewed = lesson.cards.filter((_, i) => entries[lesson.subject + ':' + cardId(lesson, i)]).length;
  byId('progress').textContent = numeral.format(reviewed) + ' از ' +
    numeral.format(lesson.cards.length) + ' کارت این مبحث مرور شده · ذخیره در همین مرورگر';
}

function cardId(lesson, index) {
  return 'masters:' + lesson.id + ':' + index;
}

function notes(panel, lesson) {
  panel.append(create('h3', 'نکته‌های امتحانی'));
  const list = create('ol', '', 'points');
  for (const point of lesson.points) list.append(create('li', point));
  panel.append(list);
  for (const [heading, text, kind] of [
    ['مثال حل‌شده', lesson.example, 'example'],
    ['دام امتحانی', lesson.trap, 'trap'],
  ]) {
    const box = create('section', '', 'callout ' + kind);
    box.append(create('h3', heading), create('p', text));
    panel.append(box);
  }
}

function cards(panel, lesson, index = 0, focus = false) {
  const [question, answer] = lesson.cards[index];
  const view = create('section', '', 'flashcard');
  view.append(create('p', 'کارت ' + numeral.format(index + 1) + ' از ' + numeral.format(lesson.cards.length), 'counter'));
  view.append(create('h3', question));
  const response = create('p', answer, 'answer');
  response.hidden = true;
  response.tabIndex = -1;
  const reveal = create('button', 'نمایش پاسخ', 'solid');
  const review = create('div', '', 'row');
  review.hidden = true;
  const status = create('p');
  status.setAttribute('role', 'status');
  reveal.onclick = () => {
    response.hidden = review.hidden = false;
    reveal.hidden = true;
    response.focus();
  };
  for (const [label, known] of [['دوباره بخوانم', false], ['بلد بودم', true]]) {
    const button = create('button', label);
    button.onclick = () => {
      try {
        engine.review(lesson.subject, cardId(lesson, index), known);
      } catch {
        status.textContent = 'ذخیرهٔ مرور انجام نشد. دوباره امتحان کنید.';
        return;
      }
      updateProgress(lesson);
      cards(panel, lesson, (index + 1) % lesson.cards.length, true);
    };
    review.append(button);
  }
  const next = create('button', 'کارت بعدی');
  next.onclick = () => cards(panel, lesson, (index + 1) % lesson.cards.length, true);
  const actions = create('div', '', 'row');
  actions.append(reveal, next);
  view.append(response, actions, review, status);
  panel.replaceChildren(view);
  if (focus) reveal.focus();
}

function questions(panel, lesson) {
  const status = create('p', 'پاسخ‌های تمرینی فقط در همین مرورگر ذخیره می‌شوند.');
  status.setAttribute('role', 'status');
  panel.append(create('h3', 'سؤال‌های تألیفی با پاسخ تشریحی'), status);
  for (const [i, [prompt, answer]] of lesson.questions.entries()) {
    const item = create('section', '', 'exam-item');
    const label = create('label', numeral.format(i + 1) + '٫ ' + prompt);
    const draft = create('textarea');
    draft.rows = 3;
    draft.placeholder = 'پاسخ خودت را اینجا بنویس';
    // Include the prompt so editing or reordering questions never attaches a draft to a different question.
    const key = 'academy.masters.draft.v1:' + lesson.id + ':' + prompt;
    try {
      draft.value = localStorage.getItem(key) ?? '';
    } catch {
      status.textContent = 'ذخیرهٔ پاسخ در این مرورگر در دسترس نیست.';
    }
    draft.addEventListener('input', () => {
      try {
        if (draft.value) localStorage.setItem(key, draft.value);
        else localStorage.removeItem(key);
        status.textContent = 'پاسخ‌های تمرینی فقط در همین مرورگر ذخیره می‌شوند.';
      } catch {
        status.textContent = 'آخرین تغییر پاسخ ذخیره نشد. قبل از خروج آن را کپی کن.';
      }
    });
    label.append(draft);
    const solution = create('details');
    solution.append(create('summary', 'دیدن پاسخ تشریحی'), create('p', answer));
    item.append(label, solution);
    panel.append(item);
  }
}

function audio(panel, lesson) {
  const recording = lesson.narration
    ? {script: lesson.narration, file: 'masters-audio/' + lesson.id + '.mp3'}
    : recordings[lesson.subject];
  panel.append(create('h3', 'تدریس صوتی ' + subjects[lesson.subject].name));
  const topics = lesson.narration ? [lesson] : lessons.filter(item =>
    item.subject === lesson.subject && !item.narration);
  panel.append(create('p', topics.map(item => item.title).join(' و ')));
  if (recording.file) {
    const player = create('audio');
    player.controls = true;
    player.preload = 'none';
    player.src = recording.file;
    stopMedia = () => player.pause();
    const download = create('a', 'دانلود فایل MP3', 'download');
    download.href = recording.file;
    download.download = '';
    const error = create('p', 'پخش فایل صوتی ممکن نشد. دانلود یا متن تدریس را امتحان کنید.');
    error.hidden = true;
    error.setAttribute('role', 'status');
    player.addEventListener('error', () => { error.hidden = false; });
    player.addEventListener('playing', () => { error.hidden = true; });
    panel.append(player, download, error);
  } else {
    const play = create('button', 'خواندن با صدای دستگاه', 'solid');
    const pause = create('button', 'مکث');
    const stop = create('button', 'توقف');
    const controls = create('div', '', 'row');
    const status = create('p', 'پخش به صدای فارسی نصب‌شده در دستگاه بستگی دارد.');
    status.setAttribute('role', 'status');
    const narrator = createNarrator(status, play, pause, stop);
    stopMedia = narrator.reset;
    play.textContent = 'خواندن با صدای دستگاه';
    play.onclick = () => narrator.play(recording.script);
    controls.append(play, pause, stop);
    panel.append(controls, status);
  }
  const script = create('details', '', 'transcript');
  script.append(create('summary', 'متن تدریس'), create('p', recording.script));
  panel.append(script);
}

function motion(panel, lesson) {
  const film = motionLessons[lesson.id];
  if (!film?.video) {
    panel.append(create('h3', 'موشن‌گرافی ' + lesson.title), create('p', 'فایل موشن این مبحث هنوز در دسترس نیست. از جزوه یا آموزش صوتی استفاده کنید.'));
    return;
  }
  const duration = numeral.format(Math.floor(film.duration / 60)) + ':' +
    new Intl.NumberFormat('fa-IR', {minimumIntegerDigits: 2}).format(film.duration % 60);
  const figure = create('figure', '', 'motion-figure');
  const player = create('video');
  player.controls = true;
  player.playsInline = true;
  player.preload = 'none';
  player.width = 540;
  player.height = 960;
  player.poster = film.poster;
  player.src = film.video + (film.start ? '#t=' + film.start : '');
  player.setAttribute('aria-label', 'موشن‌گرافی ' + lesson.title);
  stopMedia = () => player.pause();

  const info = create('figcaption');
  info.append(create('h3', 'موشن‌گرافی ' + lesson.title));
  const paired = lessons.find(item => item.id !== lesson.id && motionLessons[item.id]?.video === film.video);
  const note = paired ? 'این ویدئو مبحث «' + paired.title + '» را هم پوشش می‌دهد.' : '';
  info.append(create('p', 'ویدئوی عمودی · ' + duration + ' · گویندگی فارسی'));
  if (note) info.append(create('p', note));

  const download = create('a', 'دانلود MP4', 'download');
  download.href = film.video;
  download.download = '';
  info.append(download);
  const transcript = create('details', '', 'transcript');
  transcript.append(create('summary', 'متن گویندگی'),
    create('p', lesson.narration ?? recordings[lesson.subject].script));
  info.append(transcript);
  const error = create('p', 'پخش در این مرورگر ممکن نشد. از پیوند دانلود استفاده کن.');
  error.hidden = true;
  error.setAttribute('role', 'status');
  player.addEventListener('error', () => { error.hidden = false; });
  info.append(error);
  figure.append(player, info);
  panel.append(figure);
}

let stopMedia;
function render() {
  stopMedia?.();
  stopMedia = undefined;
  const {lesson, view} = state;
  const subject = subjects[lesson.subject];
  document.documentElement.style.setProperty('--topic', subject.color);
  byId('subjects').replaceChildren(...Object.entries(subjects).map(([id, item]) => {
    const active = id === lesson.subject;
    const first = active ? lesson : lessons.find(topic => topic.subject === id);
    const link = route(item.name, first, view, active, '#subjects [aria-current]');
    const mark = create('span', item.mark);
    mark.setAttribute('aria-hidden', 'true');
    link.prepend(mark);
    return link;
  }));
  const chapters = byId('chapters');
  chapters.replaceChildren(create('h3', 'فصل‌های مرور'));
  for (const topic of lessons.filter(item => item.subject === lesson.subject)) {
    const link = route(topic.title, topic, view, lesson.id === topic.id, '#chapters [aria-current]');
    link.prepend(create('small', topic.chapter));
    chapters.append(link);
  }
  byId('breadcrumb').textContent = [subject.name, lesson.book, lesson.chapter].join('  /  ');
  byId('topic-title').textContent = lesson.title;
  byId('views').replaceChildren(...Object.entries(views).map(([id, label]) =>
    route(label, lesson, id, id === view, '#views [aria-current]')));
  const booklet = 'subject-notes/' + lesson.subject + '.pdf';
  byId('subject-notes').href = booklet;
  byId('download-subject-notes').href = booklet;
  byId('subject-notes').textContent = 'جزوهٔ مصور ' + subject.name + ' · ۱۰ صفحه';
  byId('source-link').href = lesson.source;
  byId('bank-link').href = 'academy-bank.html?subject=' + lesson.subject + '#quiz-section';
  const panel = byId('panel');
  panel.replaceChildren();
  ({notes, cards, questions, audio, motion})[view](panel, lesson);
  updateProgress(lesson);
}
window.addEventListener('popstate', () => { state = readLocation(); render(); });
render();
