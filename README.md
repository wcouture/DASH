# My Angular Native app

An Angular app rendering real native views, created from `@ng-native/template`.

```sh
npm start          # Metro; scan the QR code with Expo Go, or press i / a for a simulator
npm run ios        # straight to the iOS simulator
npm run android    # straight to the Android emulator
npm test           # the example test in src/app/app.test.ts, in Node with no simulator
npm run typecheck
```

`src/app/app.ts` is the root component and `src/main.ts` mounts it. Expo Go is enough for development; a
release build or a native module Expo Go does not include needs a development build
(`npx expo run:ios`).

## Background style

Open **Style** on the home or setup screen to mix 24 palettes with 12 patterns or three illustrated
window scenes. Palettes adapt buttons, cards, and controls as well as the backdrop, and follow the
device's light or dark mode. **Open Window** has a swaying
houseplant and a bird that stops by; **Rainy Window** and **Moonlit Window** add falling rain and
twinkling stars. Turn **Scene motion** off for a still scene. DASH also honors system Reduce Motion.

Tap a track in **Music** to preview it immediately. Switching tracks stops the old one first.
**Cancel** restores the saved soundtrack. **Apply background** saves your choices on this device
without syncing them to your partner. Music plays offline, respects silent mode and stops outside
the foreground. **Default** resets only the visuals; **Off** turns music off (the initial setting).

The softer **After Rain** loop is original to DASH. The other recordings are by
[Kevin MacLeod (incompetech.com)](https://incompetech.com/music/royalty-free/), used under
[Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
The complete tracks were volume-matched and re-encoded for mobile playback:
[Jazz Brunch](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Jazz%20Brunch.mp3),
[Bossa Antigua](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Bossa%20Antigua.mp3),
[Dream Culture](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Dream%20Culture.mp3),
[Easy Lemon](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Easy%20Lemon.mp3),
[Gymnopedie No. 1](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Gymnopedie%20No%201.mp3),
[Morning](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Morning.mp3) and
[Water Lily](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Water%20Lily.mp3).

## Blinker time

After five continuous minutes in the foreground, even when idle, DASH shows a reminder and
chimes every five seconds until you start holding the on-screen button. Hold for ten seconds
to dismiss it and start a fresh five-minute timer. Releasing early or leaving the app cancels
the hold. Time outside the app doesn't count, and a pending reminder returns when you do.

## Profile and couple settings

Set up your profile in two steps: first name, then last name. Once coupled, open
**Couple settings** from **Your story** and enter the date you started dating.
DASH saves it for both partners and uses it for **Days Together**. Clearing it
restores your DASH connection date if one was recorded.

## API configuration

Set `apiUrl` in `src/environment.ts` to the backend root URL, without a trailing slash.
The value is bundled with the app and loaded at startup for all API requests. Restart Metro
after changing it during development, and rebuild the app to change it in a release.

App updates keep the saved user and couple IDs, so users don't need to register or pair again.

To run tests inside the app, on real native views, run the `ios` or `android` Vitest project,
which starts Metro, builds the app and opens it on a simulator or emulator itself
(`src/app/app.device.ts` is the example):

```sh
npx vitest --project ios
npx vitest --project android
```

The first run builds a development build, which takes some minutes and needs Xcode for iOS or the
Android SDK for Android; later runs reuse it. `npm test` runs the Node project, `node`, alone.

The app targets iOS and Android, so `npm run web`, which `create-expo-app` suggests as it finishes,
only says so and exits. Angular Native components can also render in a browser, set up as
https://ng-native.com/packages/web#beside-a-native-app describes.

`AGENTS.md` tells a coding agent how this framework differs from the web Angular it knows
(Claude Code reads it through `CLAUDE.md`). Add your own conventions to it as the app grows.

Docs: https://ng-native.com
