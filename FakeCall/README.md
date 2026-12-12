# اتصل بي (Fake Call for kids)

Kids pick a character, the phone "rings", they answer, and have a short fun chat by tapping replies.
Works on phone (touch) and on Android TV (remote: arrows + OK). No internet, no ads, no data collected.

## Voices
By default each line is spoken by the device's text-to-speech (English / Arabic), with a different pitch and speed per character.
To use real recorded voices, drop audio files into `app/src/main/assets/voices/` named
`<characterId>_<lang>_<step><kind>.mp3` — e.g. `hero_ar_0a.mp3` (character's line of step 0),
`hero_ar_0r0.mp3` / `hero_ar_0r1.mp3` (its reaction to the first / second reply). `.ogg`, `.m4a`, `.wav` also work.
A line without a file falls back to text-to-speech. Only use recordings you have the right to use.

## Add a character
Edit `app/src/main/assets/chars.js`.

## Build
GitHub Actions: `.github/workflows/fakecall.yml` (also `cd FakeCall && gradle assembleDebug`).
