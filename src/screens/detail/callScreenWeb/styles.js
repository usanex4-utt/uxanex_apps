import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#05070b",
    zIndex: 9998,
    elevation: 9998,
  },

  audioFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },

  bigAvatar: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "#1e2534",
  },

  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
  },

  bigInitial: {
    color: "#fff",
    fontSize: 56,
    fontWeight: "800",
  },

  peerName: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "800",
    marginTop: 20,
  },

  stateLabel: {
    color: "#9aa7bb",
    fontSize: 15,
    marginTop: 8,
  },

  pip: {
    position: "absolute",
    width: 110,
    height: 150,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.4)",
    backgroundColor: "#000",
  },

  screenPip: {
    width: 180,
    height: 130,
  },

  sharingLabel: {
    position: "absolute",
    bottom: 5,
    left: 5,
    right: 5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 5,
    borderRadius: 7,
    backgroundColor: "rgba(109,40,217,0.9)",
  },

  sharingLabelText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "700",
  },

  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    paddingVertical: 12,
  },

  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },

  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#22c55e",
  },

  durationTop: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },

  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingVertical: 24,
  },

  controlsPanel: {
    alignItems: "center",
    gap: 12,
  },

  row: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 14,
  },

  circle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },

  smallCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.18)",
  },

  smallActive: {
    backgroundColor: "#64748b",
  },

  screenActive: {
    backgroundColor: "#7c3aed",
  },

  circleRed: {
    backgroundColor: "#e53950",
  },

  circleGreen: {
    backgroundColor: "#22c55e",
  },

  screenStatus: {
    color: "#ddd6fe",
    fontSize: 12,
    fontWeight: "600",
  },
});
