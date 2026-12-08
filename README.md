# Tracker-chan

Meds, workouts, mood, water and progress tracking, with an anime companion whose personality (tsundere, kuudere, deredere) voices every reminder. iOS and Android from one Expo codebase.

## Run it on your iPhone

1. Install **Expo Go** from the App Store.
2. On your Mac:
   ```bash
   npm install
   npx expo start
   ```
3. Scan the QR code with the iPhone camera. Phone and Mac must be on the same Wi-Fi.

In development the app seeds three sample meds so screens aren't empty, and every premium theme is unlocked.

Purchases, Apple Health and some notification features need a development build (`npx expo run:ios`) and, later, an Apple Developer account.

## Layout

| Path | What lives there |
| --- | --- |
| `src/app/` | Screens (Expo Router). `(tabs)/` holds Home, Meds, Workouts, Progress, Settings |
| `src/personality/` | Line-picking engine, types, and per-language line banks (`banks/<lang>/<personality>.json`) |
| `src/characters/` | Code-drawn placeholder characters. Replace with real art per personality and expression |
| `src/theme/` | The five color themes (Midnight, Daylight free; Sakura, Neon, Ocean premium) and fonts |
| `src/i18n/` | Translations. Add a language: copy `locales/en/`, translate, register in `i18n/index.ts` and `personality/banks/index.ts` |
| `src/db/` | SQLite schema migrations and data access. Rows carry `updated_at`/`deleted_at` for future cloud sync |
| `src/services/` | Notifications, Supabase, Sentry (health data scrubbed), purchases |
| `src/state/` | Persisted user settings |

## Environment

Copy `.env.example` to `.env`. Every key is optional; without them the app runs fully offline.

## Personality banks

Each line has an `event` and optional filters: `intensity` (tsundere full/mild), `time`, `minStreak`/`maxStreak`, `behavior`, `minBond`. The engine prefers the most specific matching lines and avoids repeats. Vars like `{name}`, `{med}`, `{weight}` are filled in at display time.

## Checks

```bash
npx tsc --noEmit
npx expo lint
```
