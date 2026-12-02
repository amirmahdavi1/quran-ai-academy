const media = 'masters-motion/';

// The first five films pair two related chapters. The other films each cover one topic.
const chapters = [
  ['quran', 97, ['makki', 0], ['naskh', 41.6]],
  ['tafsir', 56, ['mulk', 0], ['qalam', 27.4]],
  ['arabic', 62, ['inna', 0], ['faala', 27.5]],
  ['hadith', 58, ['sanad', 0], ['fahm', 24.7]],
  ['english', 77, ['however', 0], ['relative', 38]],
  ['hasr', 38, ['hasr', 0]],
  ['garden', 39, ['garden', 0]],
  ['condition', 38, ['condition', 0]],
  ['variant', 41, ['variant', 0]],
  ['homograph', 35, ['homograph', 0]],
];

export const motionLessons = Object.fromEntries(chapters.flatMap(([file, duration, ...topics]) =>
  topics.map(([id, start]) => [id, {
    video: media + file + '.mp4',
    poster: media + id + '.webp',
    start,
    duration,
  }])));
