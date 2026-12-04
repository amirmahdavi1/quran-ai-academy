import {randomBytes} from 'node:crypto';
import {existsSync, writeFileSync} from 'node:fs';
import {createInterface} from 'node:readline/promises';
import {fileURLToPath} from 'node:url';
import {telegramApi, TelegramError} from './services.mjs';

const username = 'QuranAcademyStudyBot';
const directory = new URL('.', import.meta.url);
const settings = fileURLToPath(new URL('.env', directory));
const permissionsFile = fileURLToPath(new URL('permissions.json', directory));
const chapterPermissions = {
  telegramSources: ['itqan-v407.html'],
  modelSources: [],
  media: {
    'itqan-media/itqan-naskh-motion.mp4': {telegram: true},
    'itqan-media/itqan-naskh-dialogue.mp3': {telegram: true},
    'itqan-media/naskh-notes.pdf': {telegram: true},
  },
};

export async function findPairedAccount(api, code, timeout = 120000) {
  const end = Date.now() + timeout;
  const command = new RegExp('^/start(?:@' + username + ')?\\s+' + code + '$', 'iu');
  let offset = 0;
  while (Date.now() < end) {
    const updates = await api.request('getUpdates', {
      offset, timeout: 10, allowed_updates: ['message'],
    }, 15000);
    for (const update of updates) {
      offset = update.update_id + 1;
      const {chat, from, text} = update.message || {};
      if (chat?.type === 'private' && chat.id === from?.id && Number.isSafeInteger(from.id) &&
          from.id > 0 && command.test(text?.trim() || '')) return from.id;
    }
  }
  return null;
}

async function configure() {
  process.umask(0o077);
  if (existsSync(settings)) return;
  const token = process.env.TELEGRAM_BOT_TOKEN || '';
  if (!/^\d+:[\w-]+$/u.test(token)) throw new Error('قالب توکن BotFather معتبر نیست.');
  const api = telegramApi(token);
  const bot = await api.request('getMe', {});
  if (bot.username?.toLowerCase() !== username.toLowerCase()) {
    throw new Error('توکن به بات آکادمی تعلق ندارد. توکن @QuranAcademyStudyBot را وارد کن.');
  }

  const code = randomBytes(6).toString('hex');
  console.log('برای اتصال حساب، همین پیام را تا دو دقیقه در چت خصوصی بات بفرست:');
  console.log('/start ' + code);
  console.log('https://t.me/' + username + '?start=' + code);
  const userId = await findPairedAccount(api, code);
  if (!userId) throw new Error('پیام اتصال دریافت نشد. راه‌انداز را دوباره اجرا کن.');

  if (!existsSync(permissionsFile)) {
    const prompt = createInterface({input: process.stdin, output: process.stdout});
    try {
      const approve = await prompt.question(
        'ارسال متن آموزشی، موشن، ویس و PDF «معرفی ناسخ و منسوخ» را در چت خصوصی مجاز می‌دانی؟ [y/N] ',
      );
      if (/^(?:y|yes|بله)$/iu.test(approve.trim())) {
        writeFileSync(permissionsFile, JSON.stringify(chapterPermissions, null, 2) + '\n', {flag: 'wx', mode: 0o600});
      }
    } finally {
      prompt.close();
    }
  }

  writeFileSync(settings, 'TELEGRAM_BOT_TOKEN=' + token + '\nTELEGRAM_ALLOWED_USER_IDS=' + userId + '\n',
    {flag: 'wx', mode: 0o600});
  console.log('حساب به بات خصوصی وصل شد. برای نمایش منو در تلگرام /start بفرست.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await configure();
  } catch (error) {
    if (error instanceof TelegramError && error.code === 409) {
      console.error('یک نسخهٔ دیگر بات یا وب‌هوک فعال است. ابتدا آن را متوقف کن.');
    } else if (['قالب توکن', 'توکن به بات', 'پیام اتصال'].some(prefix => error.message.startsWith(prefix))) {
      console.error(error.message);
    } else {
      console.error('اتصال برقرار نشد. اینترنت و توکن ثبت‌شده در BotFather را بررسی کن.');
    }
    process.exitCode = 1;
  }
}
