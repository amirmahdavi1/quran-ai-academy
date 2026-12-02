const {chromium} = require('@playwright/test');
const assert = require('node:assert/strict');

const base = (process.env.ACADEMY_PREVIEW_URL || 'http://127.0.0.1:8765').replace(/\/$/, '');
const subjects = [
  {id: 'hadith', name: 'حدیث', link: '#flash', anchor: 'flashcards'},
  {id: 'english', name: 'انگلیسی', link: '#exam', anchor: 'quiz-section'},
];

async function verifyPreview(browser, options) {
  const page = await browser.newPage(options);
  try {
    const errors = [];
    const sources = new Map();
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.request().resourceType() === 'fetch' && /\.(html|md)$/.test(new URL(response.url()).pathname)) {
        sources.set(new URL(response.url()).pathname, response.status());
      }
    });

    for (const {id, name, link, anchor} of subjects) {
      await page.goto(base + '/academy-final-preview.html');
      await page.locator('#nav').getByRole('button', {name, exact: true}).click();
      await page.locator(link).click();
      assert.equal(page.url(), base + '/academy-bank.html?subject=' + id + '#' + anchor);
      assert.equal(await page.locator('#subject').inputValue(), id);
      await page.waitForFunction(() => !document.querySelector('#start').disabled);
      assert.match(await page.locator('#status').innerText(), /؛ 0 فایل ناموفق$/);

      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2));
      await page.click('#reveal');
      assert.ok(await page.locator('#back').isVisible());
      await page.click('#good');
      await page.click('#start');
      assert.equal(await page.locator('#quiz fieldset').count(), 20);
      await page.locator('#quiz input[type=radio]').first().click();
      if (id === 'hadith') {
        await page.evaluate(() => {
          const write = Storage.prototype.setItem;
          Storage.prototype.setItem = function (key, value) {
            if (key === 'academy.central.v1') {
              Storage.prototype.setItem = write;
              throw new DOMException('Storage quota exceeded', 'QuotaExceededError');
            }
            return write.call(this, key, value);
          };
        });
        await page.click('#grade');
        assert.match(await page.locator('#status').innerText(), /ثبت ناموفق/);
        assert.equal(await page.locator('#quiz fieldset p').count(), 0);
        assert.ok(await page.locator('#grade').isEnabled());
        const attempts = await page.evaluate(() =>
          JSON.parse(localStorage.getItem('academy.central.v1')).attempts.length);
        assert.equal(attempts, 0);
      }
      await page.click('#grade');
      assert.match(await page.locator('#status').innerText(), /درصد/);
      assert.equal(await page.locator('#quiz fieldset p').count(), 20);
      assert.ok(await page.locator('#quiz input[type=radio]').first().isDisabled());
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2));
    }

    assert.equal(sources.size, 76);
    assert.deepEqual([...sources].filter(([, status]) => status !== 200), []);
    await page.reload();
    const state = await page.evaluate(() => JSON.parse(localStorage.getItem('academy.central.v1')));
    assert.deepEqual(state.attempts.map(attempt => attempt.subject), ['hadith', 'english']);
    assert.deepEqual(Object.values(state.cards).map(card => card.subject), ['hadith', 'english']);

    await page.goto(base + '/academy-learning.html');
    for (const {id, name} of subjects) {
      const row = page.locator('#rows tr').filter({hasText: name});
      assert.equal(await row.locator('td').nth(1).innerText(), '1');
      await page.selectOption('#subject', id);
      assert.equal(await page.locator('#cardsLink').getAttribute('href'),
        'academy-bank.html?subject=' + id + '#flashcards');
      assert.equal(await page.locator('#examLink').getAttribute('href'),
        'academy-bank.html?subject=' + id + '#quiz-section');
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function verifyWorkspace(browser, options) {
  const page = await browser.newPage({...options, serviceWorkers: 'block'});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    if (!localStorage.getItem('academy.preview.completed')) {
      localStorage.setItem('academy.preview.completed', JSON.stringify(['mizan-hub.html']));
    }
  });
  try {
    await page.goto(base);
    await page.waitForFunction(() => document.querySelectorAll('.resource').length > 0);
    assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2));
    if (process.env.ACADEMY_SCREENSHOT && !options.isMobile) {
      await page.screenshot({path: process.env.ACADEMY_SCREENSHOT});
    }
    await page.locator('#nav [data-subject=tafsir]').click();
    await page.selectOption('#books', {label: 'المیزان'});
    await page.fill('#search', 'عدم ملکه');
    await page.getByRole('button', {name: /مطالعهٔ المیزان/}).first().click();
    await page.locator('#chapter option').filter({hasText: 'عدم ملکه'}).waitFor({state: 'attached'});
    const chapter = await page.locator('#chapter option').filter({hasText: 'عدم ملکه'}).getAttribute('value');
    await page.selectOption('#chapter', chapter);
    for (const level of ['0', '1', '2']) {
      await page.selectOption('#level', level);
      assert.equal(await page.locator('#lesson article').count(), 1);
      assert.match(await page.locator('#lesson article a').getAttribute('href'), /mizan-miz-001.html#unit-7/);
    }
    const practice = new URL(await page.locator('#source-practice').getAttribute('href'), base + '/');
    assert.equal(practice.searchParams.get('subject'), 'tafsir');
    assert.equal(practice.searchParams.get('source'), 'mizan-miz-001.html');
    await page.click('#complete');
    await page.locator('#reader [aria-label=بستن]').click();
    await page.locator('#period [data-days="1"]').click();
    assert.match(await page.locator('#progress').innerText(), /۱ منبع مطالعه‌شده/);
    for (const days of ['7', '30']) {
      await page.locator('#period [data-days="' + days + '"]').click();
      assert.match(await page.locator('#progress').innerText(), /۱ منبع مطالعه‌شده/);
    }
    await page.selectOption('#minutes', '60');
    assert.match(await page.locator('#plan').innerText(), /۳۰ دقیقه/);

    await page.locator(options.isMobile ? '#quick-ask' : '#ask').click();
    await page.fill('#question', 'عدم ملکه در سوره ملک چیست؟');
    await page.click('#send');
    await page.locator('#answer a[href="mizan-miz-001.html#unit-7"]').first().waitFor();
    assert.match(await page.locator('#answer').innerText(), /کوری/);
    await page.evaluate(() => {
      window.LanguageModel = {
        availability: async () => 'available',
        create: async () => ({
          prompt: async () => JSON.stringify({answer: 'توضیح آموزشی آزمایشی', citations: [0]}),
          destroy() {},
        }),
      };
    });
    await page.click('#send');
    await page.getByText('توضیح آموزشی آزمایشی').waitFor();
    assert.match(await page.locator('#answer > article').first().locator('a').getAttribute('href'), /[\w-]+\.(?:html|md)(?:#.*)?$/);
    await page.evaluate(() => {
      window.LanguageModel.create = async () => ({
        prompt: async () => JSON.stringify({answer: 'ارجاع نامعتبر', citations: [999]}),
        destroy() {},
      });
    });
    await page.click('#send');
    await page.locator('#answer a[href="mizan-miz-001.html#unit-7"]').first().waitFor();
    assert.equal(await page.getByText('ارجاع نامعتبر').count(), 0);
    await page.fill('#question', 'مفهوم زززمصدرناشناخته');
    await page.click('#send');
    await page.getByText('در بخش‌های بررسی‌شده شاهد کافی پیدا نشد.', {exact: false}).waitFor();
    await page.locator('#tutor [aria-label=بستن]').click();
    await page.click('#theme');
    const theme = await page.locator('html').getAttribute('data-theme');
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
    assert.equal(await page.locator('#minutes').inputValue(), '60');
    await page.click('#continue');
    await page.waitForFunction(() => !document.querySelector('#chapter').disabled);
    assert.equal(await page.locator('#chapter').inputValue(), chapter);
    assert.equal(await page.locator('#level').inputValue(), '2');
    await page.locator('#reader [aria-label=بستن]').click();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('academy.preview.completed')));
    assert.deepEqual(saved, ['mizan-hub.html', 'mizan-miz-001.html']);

    for (const subject of ['quran', 'tafsir', 'arabic']) {
      await page.goto(base + '/academy-bank.html?subject=' + subject);
      await page.waitForFunction(() => !document.querySelector('#start').disabled);
      const status = await page.locator('#status').innerText();
      assert.match(status, /^[1-9]\d* کارت، [1-9]\d* تست؛ 0 فایل ناموفق$/, subject);
    }
    await page.clock.install();
    await page.selectOption('#duration', '10');
    await page.click('#start');
    await page.locator('#quiz input').first().check();
    assert.ok(await page.locator('#timer').isVisible());
    await page.clock.fastForward(601000);
    assert.match(await page.locator('#status').innerText(), /درصد/);
    assert.ok(await page.locator('#analysis a').count());
    const attempt = await page.evaluate(() => JSON.parse(localStorage.getItem('academy.central.v1')).attempts.at(-1));
    assert.equal(attempt.subject, 'arabic');
    assert.equal(attempt.blank, 19);
    assert.ok(attempt.missed.every(item => item.id && item.source));
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function verifySourcePractice(browser) {
  const page = await browser.newPage({
    viewport: {width: 320, height: 844}, isMobile: true, hasTouch: true, serviceWorkers: 'block',
  });
  const cases = [
    {subject: 'quran', source: 'itqan-v392.html', questions: 12, firstKey: '1'},
    {subject: 'quran', source: 'itqan-v404.html', questions: 28},
    {subject: 'quran', source: 'itqan-v407.html', questions: 52},
    {subject: 'quran', source: 'itqan-v415.html', questions: 51},
    {subject: 'tafsir', source: 'majma-albayan-v539.html', questions: 23},
    {subject: 'english', source: 'english-translation-en001.html', questions: 18},
  ];
  try {
    for (const {subject, source, questions, firstKey} of cases) {
      const query = new URLSearchParams({subject, source});
      await page.goto(base + '/academy-bank.html?' + query);
      await page.waitForFunction(() => !document.querySelector('#start').disabled);
      assert.equal(await page.locator('#source').inputValue(), source);
      assert.match(await page.locator('#status').innerText(), new RegExp('^[1-9]\\d* کارت، ' + questions + ' تست؛ 0 فایل ناموفق$'));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2));
      if (firstKey === undefined) continue;
      await page.click('#start');
      assert.equal(await page.locator('fieldset').count(), questions);
      const first = await page.evaluate(async filename => {
        const response = await fetch(filename);
        const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
        return doc.querySelector('fieldset legend').textContent.trim();
      }, source);
      const fieldset = page.locator('fieldset').filter({has: page.getByText(first, {exact: true})});
      await fieldset.locator('input[value="' + firstKey + '"]').check();
      await page.click('#grade');
      assert.match(await page.locator('#analysis').innerText(), /درست: 1 · نادرست: 0/);
    }
    await page.goto(base);
    await page.locator('#nav [data-subject=tafsir]').click();
    await page.fill('#search', '۵۶۶');
    await page.getByRole('button', {name: /مطالعهٔ نسخه ۵۶۶/}).first().click();
    await page.selectOption('#chapter', {label: 'درس سه سطحی'});
    await page.selectOption('#level', '2');
    const lesson = await page.locator('#lesson').innerText();
    assert.match(lesson, /تحلیل قرائت و اعراب/);
    assert.doesNotMatch(lesson, /پایه: مالکیت حقیقی/);
  } finally {
    await page.close();
  }
}

async function verifyRestoredHubs(browser) {
  const page = await browser.newPage({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(base + '/hojjati-academy.html');
    await page.click('#loadAll');
    await page.waitForFunction(() => document.querySelector('#loadStatus').textContent.includes('۴۶ بسته در دسترس'));
    assert.match(await page.locator('#loadStatus').innerText(), /۱٬۸۸۹ درس و ۱٬۸۸۹ سؤال/);
    await page.fill('#searchInput', 'ابوالاسود');
    await page.locator('#searchForm button[type=submit]').click();
    await page.locator('#searchResults button').first().waitFor();
    await page.goto(base + '/majma-study-hub.html');
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('بارگذاری 107 فایل'));
    assert.doesNotMatch(await page.locator('#status').innerText(), /خطا|قابل خواندن نبودند/);
    await page.fill('#search', '۶۲۹');
    assert.ok(await page.locator('#list article').filter({hasText: 'نسخه 629'}).count());
    await page.getByRole('button', {name: 'آزمون جامع', exact: true}).click();
    await page.getByRole('button', {name: /آزمون جدید/}).click();
    assert.equal(await page.locator('#questions fieldset').count(), 30);
    await page.getByRole('button', {name: 'تصحیح آزمون'}).click();
    await page.reload();
    assert.match(await page.locator('#stats').innerText(), /آزمون‌ها: 1/);
    await page.goto(base + '/academy-learning.html');
    const row = page.locator('#rows tr').filter({hasText: 'تفسیر'});
    assert.equal(await row.locator('td').nth(1).innerText(), '1');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function verifyLessonTools(browser) {
  const page = await browser.newPage({viewport: {width: 320, height: 844}, isMobile: true, hasTouch: true});
  await page.addInitScript(() => {
    window.narration = {spoken: []};
    Object.defineProperty(window, 'speechSynthesis', {value: {
      getVoices: () => [{lang: 'fa-IR'}],
      speak: part => window.narration.spoken.push({text: part.text, lang: part.lang}),
      pause: () => { window.narration.paused = true; },
      resume: () => { window.narration.paused = false; },
      cancel: () => { window.narration.cancelled = true; },
    }});
    window.SpeechSynthesisUtterance = class {
      constructor(text) { this.text = text; }
    };
  });
  try {
    await page.goto(base);
    await page.locator('.book-heading').first().waitFor();
    await page.locator('#nav [data-subject=tafsir]').click();
    await page.fill('#search', 'عدم ملکه');
    await page.getByRole('button', {name: /مطالعهٔ المیزان/}).first().click();
    await page.locator('#narrate').waitFor();
    assert.match(await page.locator('#lesson-guide').innerText(), /استاد حکیمی/);
    await page.click('#diagram-toggle');
    const chapterNode = page.locator('#diagram').getByRole('button', {name: /عدم ملکه/});
    await chapterNode.click();
    assert.match(await page.locator('#diagram .map-root').innerText(), /عدم ملکه/);
    assert.ok(await page.locator('#diagram .map-branches li').count() > 0);
    await page.click('#narrate');
    assert.match(await page.evaluate(() => window.narration.spoken[0].text), /عدم ملکه/);
    assert.equal(await page.evaluate(() => window.narration.spoken[0].lang), 'fa-IR');
    await page.click('#narration-pause');
    assert.equal(await page.evaluate(() => window.narration.paused), true);
    await page.click('#narration-pause');
    assert.equal(await page.evaluate(() => window.narration.paused), false);
    await page.click('#narration-stop');
    assert.equal(await page.evaluate(() => window.narration.cancelled), true);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2));

    const sheetUrl = new URL(await page.locator('#lesson-pdf').getAttribute('href'), base + '/');
    const sheet = await browser.newPage();
    try {
      await sheet.goto(sheetUrl.href);
      await sheet.locator('#print-sheet:enabled').waitFor();
      assert.match(await sheet.locator('.lesson-guide').innerText(), /استاد حکیمی/);
      assert.match(await sheet.locator('.sheet-topic').innerText(), /عدم ملکه/);
      await sheet.emulateMedia({media: 'print'});
      assert.equal(await sheet.locator('.sheet-actions').isVisible(), false);
      const pdf = await sheet.pdf({preferCSSPageSize: true, printBackground: true, path: process.env.ACADEMY_TEST_PDF});
      assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
    } finally {
      await sheet.close();
    }

    const examples = [
      ['itqan-v392.html', 'استاد رفیعی'],
      ['arabic-sarf-001.html', 'استاد ادیب'],
      ['hadith-understanding.html', 'استاد محدّثی'],
      ['english-translation-en001.html', 'استاد فرهادی'],
    ];
    for (const [source, guide] of examples) {
      const query = new URLSearchParams({source, level: 0});
      await page.goto(base + '/lesson-sheet.html?' + query);
      await page.locator('#print-sheet:enabled').waitFor();
      assert.match(await page.locator('.lesson-guide').innerText(), new RegExp(guide));
      assert.ok(await page.locator('.sheet-topic').count() > 0);
    }
  } finally {
    await page.close();
  }
}

async function verifyMastersDrafts(browser, options) {
  const page = await browser.newPage({...options, serviceWorkers: 'block'});
  try {
    await page.goto(base + '/masters.html?topic=makki&view=questions');
    const first = page.locator('#panel textarea').first();
    const answer = 'پاسخ تمرینی: معیار مشهور، هجرت است.';
    await first.fill(answer);
    assert.equal(await page.locator('#panel textarea').nth(1).inputValue(), '');
    await page.getByRole('link', {name: 'فلش‌کارت', exact: true}).click();
    await page.goBack();
    assert.equal(await first.inputValue(), answer);
    await page.reload();
    assert.equal(await first.inputValue(), answer);
    await page.goto(base + '/masters.html?topic=naskh&view=questions');
    assert.equal(await first.inputValue(), '');
    await page.goBack();
    assert.equal(await first.inputValue(), answer);
    await page.evaluate(() => {
      Storage.prototype.setItem = () => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); };
    });
    await first.fill('پاسخ ذخیره‌نشده');
    assert.match(await page.locator('#panel').getByRole('status').innerText(), /آخرین تغییر پاسخ ذخیره نشد/);
    assert.equal(await first.inputValue(), 'پاسخ ذخیره‌نشده');
    await page.reload();
    assert.equal(await first.inputValue(), answer);
    await first.fill('');
    await page.reload();
    assert.equal(await first.inputValue(), '');
    assert.equal(await page.evaluate(() => Object.keys(localStorage)
      .filter(key => key.startsWith('academy.masters.draft.v1:')).length), 0);
  } finally {
    await page.close();
  }
}

async function main() {
  const browser = await chromium.launch({headless: true, executablePath: process.env.ACADEMY_CHROMIUM});
  try {
    await verifyPreview(browser, {viewport: {width: 1280, height: 900}});
    await verifyPreview(browser, {
      viewport: {width: 320, height: 844},
      isMobile: true,
      hasTouch: true,
    });
    await verifyWorkspace(browser, {viewport: {width: 1280, height: 900}});
    for (const width of [360, 390]) {
      await verifyWorkspace(browser, {viewport: {width, height: 844}, isMobile: true, hasTouch: true});
    }
    await verifySourcePractice(browser);
    await verifyRestoredHubs(browser);
    await verifyLessonTools(browser);
    await verifyMastersDrafts(browser, {viewport: {width: 1280, height: 900}});
    await verifyMastersDrafts(browser, {viewport: {width: 360, height: 844}, isMobile: true, hasTouch: true});
    console.log('Desktop and mobile: five banks, preserved progress, timer, study levels, theme, plan and source-grounded tutor passed');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
