const path = require("path");
const { getDefaultConfig, mergeConfig } = require("@react-native/metro-config");

const projectRoot = __dirname;
const libraryRoot = path.resolve(projectRoot, "..");
const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports = mergeConfig(getDefaultConfig(projectRoot), {
  watchFolders: [libraryRoot],
  resolver: {
    blockList: [new RegExp(`^${escape(path.join(libraryRoot, "node_modules"))}\\/.*$`)],
    nodeModulesPaths: [path.join(projectRoot, "node_modules")],
    extraNodeModules: {
      "react-native-biometrics-kit": libraryRoot,
      react: path.join(projectRoot, "node_modules", "react"),
      "react-native": path.join(projectRoot, "node_modules", "react-native"),
    },
  },
});
