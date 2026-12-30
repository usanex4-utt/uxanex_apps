import { useCallback } from "react";
import { Alert } from "react-native";
import { useDispatch } from "react-redux";
import { api } from "../../../api/client";
import { EP } from "../../../api/endpoints";
import { removeFeedItem } from "../../../store/slices/reelsSlice";

/**
 * Menu actions: not-interested, report, delete.
 */
export function useReelsMenu({ setSheet }) {
  const dispatch = useDispatch();

  const notInterested = useCallback(
    async (reel) => {
      setSheet(null);
      dispatch(removeFeedItem(reel.id));
      try {
        await api(EP.reelNotInterested(reel.id), { method: "POST" });
      } catch {}
    },
    [dispatch, setSheet],
  );

  const interested = useCallback(
    async (reel) => {
      if (!reel?.id) return;
      setSheet(null);
      try {
        await api(EP.reelInterested(reel.id), { method: "POST" });
      } catch (e) {
        Alert.alert("Could not update preference", e?.message || "Please try again.");
      }
    },
    [setSheet],
  );

  const report = useCallback(
    async (reel, reason) => {
      setSheet(null);
      try {
        await api(EP.reelReport(reel.id), {
          method: "POST",
          body: { reason: reason || "inappropriate", description: "" },
        });
        Alert.alert("Thanks", "Your report was submitted.");
      } catch (e) {
        Alert.alert("Could not report", e.message);
      }
    },
    [setSheet],
  );

  const remove = useCallback(
    (reel) => {
      setSheet(null);
      Alert.alert("Delete reel", "This cannot be undone.", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await api(EP.reelDelete(reel.id), { method: "DELETE" });
              dispatch(removeFeedItem(reel.id));
            } catch (e) {
              Alert.alert("Could not delete", e.message);
            }
          },
        },
      ]);
    },
    [dispatch, setSheet],
  );

  return { interested, notInterested, report, remove };
}
