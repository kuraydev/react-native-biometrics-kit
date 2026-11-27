const icons = {
  alert: require("./alert.png"),
  check: require("./check.png"),
  "check-heavy": require("./check-heavy.png"),
  chev: require("./chev.png"),
  clock: require("./clock.png"),
  dash: require("./dash.png"),
  faceid: require("./faceid.png"),
  "faceid-thin": require("./faceid-thin.png"),
  fingerprint: require("./fingerprint.png"),
  "fingerprint-thin": require("./fingerprint-thin.png"),
  info: require("./info.png"),
  key: require("./key.png"),
  list: require("./list.png"),
  moon: require("./moon.png"),
  plus: require("./plus.png"),
  search: require("./search.png"),
  sun: require("./sun.png"),
  trash: require("./trash.png"),
  x: require("./x.png"),
};

export type IconName = keyof typeof icons;

export default icons;
