import { Platform } from "react-native";

// On slow networks expo-font (fontfaceobserver) gives up after 6000ms and rejects, even though
// the browser keeps downloading the font and applies it when it arrives.
if (Platform.OS === "web" && typeof window !== "undefined") {
  window.addEventListener("unhandledrejection", (event) => {
    if (!/\d+ms timeout exceeded/.test(event.reason?.message || "")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  });
}
