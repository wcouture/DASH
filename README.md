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

Open **Style** on the home or setup screen to preview a design and color. Choose **Apply background**
to use it across DASH, or apply **Default** to restore the original backgrounds. The choice is saved
on this device and isn't synced to your account or your partner.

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
