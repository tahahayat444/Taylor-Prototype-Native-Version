# Taylor the Turtle (Expo)

This is the separate React Native application. The original Vite applications remain in their existing folders and continue to build independently.

## Run a preview

```sh
npm install
npm run web
```

Expo opens the React Native screens in a browser using React Native Web. This is useful for a quick visual preview; final touch behavior, native audio, and SVG rendering should also be checked on an iPad and an Android tablet.

The GitHub Pages workflow publishes an installable web app at `apps/native/` alongside the original Vite game apps. On Android Chrome, open the app link and use **Install app** (or **Add to Home screen**) in the browser menu to install it on a tablet.

To build the web app locally, run:

```sh
npm run build:web
```

The static export in `dist/` includes the PWA manifest, offline service worker, and app icons. For the GitHub Pages subpath, set `EXPO_BASE_URL` when building:

```sh
EXPO_BASE_URL=/Taylor-Prototype-Native-Version/apps/native npm run build:web
```

To preview on a device with Expo Go, run:

```sh
npx expo start --tunnel
```

Scan the QR code with Expo Go. The app is configured for landscape orientation.

## Verify and build

```sh
npx tsc --noEmit
npx expo export --platform android
npx expo export --platform ios
```

Build signed store binaries with EAS Build after configuring the app identifiers and signing credentials.

## Implementation notes

- Game screens use native React Native components, with `react-native-svg` components for the existing vector illustrations.
- Game actions retain tap controls and add direct drag/swipe gestures for safety items, the Bandage Buddy rider and bandages, wardrobe pieces, cleanup objects, and Taylor's teeth. Bandage placement gives distinct feedback on the injury, elsewhere on the arm, and on the ground.
- Dress Up keeps the original neutral wardrobe treatment; clothing choices are unframed and can be scrolled or dragged onto Taylor.
- The game logic and art are bundled locally; the app does not load the web project or use a WebView.
- The Nunito font is bundled as a native-compatible TTF and licensed under the SIL Open Font License.
- Button tones, placement feedback, and the continuous brushing effect are bundled as local audio files.
- The app is currently landscape-only. Adaptive composition for differing tablet aspect ratios is intentionally deferred.
- Microsoft Clarity from the web shell is not included in the native application.
