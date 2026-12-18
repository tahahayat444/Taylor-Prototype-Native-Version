
# Taylor the Turtle Prototype

An educational 2D game for toddlers with an opening menu and five tap and drag based games.

## Project layout

- [`native/`](./native/README.md): the game. An Expo / React Native app that runs on iOS and Android tablets and on the web (React Native Web).
- `index.html`: the website's home page, which forwards visitors to the game.
- `.github/workflows/deploy-pages.yml`: builds the web version of `native/` and publishes it to GitHub Pages on every push to `main`.
- `design-source/`: original design files, screenshots, voice recordings and music kept for reference. The game does not load anything from this folder.
