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
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
    }

    assert.equal(sources.size, 64);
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
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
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
    console.log('Desktop and mobile: five banks, preserved progress, timer, study levels, theme, plan and source-grounded tutor passed');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
