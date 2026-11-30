// tailwind.config.js
module.exports = {
  content: [
    "./App.{js,jsx,ts,tsx}",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        bg: "#05070b",
        brand: "#247cff",
        brandLight: "#6aa8ff",
        ink: "#f3f6ff",
        muted: "#8d96a3",
        faint: "#5d6a80",
        surface: "#0d1527",
        authBg: "#05070b",
        authSurface: "#0f1727",
        line: "#17212c",
        danger: "#ff6b6b",
        success: "#43d9a3",
        pink: "#ed80dc",
      },
    },
  },
  plugins: [],
};