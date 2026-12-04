import {randomBytes} from 'node:crypto';
import {normalize} from './catalog.mjs';
import {mediaAccess, relevantSections, TelegramError} from './services.mjs';

const button = (text, callback_data) => [{text: text.slice(0, 68), callback_data}];
const home = button('منوی اصلی', 'home');
const nav = (...rows) => [...rows, home];
const fa = value => String(value).replace(/[0-9]/g, index => '۰۱۲۳۴۵۶۷۸۹'[index]);
const labels = {video: 'موشن‌گرافی MP4', audio: 'ویس گفت‌وگویی MP3', pdf: 'جزوهٔ تصویری PDF'};
const teacherButtons = nav(button('ساده‌تر بگو', 'teacher:simple'), button('مثال دیگه بزن', 'teacher:example'),
  button('ازم سؤال بپرس', 'teacher:exercise'));
const pageSize = 8;
const pageNumber = value => Math.max(0, Number.parseInt(value, 10) || 0);

function pages(items, page, code, title = item => item.title) {
  const offset = page * pageSize;
  const rows = items.slice(offset, offset + pageSize).map(item => button(title(item), item.action));
  const pagination = [];
  if (page > 0) pagination.push(...button('قبلی', code + ':' + (page - 1)));
  if (offset + pageSize < items.length) pagination.push(...button('بعدی', code + ':' + (page + 1)));
  return pagination.length ? [...rows, pagination] : rows;
}

function chunks(text) {
  const parts = [];
  while (text.length > 3600) {
    const newline = text.lastIndexOf('\n', 3600);
    const boundary = newline > 1800 ? newline : 3600;
    const end = /[\uD800-\uDBFF]$/u.test(text.slice(0, boundary)) ? boundary - 1 : boundary;
    parts.push(text.slice(0, end));
    text = text.slice(end).trimStart();
  }
  if (text) parts.push(text);
  return parts;
}

function search(entries, query) {
  const tokens = normalize(query).split(' ').filter(Boolean);
  if (!tokens.length) return [];
  return entries.filter(entry => tokens.every(token => entry.search.includes(token))).sort((a, b) =>
    Number(normalize(b.title).includes(tokens.join(' '))) - Number(normalize(a.title).includes(tokens.join(' '))));
}

export function createBot({catalog, api, state, allow, permissions, preview, model}) {
  const {entries, chapters, books, subjects, root} = catalog;
  const allEntries = [...entries.values()];
  const telegramSources = new Set(permissions.telegramSources || []);
  const allowedText = entry => telegramSources.has(entry.sourcePath);
  const featureRows = mode => allEntries.filter(entry => allowedText(entry) && (mode === 'f'
    ? entry.cards.length : entry.questions.length || entry.written.length));
  const titleOf = ({title, chapter}) => title === 'مرور و تمرین فصل' ? chapter + ' | مرور و تمرین' : title;

  return async function handle(update) {
    const callback = update.callback_query;
    const message = callback ? callback.message : update.message;
    const actor = callback ? callback.from : message?.from;
    const user = String(actor?.id);
    const chat = message?.chat;
    if (chat?.type !== 'private' || String(chat.id) !== user || !allow.has(user)) return false;
    if (callback) await api.request('answerCallbackQuery', {callback_query_id: callback.id});
    const data = state.load(user);
    const save = () => state.save(user, data);
    const send = (text, rows = []) => api.send(chat.id, text, rows);
    const sendLong = async (text, rows) => {
      const parts = chunks(text);
      for (const [index, part] of parts.entries()) await send(part, index === parts.length - 1 ? rows : []);
    };
    const cmd = callback?.data || '';
    const [action, key, value] = cmd.split(':');

    function mainMenu() {
      delete data.input;
      save();
      return send('آکادمی قرآن | کنکور ارشد علوم قرآن و حدیث', [
        button('دروس', 'subjects'), button('جست‌وجو', 'search'), button('ادامهٔ مطالعه', 'resume'),
        button('فلش‌کارت', 'feature:f'), button('آزمون', 'feature:q'), button('پیشرفت من', 'progress'),
        button('از استاد بپرس', 'ask'),
      ]);
    }

    function section(entry) {
      if (!entry) return send('این بخش در نسخهٔ فعلی فهرست پیدا نشد.', nav(button('دروس', 'subjects')));
      data.last = entry.id;
      data.visited = {...data.visited, [entry.id]: true};
      save();
      const actions = Object.entries(labels).map(([kind, label]) => {
        const {state: availability} = mediaAccess(root, permissions, preview, entry, kind);
        const suffix = {missing: ' | آماده نیست', unapproved: ' | ارسال تأیید نشده', large: ' | لینک مجاز ندارد'}[availability] || '';
        return button(label + suffix, 'media:' + entry.id + ':' + kind);
      });
      if (allowedText(entry)) {
        if (entry.text) actions.push(button('متن درس', 'text:' + entry.id));
        if (entry.cards.length) actions.push(button('فلش‌کارت همین بخش', 'card:' + entry.id + ':0'));
        if (entry.questions.length) actions.push(button('آزمون همین بخش', 'quiz:' + entry.id));
        if (entry.written.length) actions.push(button('سؤال‌های تشریحی', 'written:' + entry.id + ':0'));
      }
      return send(entry.path, nav(...actions, button('بازگشت به فصل', 'chapter:' + entry.chapterId)));
    }

    function showQuestion() {
      const quiz = data.quiz;
      const entry = entries.get(quiz.entry);
      const question = entry?.questions[quiz.index];
      if (!question || !allowedText(entry)) return send('این سؤال در نسخهٔ فعلی در دسترس نیست.', nav());
      const mark = index => ['الف', 'ب', 'ج', 'د', 'هـ'][index] || fa(index + 1);
      const options = question.opts.map((option, index) => mark(index) + ') ' + option.text);
      return sendLong('سؤال ' + fa(quiz.index + 1) + ' از ' + fa(entry.questions.length) + '\n' +
        question.prompt + '\n\n' + options.join('\n'), nav(question.opts.flatMap((_, index) =>
          button(mark(index), 'answer:' + quiz.nonce + ':' + index))));
    }

    async function teacher(query, mode = 'answer') {
      if (!model) return send('اتصال استاد خصوصی هنوز تنظیم نشده است.', nav());
      const current = entries.get(data.last);
      const history = data.teacher?.history || [];
      const now = query.slice(0, 2500);
      const previous = data.teacher?.topic;
      const goal = mode === 'answer' ? now : (previous || now);
      const sources = relevantSections(catalog, permissions, goal, current?.id, previous);
      let result;
      try {
        result = await model({query: now, mode, history, sources, currentTitle: current?.title});
      } catch {
        return send('استاد خصوصی فعلاً پاسخ قابل‌استفاده نداد. دوباره امتحان کن.', teacherButtons);
      }
      const conversation = history.concat({role: 'user', content: now}, {role: 'assistant', content: result.answer.slice(0, 3500)});
      const followup = /^(?:نفهمیدم|دوباره|مثال|ساده‌تر|چرا|یه مثال|تمرین)/u.test(now);
      data.teacher = {history: conversation.slice(-8), topic: mode === 'answer' && !followup ? now : previous || now};
      if (mode === 'exercise') data.input = 'exercise';
      else delete data.input;
      save();
      const attribution = result.source ? '\n\nمنبع در آکادمی\n' + result.source.path
        : '\n\nپاسخ مستند در منابع مجاز آکادمی پیدا نشد.';
      return sendLong(result.answer + (mode === 'exercise' ? '' : attribution), teacherButtons);
    }

    if (!callback) {
      const text = message?.text?.trim();
      if (!text) return false;
      if (/^\/(?:start|menu)(?:@\w+)?(?:\s|$)/u.test(text)) return mainMenu();
      if (data.input === 'search') {
        delete data.input;
        data.query = text.slice(0, 250);
        save();
        return results(0);
      }
      return teacher(text, data.input === 'exercise' ? 'feedback' : 'answer');
    }

    function results(page) {
      const matches = data.query ? search(allEntries, data.query) : [];
      return send(matches.length ? 'نتیجهٔ جست‌وجو | ' + fa(matches.length) + ' بخش' : 'بخشی پیدا نشد.',
        nav(...pages(matches.map(entry => ({...entry, action: 'open:' + entry.id})), page, 'results', titleOf),
          button('جست‌وجوی تازه', 'search')));
    }

    const entry = entries.get(key);
    switch (action) {
      case 'home':
        return mainMenu();
      case 'subjects':
        return send('درس را انتخاب کن.', nav(...Object.entries(subjects)
          .map(([id, subject]) => button(subject.name, 'subject:' + id))));
      case 'subject': {
        if (!Object.hasOwn(subjects, key)) return mainMenu();
        const rows = [...books.values()].filter(book => book.subject === key)
          .map(book => ({...book, action: 'book:' + book.id}));
        return send(subjects[key].name + '\nکتاب را انتخاب کن.', nav(...pages(rows, pageNumber(value),
          'subject:' + key), button('دروس', 'subjects')));
      }
      case 'book': {
        const book = books.get(key);
        if (!book) return mainMenu();
        const rows = [...chapters.values()].filter(chapter => chapter.bookId === key)
          .sort((a, b) => Number(b.title === 'ناسخ و منسوخ') - Number(a.title === 'ناسخ و منسوخ'))
          .map(chapter => ({...chapter, action: 'chapter:' + chapter.id}));
        return send(book.title + '\nفصل یا بستهٔ ثبت‌شده را انتخاب کن.', nav(...pages(rows, pageNumber(value),
          'book:' + key), button('بازگشت به درس', 'subject:' + book.subject)));
      }
      case 'chapter': {
        const chapter = chapters.get(key);
        if (!chapter) return mainMenu();
        const rows = allEntries.filter(item => item.chapterId === key)
          .map(item => ({...item, action: 'open:' + item.id}));
        return send(chapter.title + '\nبخش را انتخاب کن.', nav(...pages(rows, pageNumber(value),
          'chapter:' + key), button('بازگشت به کتاب', 'book:' + chapter.bookId)));
      }
      case 'search':
        data.input = 'search';
        save();
        return send('عنوان، کتاب یا موضوع را بنویس.', nav());
      case 'results':
        return results(pageNumber(key));
      case 'open':
        return section(entry);
      case 'resume':
        return data.last ? section(entries.get(data.last)) : send('هنوز بخشی را باز نکرده‌ای.', nav(button('دروس', 'subjects')));
      case 'progress':
        return send('پیشرفت من در تلگرام\nبخش‌های بازشده: ' + fa(Object.keys(data.visited || {}).length) +
          '\nکارت‌های مرورشده: ' + fa(Object.keys(data.reviewed || {}).length) + '\nپاسخ‌های درست آزمون: ' +
          fa(data.correct || 0) + ' از ' + fa(data.answered || 0), nav(button('ادامهٔ مطالعه', 'resume')));
      case 'feature': {
        const rows = featureRows(key).map(item => ({...item, action: (key === 'f' ? 'card:' : item.questions.length ? 'quiz:' : 'written:') +
          item.id + (key === 'f' ? ':0' : '')}));
        return send(rows.length ? 'یک بخش را برای تمرین انتخاب کن.' : 'هنوز محتوای مجاز برای این گزینه تنظیم نشده است.',
          nav(...pages(rows, pageNumber(value), 'feature:' + key, titleOf)));
      }
      case 'media': {
        if (!entry || !Object.hasOwn(labels, value)) return mainMenu();
        const item = mediaAccess(root, permissions, preview, entry, value);
        if (item.state === 'file') {
          try {
            return await api.upload(chat.id, value, item.file);
          } catch (error) {
            if (!(error instanceof TelegramError) || error.code !== 413) throw error;
            const oversized = mediaAccess(root, permissions, preview, entry, value, true);
            if (oversized.link) return send(labels[value] + '\n' + oversized.link, nav());
            return send('تلگرام فایل را به دلیل اندازه نپذیرفت. لینک مجاز ثبت نشده است.', nav());
          }
        }
        if (item.state === 'link') return send(labels[value] + '\n' + item.link, nav());
        const reason = {missing: 'برای همین بخش هنوز آماده نیست.',
          unapproved: 'برای این بخش موجود است. مجوز ارسال در تلگرام هنوز ثبت نشده است.',
          large: 'از حد ارسال تلگرام بزرگ‌تر است و لینک مجاز برای آن ثبت نشده است.'};
        return send(labels[value] + '\n' + reason[item.state], nav(button('بازگشت به بخش', 'open:' + entry.id)));
      }
      case 'text':
        if (entry && allowedText(entry) && entry.text) {
          return sendLong(entry.title + '\n\n' + entry.text, nav(button('بازگشت به بخش', 'open:' + entry.id)));
        }
        break;
      case 'card':
      case 'reveal': {
        const index = pageNumber(value);
        const card = entry?.cards[index];
        if (!card || !allowedText(entry)) break;
        if (action === 'card') return send(card.front, nav(button('دیدن پاسخ', 'reveal:' + key + ':' + index)));
        data.reviewed = {...data.reviewed, [key + ':' + index]: true};
        save();
        const next = entry.cards.length > index + 1 ? [button('کارت بعدی', 'card:' + key + ':' + (index + 1))] : [];
        return sendLong(card.front + '\n\n' + card.back, nav(...next, button('بازگشت به بخش', 'open:' + key)));
      }
      case 'written':
      case 'solution': {
        const index = pageNumber(value);
        const exercise = entry?.written[index];
        if (!exercise || !allowedText(entry)) break;
        return action === 'written' ? send(exercise[0], nav(button('دیدن پاسخ تشریحی', 'solution:' + key + ':' + index)))
          : sendLong(exercise.join('\n\n'), nav(...(entry.written.length > index + 1
            ? [button('سؤال بعدی', 'written:' + key + ':' + (index + 1))] : []), button('بازگشت به بخش', 'open:' + key)));
      }
      case 'quiz':
        if (!entry?.questions.length || !allowedText(entry)) break;
        data.quiz = {entry: key, index: 0, correct: 0, nonce: randomBytes(8).toString('hex')};
        save();
        return showQuestion();
      case 'answer': {
        const quiz = data.quiz;
        const quizEntry = entries.get(quiz?.entry);
        const question = quizEntry?.questions[quiz?.index];
        const picked = question?.opts[Number(value)];
        if (!quiz || quiz.nonce !== key || quiz.done || !picked || !allowedText(quizEntry)) {
          return send('این دکمه مربوط به سؤال فعال نیست.', nav());
        }
        const correct = picked.value === question.key;
        data.answered = (data.answered || 0) + 1;
        data.correct = (data.correct || 0) + Number(correct);
        quiz.correct += Number(correct);
        quiz.done = true;
        save();
        const next = quiz.index + 1 < quizEntry.questions.length;
        return sendLong((correct ? 'درست بود.' : 'جوابت نیاز به اصلاح دارد.') + '\nپاسخ درست: ' +
          question.opts.find(option => option.value === question.key).text +
          '\n\n' + (question.explanation || 'بانک برای این سؤال توضیحی ثبت نکرده است.') +
          (next ? '' : '\n\nنتیجهٔ آزمون: ' + fa(quiz.correct) + ' از ' + fa(quizEntry.questions.length)),
          nav(next ? button('سؤال بعدی', 'advance:' + quiz.nonce) : button('بازگشت به بخش', 'open:' + quiz.entry)));
      }
      case 'advance':
        if (data.quiz?.nonce !== key || !data.quiz.done ||
            !(entries.get(data.quiz.entry)?.questions.length > data.quiz.index + 1)) break;
        data.quiz.index++;
        data.quiz.done = false;
        data.quiz.nonce = randomBytes(8).toString('hex');
        save();
        return showQuestion();
      case 'ask':
        delete data.input;
        save();
        return send('سؤالت را بنویس. می‌توانی به زبان خودت بپرسی.', nav());
      case 'teacher': {
        const requests = {simple: 'ساده‌تر توضیح بده و از روش دیگری استفاده کن.',
          example: 'برای همین بحث یک مثال تازه بزن.', exercise: 'از همین بحث یک سؤال کوتاه از من بپرس.'};
        if (!Object.hasOwn(requests, key) || !data.teacher?.topic) break;
        return teacher(requests[key], key === 'exercise' ? 'exercise' : key);
      }
    }
    return send('این گزینه فعلاً در دسترس نیست.', nav());
  };
}
