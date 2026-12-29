import { StyleSheet } from "react-native";
import { textShadow } from "../../../theme/textShadow";

export const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#05070b",
    zIndex: 9998,
    elevation: 9998,
  },

  fill: {
    flex: 1,
  },

  center: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },

  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1e2534",
  },

  initial: {
    color: "#fff",
    fontWeight: "800",
  },

  name: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "800",
    marginTop: 20,
    ...textShadow("#000", 6),
  },

  nameCompact: {
    fontSize: 20,
    marginTop: 10,
  },

  status: {
    color: "#cbd5e1",
    fontSize: 15,
    marginTop: 8,
    ...textShadow("#000", 6),
  },

  topBar: {
    position: "absolute",
    left: 16,
    right: 16,
    alignItems: "center",
  },

  pill: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
    backgroundColor: "rgba(0,0,0,0.45)",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    overflow: "hidden",
  },

  // Android draws video on a SurfaceView, which cannot be clipped to round
  // corners, so the video sits inside a rounded frame.
  pip: {
    position: "absolute",
    borderRadius: 8, // rounded-lg
    borderWidth: 3,
    borderColor: "#000",
    backgroundColor: "#000",
    zIndex: 20,
    elevation: 20,
  },

  controls: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 30,
    elevation: 30,
  },

  button: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(40,48,64,0.85)",
  },

  buttonActive: {
    backgroundColor: "rgba(255,255,255,0.92)",
  },

  buttonDanger: {
    backgroundColor: "#e53950",
  },

  pressed: {
    opacity: 0.7,
  },

  hangupIcon: {
    transform: [{ rotate: "135deg" }],
  },
});
