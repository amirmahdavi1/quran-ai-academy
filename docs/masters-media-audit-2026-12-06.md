# Masters media audit — 2026-12-06

Static mapping audit only; binary presence, audio tracks, loudness and playback are unverified.

| Subject | Topics sharing motion | Existing independent motion mapping |
|---|---|---|
| Quran | makki, naskh | hasr |
| Tafsir | mulk, qalam | garden |
| Arabic | inna, faala | condition |
| Hadith | sanad, fahm | variant |
| English | however, relative | homograph |

15 topics, 10 distinct motion paths. First ten topics use subject-level audio fallback; last five define topic narration and individual MP3 paths. Narrator count and actual files are not verified.

## Acceptance criteria
- Each topic gets its own video with one narrator and synchronized examples.
- Each topic gets a separate two-speaker educational audio recording, not recycled video narration.
- Preserve working files; verify existence, codec, duration and audio stream with ffprobe, then check silence with ffmpeg silencedetect and listen to samples.
- Verify playback on mobile and desktop, transcript accuracy, and downloads before marking complete.
- Do not claim completion from a path mapping alone. Scope is the 15 masters review topics, not the entire curriculum.
