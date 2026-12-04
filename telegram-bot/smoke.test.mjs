import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, readFileSync, writeFileSync, truncateSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildCatalog, normalize} from './catalog.mjs';
import {createBot} from './bot.mjs';
import {coverage, openState, mediaAccess, modelClient, telegramApi, uploadLimit} from './services.mjs';

test('مسیر کامل مطالعه و استاد خصوصی با داده‌های آکادمی و سرویس‌های شبیه‌سازی‌شده', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const catalog = buildCatalog(root);
  const items = [...catalog.entries.values()];
  const chapter = items.filter(item => item.chapter === 'ناسخ و منسوخ');
  const intro = chapter[0];
  assert.equal(chapter.filter(item => item.media.video && item.media.audio).length, 29);
  assert.equal(items.filter(item => item.sourcePath === 'itqan-type48-media.html').length, 13);
  assert.equal(normalize('  عربي، كُن  '), normalize('عربی کن'));
  const english = items.find(item => item.subject === 'english' && item.questions.some(q => q.explanation));
  assert.ok(english);
  assert.equal(items.filter(item => item.subject === 'exam').flatMap(item => item.questions).length, 60);
  const permissions = {
    media: Object.fromEntries(Object.values(intro.media).map(path => [path, {telegram: true}])),
    telegramSources: [intro.sourcePath, english.sourcePath],
    modelSources: [intro.sourcePath],
  };
  assert.equal(mediaAccess(catalog.root, {}, undefined, intro, 'video').state, 'unapproved');
  assert.equal(coverage(catalog, permissions)['علوم قرآنی'].deliverable.pdf, 1);

  const tmp = mkdtempSync(join(tmpdir(), 'academy-telegram-'));
  const largePath = join(tmp, 'big.pdf');
  writeFileSync(largePath, '');
  truncateSync(largePath, uploadLimit + 1);
  const large = {media: {pdf: 'big.pdf'}};
  const linkRules = {media: {'big.pdf': {telegram: true, largeFileLink: true}}};
  assert.deepEqual(mediaAccess(tmp, linkRules, 'https://academy.example/', large, 'pdf'),
    {state: 'link', link: 'https://academy.example/big.pdf'});
  assert.equal(mediaAccess(tmp, linkRules, undefined, large, 'pdf').state, 'large');
  const db = join(tmp, 'progress.sqlite3');
  let state = openState(db);
  const calls = [], queries = [];
  const api = telegramApi('000:test', async (url, init) => {
    const form = init.body instanceof FormData;
    calls.push({method: url.split('/').at(-1), body: form ? init.body : JSON.parse(init.body)});
    return Response.json({ok: true, result: {}});
  });
  const model = modelClient({model: 'integration-fixture', endpoint: 'https://example.test/chat/completions',
    key: 'fixture'}, async (_, init) => {
    const payload = JSON.parse(init.body);
    const query = JSON.parse(payload.messages.at(-1).content);
    queries.push({query, messages: payload.messages});
    const answer = query.mode === 'exercise' ? 'با یک مثال بگو نسخ یعنی چه؟'
      : query.mode === 'feedback' ? 'قسمت پایان حکم را درست گفتی.'
      : query.query.includes('نفهمیدم') ? 'مثل یک قانون که به پایان اعتبارش رسیده است.'
      : query.sources.length ? 'یعنی حکم قبلی دیگر ادامه ندارد.' : 'این توضیح عمومی است.';
    return Response.json({choices: [{message: {content: JSON.stringify({answer, source: query.sources.length ? 0 : null})}}]});
  });
  const makeBot = () => createBot({catalog, api, state, model, permissions, allow: new Set(['42'])});
  let handle = makeBot();
  const telegramChat = {id: 42, type: 'private'};
  const data = (text, id = 42, chat = telegramChat) => ({message: {text, from: {id}, chat}});
  const action = (callback, id = 42, chat = telegramChat) => ({callback_query: {
    id: 'test-click', data: callback, from: {id}, message: {chat},
  }});
  const message = () => calls.findLast(call => call.method === 'sendMessage').body;
  const click = async label => {
    const item = message().reply_markup.inline_keyboard.flat().find(item => item.text.startsWith(label));
    assert.ok(item, 'missing button: ' + label);
    assert.ok(Buffer.byteLength(item.callback_data) <= 64);
    await handle(action(item.callback_data));
  };

  try {
    assert.equal(await handle(data('/start', 43, {type: 'private', id: 43})), false);
    assert.equal(await handle(action('media:' + intro.id + ':video', 43)), false);
    assert.equal(await handle(data('/start', 42, {type: 'group', id: -10})), false);
    assert.equal(calls.length, 0);
    await handle(data('/start'));
    await click('دروس');
    await click('علوم قرآنی');
    await click('الاتقان');
    await click('ناسخ و منسوخ');
    await click('ناسخ و منسوخ | معرفی');
    assert.match(message().text, /الاتقان/u);
    for (const [label, method, field, kind] of [
      ['موشن', 'sendVideo', 'video', 'video'], ['ویس', 'sendAudio', 'audio', 'audio'],
      ['جزوه', 'sendDocument', 'document', 'pdf'],
    ]) {
      await click(label);
      const upload = calls.at(-1);
      const file = upload.body.get(field);
      assert.equal(upload.method, method);
      assert.equal(upload.body.get('protect_content'), 'true');
      assert.deepEqual(Buffer.from(await file.arrayBuffer()), readFileSync(join(root, intro.media[kind])));
    }
    await click('آزمون همین بخش');
    const correct = intro.questions[0].opts.findIndex(option => option.value === intro.questions[0].key);
    const answer = message().reply_markup.inline_keyboard[0][correct].callback_data;
    await handle(action(answer));
    assert.match(message().text, /پاسخ درست:/u);
    await handle(action(answer));
    assert.equal(state.load('42').answered, 1);
    await handle(action('resume'));
    await click('بازگشت به فصل');
    await click('پیشینه و ضرورت');
    await click('جزوه');
    assert.match(message().text, /هنوز آماده نیست/u);
    await handle(action('media:' + chapter[1].id + ':audio'));
    assert.match(message().text, /مجوز ارسال/u);
    await handle(action('subjects'));
    await click('انگلیسی');
    await click(english.book);
    assert.match(message().text, /فصل/u);
    const choose = async code => {
      for (let page = 0; page < 50; page++) {
        const match = message().reply_markup.inline_keyboard.flat().find(item => item.callback_data === code);
        if (match) return handle(action(match.callback_data));
        await click('بعدی');
      }
      assert.fail('Navigation target not found: ' + code);
    };
    await choose('chapter:' + english.chapterId);
    await choose('open:' + english.id);
    assert.match(message().text, /انگلیسی/u);
    await click('آزمون همین بخش');
    await click('الف');
    assert.ok(message().text.includes(english.questions[0].explanation));
    await handle(action('search'));
    await handle(data('ناسخ و منسوخ'));
    assert.match(message().text, /نتیجهٔ جست‌وجو/u);
    state.close();
    state = openState(db);
    handle = makeBot();
    await handle(action('resume'));
    assert.equal(message().text, english.path);
    await handle(action('open:' + intro.id));
    await handle(data('ناسخ و منسوخ یعنی چی؟'));
    assert.match(message().text, /منبع در آکادمی/u);
    await handle(data('نفهمیدم، ساده‌تر بگو'));
    assert.match(message().text, /پایان اعتبار/u);
    assert.ok(queries.at(-1).messages.some(item => item.content.includes('ناسخ و منسوخ یعنی چی')));
    await click('ازم سؤال بپرس');
    assert.match(message().text, /با یک مثال/u);
    await handle(data('یعنی اعتبار حکم تمام شده.'));
    assert.match(message().text, /درست گفتی/u);
    await handle(data('فصل دوازدهم مکانیک کوانتومی ساکورای دربارهٔ گشتاور مغناطیسی چیست؟'));
    assert.match(message().text, /پاسخ مستند .* پیدا نشد/u);
    assert.equal(queries.at(-1).query.sources.length, 0);
  } finally {
    state.close();
    rmSync(tmp, {recursive: true, force: true});
  }
});
