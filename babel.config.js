module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: [
      // Required for React 19
      "react-native-reanimated/plugin",
    ],
  };
};
