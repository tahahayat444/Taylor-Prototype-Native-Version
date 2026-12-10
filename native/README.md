# Taylor the Turtle (Expo)

This is the separate React Native application. The original Vite applications remain in their existing folders and continue to build independently.

## Run a preview

```sh
npm install
npm run web
```

Expo opens the React Native screens in a browser using React Native Web. This is useful for a quick visual preview; final touch behavior, native audio, and SVG rendering should also be checked on an iPad and an Android tablet.

## Build the web app

```sh
npm run build:web
```

Expo creates a static web export in `dist/` with relative asset paths, as required for Board packaging. The GitHub Pages workflow publishes this app at `apps/native/` alongside the original Vite game apps. For a local build that matches the Pages subpath, set `EXPO_BASE_URL` before running the command:

```sh
EXPO_BASE_URL=/Taylor-Prototype-Native-Version/apps/native npm run build:web
```

## Package for Board

Board packages require a Piece Set `model.tflite` file from the developer portal and a reverse-domain package ID. Build with the relative default path, then pack with the model and your chosen ID:

```sh
npm run build:web
web-pack dist --package-id fun.board.yourgame --name "Taylor the Turtle" --model /path/to/model.tflite
```

Commit the generated `board.config.json` so future packages retain the same app ID. Install the resulting `.webapp.zip` on a Board with `board-connect`; see the [Board build and deploy guide](https://docs.dev.board.fun/web/getting-started/build-and-deploy).

The Android and iOS apps can still be run separately with Expo.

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
