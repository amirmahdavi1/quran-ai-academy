import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {buildCatalog} from './catalog.mjs';
import {createBot} from './bot.mjs';
import {coverage, modelClient, openState, telegramApi, TelegramError} from './services.mjs';

process.umask(0o077);
const here = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(here, '..');
const env = process.env;
const report = process.argv.includes('--coverage');
const identify = process.argv.includes('--identify');

function loadPermissions() {
  const file = resolve(here, env.ACADEMY_PERMISSIONS || 'permissions.json');
  try {
    const rules = JSON.parse(readFileSync(file, 'utf8'));
    if (!rules || typeof rules !== 'object' ||
        ['telegramSources', 'modelSources'].some(key => rules[key] !== undefined &&
          (!Array.isArray(rules[key]) || rules[key].some(item => typeof item !== 'string'))) ||
        (rules.media !== undefined && (!rules.media || Array.isArray(rules.media) || typeof rules.media !== 'object'))) {
      throw new Error('ساختار permissions.json معتبر نیست.');
    }
    return rules;
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw new Error('خواندن تنظیمات مجوز ممکن نشد. permissions.json را بررسی کن.');
  }
}

async function start() {
  const token = env.TELEGRAM_BOT_TOKEN;
  const ids = (env.TELEGRAM_ALLOWED_USER_IDS || '').split(',').map(value => value.trim()).filter(Boolean);
  const validToken = /^\d+:[\w-]+$/u.test(token || '');
  if (identify) {
    if (!validToken) throw new Error('در .env مقدار TELEGRAM_BOT_TOKEN را تنظیم کن.');
    const updates = await telegramApi(token).request('getUpdates', {timeout: 15, allowed_updates: ['message']}, 20000);
    const candidates = new Set(updates.map(update => update.message).filter(message =>
      message?.chat?.type === 'private' && message.chat.id === message.from?.id && /^\/start(?:\s|$)/u.test(message.text || ''))
      .map(message => message.from.id));
    console.log(candidates.size ? [...candidates].join('\n') : 'پیام /start در چت خصوصی دریافت نشد.');
    return;
  }
  if (!report && (!validToken || !ids.length || ids.some(id => !/^[1-9]\d{0,15}$/u.test(id)))) {
    throw new Error('در .env مقدار TELEGRAM_BOT_TOKEN و TELEGRAM_ALLOWED_USER_IDS را تنظیم کن.');
  }
  const permissions = loadPermissions();
  const preview = env.ACADEMY_PREVIEW_BASE;
  if (preview) {
    const url = new URL(preview);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || !url.pathname.endsWith('/')) {
      throw new Error('نشانی پیش‌نمایش باید HTTPS و بدون پارامتر باشد و به / ختم شود.');
    }
  }
  const catalog = buildCatalog(root);
  if (report) {
    console.table(Object.entries(coverage(catalog, permissions, preview)).map(([درس, row]) => ({
      درس, کتاب: row.books, 'فصل / بسته': row.chapters, بخش: row.sections,
      'موشن موجود / مجاز': row.existing.video + ' / ' + row.deliverable.video,
      'ویس موجود / مجاز': row.existing.audio + ' / ' + row.deliverable.audio,
      'جزوه موجود / مجاز': row.existing.pdf + ' / ' + row.deliverable.pdf,
    })));
    console.log('فلش‌کارت:', catalog.cardsTotal, '| سؤال چندگزینه‌ای:', catalog.questionsTotal);
    return;
  }
  const api = telegramApi(token);
  const model = modelClient({model: env.TUTOR_MODEL, endpoint: env.TUTOR_API_URL, key: env.TUTOR_API_KEY});
  const state = openState(resolve(here, env.ACADEMY_STATE_DB || 'state/progress.sqlite3'));
  const handle = createBot({catalog, api, state, model, permissions, preview, allow: new Set(ids)});
  let active = true;
  process.once('SIGINT', () => { active = false; });
  process.once('SIGTERM', () => { active = false; });
  let offset = 0;
  let backoff = 1000;
  try {
    await api.request('getMe', {});
    console.log('بات خصوصی آکادمی در حال دریافت پیام است.');
    while (active) {
      let updates;
      try {
        updates = await api.request('getUpdates', {
          offset, timeout: 20, allowed_updates: ['message', 'callback_query'],
        }, 30000);
        backoff = 1000;
      } catch (error) {
        if (error instanceof TelegramError && [401, 404, 409].includes(error.code)) throw error;
        if (!active) break;
        console.error('اتصال به تلگرام قطع شد. تلاش دوباره انجام می‌شود.');
        await delay((error instanceof TelegramError && error.retryAfter) ? error.retryAfter * 1000 : backoff);
        backoff = Math.min(backoff * 2, 30000);
        continue;
      }
      for (const update of updates) {
        if (!active) break;
        try {
          await handle(update);
        } catch (error) {
          console.error('پردازش یک رویداد انجام نشد.');
          if (error instanceof TelegramError && error.retryAfter) await delay(error.retryAfter * 1000);
        }
        offset = update.update_id + 1;
      }
    }
  } finally {
    state.close();
  }
}

try {
  await start();
} catch (error) {
  // HTTP exceptions can include a URL containing credentials. Never write them to logs.
  if (error instanceof TelegramError) {
    const problem = error.code === 409 ? 'یک پردازش دیگر یا وب‌هوک فعال است.' : 'دسترسی BotFather یا اتصال تلگرام را بررسی کن.';
    console.error(problem);
  } else {
    const safeMessages = ['در .env', 'خواندن تنظیمات', 'نشانی پیش‌نمایش', 'نشانی مدل', 'ساختار موتور', 'شناسهٔ تکراری'];
    const safe = safeMessages.some(prefix => error.message.startsWith(prefix));
    console.error(safe ? error.message : 'راه‌اندازی انجام نشد. تنظیمات، اتصال شبکه و نسخهٔ آکادمی را بررسی کن.');
  }
  process.exitCode = 1;
}
