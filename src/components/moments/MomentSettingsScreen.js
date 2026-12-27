import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Switch,
  ActivityIndicator,
  Alert,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { MomentsAPI } from "../../api/moments";
import { useDispatch } from "react-redux";
import { useAuth } from "../../context/AuthContext";
import { refreshUnhiddenMomentGroup } from "../../store/slices/momentsSlice";
import { mediaUri, when } from "./momentUtils";
import ConfirmDialog from "./ConfirmDialog";

const ROWS = [
  ["comments_enabled", "Comments", "chatbubble-ellipses-outline"],
  ["reactions_enabled", "Reactions", "heart-outline"],
  ["viewers_visible", "Viewer List", "eye-outline"],
  ["notifications_enabled", "Notifications", "notifications-outline"],
];

export default function MomentSettingsScreen({ navigation }) {
  const dispatch = useDispatch();
  const { user } = useAuth();
  const userId = user?.user_id;
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState(null);
  const [hiddenMoments, setHiddenMoments] = useState([]);
  const [unhidingId, setUnhidingId] = useState(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveItems, setArchiveItems] = useState([]);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [restoringId, setRestoringId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await MomentsAPI.getSettings();
      setSettings(d.settings);
      const hidden = await MomentsAPI.hidden().catch(() => ({ moments: [] }));
      setHiddenMoments(hidden?.moments || []);
    } catch (e) {
      setSettings(null);
      Alert.alert("Unable to load", e.message || "Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleSetting = async (key, value) => {
    if (savingKey) return;
    const next = { ...settings, [key]: value };
    setSettings(next);
    setSavingKey(key);
    try {
      await MomentsAPI.saveSettings(next);
    } catch (e) {
      setSettings(settings);
      Alert.alert("Save failed", e.message || "Please try again.");
    } finally {
      setSavingKey(null);
    }
  };

  const unhide = async (moment) => {
    if (unhidingId) return;
    setUnhidingId(moment.id);
    try {
      await MomentsAPI.unhideOne(moment.id);
      setHiddenMoments((items) => items.filter((item) => String(item.id) !== String(moment.id)));
      if (userId) await dispatch(refreshUnhiddenMomentGroup({ userId, momentId: moment.id }));
    } catch (e) {
      Alert.alert("Failed", e.message || "Unable to unhide moment.");
    } finally {
      setUnhidingId(null);
    }
  };

  const loadArchive = async () => {
    if (!userId) return;
    setArchiveLoading(true);
    try {
      const response = await MomentsAPI.archive(userId);
      setArchiveItems(response?.moments || []);
    } catch (e) {
      Alert.alert("Archive error", e.message || "Unable to load archive.");
    } finally {
      setArchiveLoading(false);
    }
  };

  const toggleArchive = () => {
    const opening = !archiveOpen;
    setArchiveOpen(opening);
    if (opening) loadArchive();
  };

  const restore = async (moment) => {
    if (restoringId) return;
    setRestoringId(moment.id);
    try {
      await MomentsAPI.restoreOne(moment.id);
      setArchiveItems((items) => items.filter((item) => String(item.id) !== String(moment.id)));
    } catch (e) {
      Alert.alert("Restore failed", e.message || "Unable to restore moment.");
    } finally {
      setRestoringId(null);
    }
  };

  const deleteMoment = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      await MomentsAPI.remove(pendingDelete.id);
      setArchiveItems((items) =>
        items.filter((item) => String(item.id) !== String(pendingDelete.id)),
      );
      setPendingDelete(null);
    } catch (e) {
      Alert.alert("Delete failed", e.message || "Unable to delete moment.");
    } finally {
      setDeleting(false);
    }
  };

  const renderMoment = (moment, archived = false) => {
    const uri = mediaUri(moment);
    const busy = archived ? restoringId === moment.id : unhidingId === moment.id;
    return (
      <View key={String(moment.id)} className="flex-row items-center py-2">
        <View className="w-[58px] h-[58px] rounded-xl overflow-hidden bg-[#30363B] items-center justify-center">
          {uri ? (
            <Image source={{ uri }} className="w-full h-full" resizeMode="cover" />
          ) : (
            <Ionicons
              name={moment.moment_type === "video" ? "videocam-outline" : "image-outline"}
              size={23}
              color="#FFFFFF"
            />
          )}
          {moment.moment_type === "video" && (
            <View className="absolute inset-0 items-center justify-center bg-black/20">
              <Ionicons name="play-circle" size={24} color="#FFFFFF" />
            </View>
          )}
        </View>
        <View className="flex-1 ml-3 mr-2">
          <Text className="text-white text-[13px] font-semibold" numberOfLines={1}>
            {moment.caption || (archived ? "Archived Moment" : "Hidden Moment")}
          </Text>
          <Text className="text-[#929BA2] text-[11px] mt-1">
            {moment.moment_type || "Moment"}
            {moment.created_at ? " · " + when(moment.created_at) : ""}
          </Text>
        </View>
        {archived ? (
          <>
            <Pressable
              onPress={() => restore(moment)}
              disabled={!!restoringId || deleting}
              className="w-9 h-9 items-center justify-center"
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Ionicons name="refresh-outline" size={19} color="#FFFFFF" />
              )}
            </Pressable>
            <Pressable
              onPress={() => setPendingDelete(moment)}
              disabled={deleting || !!restoringId}
              className="w-9 h-9 items-center justify-center"
            >
              <Ionicons name="trash-outline" size={18} color="#FFFFFF" />
            </Pressable>
          </>
        ) : (
          <Pressable onPress={() => unhide(moment)} disabled={!!unhidingId} className="px-2 py-2">
            {busy ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text className="text-white text-xs font-semibold">Unhide</Text>
            )}
          </Pressable>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-[#1A1E21]">
      <View className="h-14 flex-row items-center px-3">
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={8}
          className="w-10 h-10 items-center justify-center"
        >
          <Ionicons name="arrow-back" size={23} color="#FFFFFF" />
        </Pressable>
        <Text className="flex-1 text-center text-white text-[16px] font-bold">Moments</Text>
        <View className="w-10" />
      </View>

      {loading || !settings ? (
        <ActivityIndicator color="#FFFFFF" className="mt-10" />
      ) : (
        <ScrollView
          style={{ backgroundColor: "#1A1E21" }}
          contentContainerClassName="px-4 pt-2 pb-12"
          showsVerticalScrollIndicator={false}
        >
          <Text className="text-white text-[16px] font-bold mb-2">Permissions</Text>
          {ROWS.map(([key, label, icon]) => (
            <View key={key} className="min-h-[52px] flex-row items-center">
              <Ionicons name={icon} size={21} color="#FFFFFF" />
              <Text className="flex-1 ml-3 text-white text-[14px] font-medium">{label}</Text>
              <Text className="text-white text-[11px] mr-2">{settings[key] ? "ON" : "OFF"}</Text>
              <Switch
                value={!!settings[key]}
                onValueChange={(value) => toggleSetting(key, value)}
                disabled={!!savingKey}
                trackColor={{ true: "transparent", false: "transparent" }}
                thumbColor="#FFFFFF"
                ios_backgroundColor="#525A60"
                style={{ transform: [{ scaleX: 0.88 }, { scaleY: 0.88 }] }}
              />
            </View>
          ))}

          <View className="h-px bg-[#41474B] my-3" />
          <View className="flex-row items-center mb-1">
            <Ionicons name="eye-off-outline" size={21} color="#FFFFFF" />
            <Text className="text-white text-[15px] font-bold ml-3">Hidden Moments</Text>
            <Text className="text-[#929BA2] text-xs ml-2">{hiddenMoments.length}</Text>
          </View>
          {hiddenMoments.length ? (
            hiddenMoments.map((moment) => renderMoment(moment))
          ) : (
            <Text className="text-[#929BA2] text-xs py-2">No hidden moments</Text>
          )}

          <View className="h-px bg-[#41474B] my-3" />
          <Pressable onPress={toggleArchive} className="flex-row items-center py-2">
            <Ionicons name="archive-outline" size={21} color="#FFFFFF" />
            <Text className="flex-1 text-white text-[15px] font-bold ml-3">Archive</Text>
            <Text className="text-[#929BA2] text-xs mr-2">{archiveItems.length}</Text>
            <Ionicons
              name={archiveOpen ? "chevron-up" : "chevron-down"}
              size={18}
              color="#FFFFFF"
            />
          </Pressable>
          {archiveOpen &&
            (archiveLoading ? (
              <ActivityIndicator color="#FFFFFF" className="py-4" />
            ) : archiveItems.length ? (
              archiveItems.map((moment) => renderMoment(moment, true))
            ) : (
              <Text className="text-[#929BA2] text-xs py-2">Archive is empty</Text>
            ))}
        </ScrollView>
      )}
      <ConfirmDialog
        visible={!!pendingDelete}
        title={deleting ? "Deleting…" : "Delete moment?"}
        message="This moment will be permanently removed. This cannot be undone."
        confirmText={deleting ? "…" : "Delete"}
        cancelText="Cancel"
        danger
        onCancel={() => {
          if (!deleting) setPendingDelete(null);
        }}
        onConfirm={deleteMoment}
      />
    </SafeAreaView>
  );
}
