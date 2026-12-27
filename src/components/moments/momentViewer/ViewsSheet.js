import { useEffect, useState } from "react";
import { View, Text, ScrollView, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Avatar } from "../../ui";
import { MomentsAPI } from "../../../api/moments";
import { when } from "../momentUtils";
import { Sheet } from "./helpers";

// ==================================================
// VIEWS SHEET
// ==================================================
export const ViewsSheet = ({ visible, moment, onClose }) => {
  const [list, setList] = useState([]);
  const [likes, setLikes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!visible || !moment?.id) return;

    let active = true;
    setLoading(true);
    setErr("");

    Promise.all([MomentsAPI.viewers(moment.id), MomentsAPI.reactions(moment.id)])
      .then(([viewsData, reactionsData]) => {
        if (!active) return;
        setList(viewsData.viewers || []);
        setLikes(
          (reactionsData.reactions || [])
            .filter((reaction) => reaction.reaction === "❤️")
            .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)),
        );
      })
      .catch((e) => {
        if (active) setErr(e.message || "Unable to load status activity.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [visible, moment?.id]);

  return (
    <Sheet visible={visible} onClose={onClose} title="Status activity" backgroundColor="#1A1B1F">
      <ScrollView style={{ maxHeight: 440 }} contentContainerClassName="px-5 gap-3 pb-5">
        <View className="flex-row items-center justify-between mt-1 mb-1">
          <Text className="text-white text-[13px] font-bold">Views ({list.length})</Text>
          <Text className="text-[#9AA3B2] text-[11px]">❤️ {likes.length} likes</Text>
        </View>

        {loading && <ActivityIndicator color="#247cff" />}

        {err && <Text className="text-[#ff6b6b] text-[12px] text-center py-3">{err}</Text>}

        {!loading && !err && !list.length && (
          <Text className="text-[#71809a] text-[12px] py-2">No views yet.</Text>
        )}

        {list.map((v) => (
          <View
            key={v.user_id}
            className="flex-row items-center"
            style={{ paddingHorizontal: 12, paddingVertical: 10 }}
          >
            <View
              style={{
                width: 46,
                height: 46,
                borderRadius: 23,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {v.has_active_status ? (
                <LinearGradient
                  colors={
                    v.has_unseen_status
                      ? ["#FFFFFF", "#C9D3FF", "#343B9A", "#020662", "#111A79", "#FFFFFF"]
                      : ["#AEB4BE", "#777F8B", "#505762", "#353B44", "#505762", "#AEB4BE"]
                  }
                  locations={[0, 0.22, 0.43, 0.68, 0.88, 1]}
                  start={{ x: 0.05, y: 0 }}
                  end={{ x: 0.95, y: 1 }}
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 23,
                    padding: 2.5,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <View
                    style={{
                      width: 41,
                      height: 41,
                      borderRadius: 21,
                      overflow: "hidden",
                      borderWidth: 2,
                      borderColor: "#1A1B1F",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Avatar uri={v.profile_photo} name={v.name || v.username} size={37} />
                  </View>
                </LinearGradient>
              ) : (
                <Avatar uri={v.profile_photo} name={v.name || v.username} size={40} />
              )}
            </View>
            <View className="ml-3 flex-1">
              <Text className="text-white text-[14px] font-semibold" numberOfLines={1}>
                {v.name || v.username}
              </Text>
              <Text className="text-[#87909D] text-[12px]" numberOfLines={1}>
                @{v.username || "user"}
              </Text>
              <Text className="text-[#68717E] text-[10px]" numberOfLines={1}>
                ID: {v.user_id}
              </Text>
            </View>
            <View
              style={{
                alignItems: "flex-end",
                justifyContent: "center",
                marginLeft: 8,
                minWidth: 48,
              }}
            >
              <Text style={{ color: "#AAB4C3", fontSize: 10, marginBottom: 5 }}>
                {when(v.viewed_at)}
              </Text>
              <Ionicons
                name={
                  likes.some((item) => String(item.user_id) === String(v.user_id))
                    ? "heart"
                    : "heart-outline"
                }
                size={22}
                color={
                  likes.some((item) => String(item.user_id) === String(v.user_id))
                    ? "#E52D50"
                    : "#7D8795"
                }
              />
            </View>
          </View>
        ))}
      </ScrollView>
    </Sheet>
  );
};
