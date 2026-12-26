// src/suppressWarnings.js
// MUST be the very first import in App.js (before anything that calls
// StyleSheet.create with shadow* props — e.g. react-native-tab-view).

const SUPPRESSED_PATTERNS = [
  "pointerEvents is deprecated",
  "`useNativeDriver` is not supported",
  '"shadow*" style props are deprecated',
  "style.resizeMode is deprecated",
  "textShadow* style props are deprecated",
  "Feed service unavailable",
];

const isSuppressed = (args) => {
  const first = typeof args[0] === "string" ? args[0] : "";
  return SUPPRESSED_PATTERNS.some((p) => first.includes(p));
};

const _origWarn = console.warn;
const _origError = console.error;

console.warn = (...args) => {
  if (isSuppressed(args)) return;
  _origWarn.apply(console, args);
};

console.error = (...args) => {
  if (isSuppressed(args)) return;
  _origError.apply(console, args);
};

// Release builds: debug logging costs time on the JS thread.
// warn/error are left untouched.
if (!__DEV__) {
  console.log = console.info = console.debug = () => {};
}
