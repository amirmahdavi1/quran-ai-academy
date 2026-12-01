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
      if (response.request().resourceType() === 'fetch') {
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

async function main() {
  const browser = await chromium.launch({headless: true, executablePath: process.env.ACADEMY_CHROMIUM});
  try {
    await verifyPreview(browser, {viewport: {width: 1280, height: 900}});
    await verifyPreview(browser, {
      viewport: {width: 320, height: 844},
      isMobile: true,
      hasTouch: true,
    });
    console.log('Desktop and mobile: 64 bank files, quiz, cards, storage retry and progress passed');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
