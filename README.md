# Tempo: activity tracker (testing in Expo Go)

This is the test stage. The app runs inside **Expo Go** on your iPhone while your Windows PC serves the code.
The permanent, sideloaded app comes after testing.

## One-time setup (Windows PC)

1. Install **Node.js LTS** from https://nodejs.org (accept the defaults).
2. On your iPhone, install **Expo Go** from the App Store.
3. Open this folder in a terminal: in File Explorer, open `Activity Tracker`,
   click the address bar, type `cmd` and press Enter.
4. Run:

   ```
   npm install
   ```

   This takes a few minutes the first time and creates a `node_modules` folder.

## Run it on your iPhone

1. Make sure your PC and iPhone are on the **same Wi-Fi**.
2. In the terminal, run:

   ```
   npx expo start
   ```

3. If Windows Firewall asks about Node.js, tick **Private networks** and click **Allow**.
4. A QR code appears in the terminal. Scan it with the **iPhone Camera** app and tap the
   banner. It opens in Expo Go.
5. Leave the terminal open while you test. When you save a change to the code, the app reloads by itself.

**If the phone can't connect** (common on college or public Wi-Fi), stop it with `Ctrl+C` and run:

```
npx expo start --tunnel
```

Press `y` if it asks to install `@expo/ngrok`, then scan the new QR code.

**If Expo Go says the project's SDK is incompatible**, update Expo Go from the App Store. This project uses Expo SDK 58.

## What to test

- **Manage:** add time blocks for a few days, create a second preset, and tap *Apply to this week*.
- **Log (+):** pick an activity. From/To should pre-fill from the plan. Try 11 PM → 6 AM to see the midnight split. Try an overlapping log, which should be refused.
- **Day:** use the arrows and calendar to move between days. Change one day's preset from the pill in the middle.
- **Totals:** check the hours add up day by day.
- **Academics:** add a course (e.g. 200 marks) and an evaluation (out of 44, weight 25%, scored 24, average 22).
  It should show 27.27/50 against an average of 25/50, +2.27.
- **Manage → Backup:** export a backup, save it to Files, then try *Restore*.

**Note:** data entered in Expo Go stays inside Expo Go. It won't automatically appear in the final
installed app. Use *Export backup*/*Restore* if you want to keep anything.

## Developer notes

- `src/logic.ts` holds all calculations. Run the tests with `node --experimental-strip-types tests/logic.test.ts`.
- `src/storage.ts` saves state in SQLite (`tempo.db`) with a previous-version fallback and 14 daily backup files.
- Type-check with `npx tsc --noEmit`.

## Widgets (installed app only, not Expo Go)

- **Heatmap** (Home Screen, medium): GYM, NONPROD, ACAD, DSA and the day score for the last 7 days.
- **Daily progress** (Lock Screen rectangle, circle and inline, plus a small Home Screen ring): today's logged vs planned hours.

How it fits together:
- `src/logic.ts` → `widgetSnapshot()` computes the widget data (last 7 + next 7 days).
- `modules/tempo-widget-bridge` (native) writes it to the App Group `group.com.aarthav.tempo` and reloads the widgets.
- `targets/widget` is the SwiftUI widget extension, added to the Xcode project by `@bacons/apple-targets` at prebuild.
- AltStore renames the App Group per Apple ID and records the real name in Info.plist (`ALTAppGroups`); both sides read it from there.
- The build workflow ad-hoc signs the app and widget with the App Group entitlement so AltStore knows to register the group.
