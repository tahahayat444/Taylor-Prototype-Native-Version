// SVGR config used by react-native-svg-transformer when it turns .svg files into components.
//
// SVGO minifies every file's internal ids to "a", "b", "c"... On web all SVGs live in one
// page, so url(#a) in one picture can resolve to another picture's pattern/filter (e.g. the
// Clean Up cups showed the crumpled-paper image). prefixIds makes each file's ids unique by
// prefixing them with the file's path inside the project.
const path = require('path');

module.exports = {
  native: true,
  plugins: ['@svgr/plugin-svgo', '@svgr/plugin-jsx'],
  svgoConfig: {
    plugins: [
      {
        // Same overrides as react-native-svg-transformer's built-in defaults.
        name: 'preset-default',
        params: {
          overrides: {
            inlineStyles: { onlyMatchedOnce: false },
            removeViewBox: false,
            removeUnknownsAndDefaults: false,
            convertColors: false,
          },
        },
      },
      {
        name: 'prefixIds',
        params: {
          prefix: (_node, info) =>
            `${path.relative(__dirname, info?.path ?? 'svg').replace(/[^a-zA-Z0-9]/g, '_')}__`,
        },
      },
    ],
  },
};
