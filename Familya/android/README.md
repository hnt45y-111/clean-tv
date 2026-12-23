# Familya for Android

| Module | What it is |
|---|---|
| `core` | The rules (what is closed now and until when), the connection to the server and the drawn parts both apps share |
| `supervisor` | The supervisor's app, `com.familya.app` |
| `child` | The app on the child's phone, `com.familya.kids` |
| `sample`, `e2e` | An app to block and the walk-through that drives both apps on a real Android system |

- Build: `./gradlew :child:assembleRelease :supervisor:assembleRelease`
- Signing: `FAMILYA_KEY` names a file outside of the repository with `storeFile=` and `storePassword=`. Without it the release builds stay unsigned. Never commit the key: the same key is needed for every update.
- Tests: `./gradlew testDebugUnitTest` (rules, texts, and pictures of the screens in `build/shots*`).
- Walk-through: `.github/workflows/familya.yml` starts the Android versions in `e2e/phones.json`, the real server function with an empty database on the same machine, and runs `e2e/run.sh`. Its pictures and notes are in the log of each job. It never touches the live server.
