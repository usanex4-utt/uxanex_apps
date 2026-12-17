import React, { useCallback, useEffect, useState } from "react";
import { View, Text, Pressable, ScrollView, Switch, ActivityIndicator, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { MomentsAPI } from "../../api/moments";
import { useDispatch } from "react-redux";
import { useAuth } from "../../context/AuthContext";
import { refreshUnhiddenMomentGroup } from "../../store/slices/momentsSlice";

const ROWS = [
  ["comments_enabled", "Comments", "Allow others to comment on your moments", "chatbubble-ellipses-outline", "#62B6FF"],
  ["reactions_enabled", "Reactions", "Allow others to react to your moments", "heart-outline", "#FF6B91"],
  ["viewers_visible", "Viewer list", "Let you see who viewed your moments", "eye-outline", "#A78BFA"],
  ["notifications_enabled", "Notifications", "Notify me about moment reactions & comments", "notifications-outline", "#F5B84B"],
];

export default function MomentSettingsScreen({ navigation }) {
  const dispatch = useDispatch();
  const { user } = useAuth();
  const userId = user?.user_id;
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hiddenMoments, setHiddenMoments] = useState([]);
  const [unhidingId, setUnhidingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await MomentsAPI.getSettings();
      setSettings(d.settings);
      try {
        const hidden = await MomentsAPI.hidden();
        setHiddenMoments(hidden?.moments || []);
      } catch { setHiddenMoments([]); }
    } catch { setSettings(null); }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const update = (patch) => setSettings((s) => ({ ...s, ...patch }));

  const unhide = async (moment) => {
    if (unhidingId) return;
    setUnhidingId(moment.id);
    try {
      await MomentsAPI.unhideOne(moment.id);
      setHiddenMoments((items) => items.filter((item) => String(item.id) !== String(moment.id)));
      if (userId) {
        const result = await dispatch(refreshUnhiddenMomentGroup({ userId, momentId: moment.id }));
        if (refreshUnhiddenMomentGroup.rejected.match(result)) {
          console.log("Unhide status refresh failed:", result.payload || result.error?.message);
        }
      }
      Alert.alert("Unhidden", "This status will appear on Home again.");
    } catch (e) {
      Alert.alert("Failed", e.message || "Unable to unhide status.");
    } finally {
      setUnhidingId(null);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      await MomentsAPI.saveSettings(settings);
      Alert.alert("Saved", "Settings updated.");
    } catch (e) { Alert.alert("Failed", e.message); }
    setSaving(false);
  };

  return (
    <SafeAreaView className="flex-1 bg-[#1A1E21]">
      <View className="h-14 flex-row items-center px-3">
        <Pressable onPress={() => navigation.goBack()} hitSlop={8}
          className="w-10 h-10 rounded-full bg-[#3A3A3A] items-center justify-center">
          <Ionicons name="chevron-back" size={22} color="#fff" />
        </Pressable>
        <Text className="flex-1 text-center text-white text-[16px] font-bold">Moments</Text>
        <Pressable onPress={save} disabled={!settings || saving}
          className="w-10 h-10 rounded-full bg-[#247cff] items-center justify-center
                     active:opacity-80">
          {saving ? <ActivityIndicator size="small" color="#fff" />
            : <Ionicons name="checkmark" size={20} color="#fff" />}
        </Pressable>
      </View>

      {loading || !settings
        ? <ActivityIndicator color="#247cff" className="mt-10" />
        : <ScrollView style={{ backgroundColor: "#1A1E21" }} contentContainerClassName="px-4 pt-2 pb-12 gap-2">
            <View className="mb-2">
              <Text className="text-white text-[18px] font-extrabold mb-1">Permissions</Text>
              <Text className="text-[#71809a] text-[12px]">
                Control how others interact with your moments.
              </Text>
            </View>
            {ROWS.map(([k, label, sub, icon, iconColor]) => (
              <View key={k} className="flex-row items-center p-4 rounded-2xl
                                       bg-[#353535] border border-[#414141]">
                <View className="w-11 h-11 rounded-2xl items-center justify-center mr-3"
                  style={{ backgroundColor: iconColor + "22" }}>
                  <Ionicons name={icon} size={22} color={iconColor} />
                </View>
                <View className="flex-1 pr-3">
                  <Text className="text-white text-[14px] font-semibold">{label}</Text>
                  <Text className="text-[#71809a] text-[11px] mt-0.5">{sub}</Text>
                </View>
                <Switch value={!!settings[k]} onValueChange={(v) => update({ [k]: v })}
                  trackColor={{ true: "#247cff", false: "#33415c" }} />
              </View>
            ))}
            <View className="mt-4 mb-1">
              <View className="flex-row items-center mb-1">
                <View className="w-9 h-9 rounded-xl bg-[#A78BFA]/20 items-center justify-center mr-2">
                  <Ionicons name="eye-off-outline" size={20} color="#B9A2FF" />
                </View>
                <Text className="text-white text-[18px] font-extrabold">Hidden statuses</Text>
              </View>
              <Text className="text-[#71809a] text-[12px]">
                Statuses you hide are saved here. Unhide them to show them on Home again.
              </Text>
            </View>
            {hiddenMoments.length === 0 ? (
              <Text className="text-[#71809a] text-[12px] px-1 py-3">No hidden statuses.</Text>
            ) : hiddenMoments.map((moment) => (
              <View key={String(moment.id)} className="flex-row items-center p-3 rounded-2xl bg-[#353535] border border-[#414141]">
                <View className="flex-1 pr-3">
                  <Text className="text-white text-[13px] font-semibold" numberOfLines={2}>
                    {moment.caption || "Status"}
                  </Text>
                  <Text className="text-[#71809a] text-[11px] mt-1">
                    {moment.moment_type || "Moment"}
                  </Text>
                </View>
                <Pressable
                  onPress={() => unhide(moment)}
                  disabled={!!unhidingId}
                  className="px-3 py-2 rounded-xl bg-[#247cff]/25"
                >
                  {unhidingId === moment.id
                    ? <ActivityIndicator size="small" color="#8fb4ff" />
                    : <Text className="text-[#8fb4ff] text-[12px] font-semibold">Unhide</Text>}
                </Pressable>
              </View>
            ))}
            <Pressable onPress={() => navigation.navigate("MomentArchive")}
              className="flex-row items-center p-4 rounded-2xl bg-[#353535]
                         border border-[#414141] active:opacity-80">
              <View className="w-11 h-11 rounded-2xl bg-[#8FB4FF]/20 items-center justify-center">
                <Ionicons name="archive-outline" size={22} color="#8fb4ff" />
              </View>
              <Text className="flex-1 ml-3 text-white text-[14px] font-semibold">
                Archive
              </Text>
              <Ionicons name="chevron-forward" size={16} color="#8493ab" />
            </Pressable>
          </ScrollView>}
    </SafeAreaView>
  );
}