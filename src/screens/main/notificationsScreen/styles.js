import { StyleSheet } from "react-native";

// ============================================================
// Styles
// ============================================================
export const styles = StyleSheet.create({
  toastWrapper: {
    position: "absolute",
    bottom: 32,
    left: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 9999,
    elevation: 20,
    pointerEvents: "box-none",
  },

  toastInner: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: "#111923",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    pointerEvents: "none",
  },
});
