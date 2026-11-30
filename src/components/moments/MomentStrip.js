import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useDispatch, useSelector } from "react-redux";

import { useAuth } from "../../context/AuthContext";
import { fetchStoryRow } from "../../store/slices/momentsSlice";
import { selectMomentGroups } from "../../store/selectors";

import MomentRing from "./MomentRing";
import MomentViewer from "./MomentViewer";
import { Avatar } from "../ui";
import MomentSkeleton from "./MomentSkeleton";

export default function MomentStrip({ onCreate, refreshKey }) {
  const dispatch = useDispatch();
  const groups = useSelector(selectMomentGroups) || [];
  const loading = useSelector((state) => state.moments.status === "loading");
  const lastFetchedAt = useSelector((s) => s.moments.lastFetchedAt);
  const { user } = useAuth();

  const [viewer, setViewer] = useState(null);

  // ── Single focus effect (throttled to 30s) ─────────────────
  useFocusEffect(
    useCallback(() => {
      if (Date.now() - lastFetchedAt < 30_000) return;
      dispatch(fetchStoryRow());
    }, [dispatch, lastFetchedAt])
  );

  // ── Explicit refresh from parent ─────────────────────────
  useEffect(() => {
    if (!refreshKey) return;
    dispatch(fetchStoryRow());
  }, [dispatch, refreshKey]);

  const openGroup = useCallback((group) => {
    if (!group?.moments?.length) return;
    const firstUnviewed = group.moments.findIndex((m) => !m.viewed);
    setViewer({
      moments: group.moments,
      index: Math.max(0, firstUnviewed),
      owner: {
        user_id: group.user_id,
        name: group.name,
        username: group.username,
        profile_photo: group.profile_photo,
      },
    });
  }, []);

  const closeViewer = useCallback(() => {
    setViewer(null);
    dispatch(fetchStoryRow());
  }, [dispatch]);

  const mutated = useCallback(() => {
    dispatch(fetchStoryRow());
  }, [dispatch]);

  const myGroup = groups.find((g) => g.is_mine);
  const others = groups.filter((g) => !g.is_mine);

  return (
    <View className="py-2">
      {loading && groups.length === 0 ? (
        <MomentSkeleton />
      ) : (
        <>
          <View className="flex-row items-center justify-between px-4 mb-2">
            <View className="flex-row items-center">
              <Ionicons name="sparkles" size={13} color="#247cff" />
              <Text className="text-white text-[13px] font-bold ml-1.5">
                Moments
              </Text>
            </View>
            <Text className="text-[#71809a] text-[11px]">24h</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 16 }}
          >
            {myGroup ? (
              <MomentRing
                group={myGroup}
                onPress={() => openGroup(myGroup)}
                onAdd={onCreate}
              />
            ) : (
              <Pressable
                onPress={onCreate}
                style={{ alignItems: "center" }}
                className="active:opacity-80"
              >
                <View
                  style={{
                    width: 74,
                    height: 74,
                    borderRadius: 37,
                    borderWidth: 3,
                    borderColor: "rgba(36,124,255,0.35)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Avatar
                    uri={user?.profile_photo}
                    name={user?.name || user?.username}
                    size={64}
                  />
                  <View
                    style={{
                      position: "absolute",
                      right: -2,
                      bottom: -2,
                      width: 25,
                      height: 25,
                      borderRadius: 13,
                      backgroundColor: "#247cff",
                      alignItems: "center",
                      justifyContent: "center",
                      borderWidth: 2,
                      borderColor: "#05070b",
                    }}
                  >
                    <Ionicons name="add" size={19} color="#fff" />
                  </View>
                </View>
                <Text className="text-[#8bb8ff] text-[11px] mt-1 font-semibold">
                  Add Moment
                </Text>
              </Pressable>
            )}

            {others.map((group) => (
              <MomentRing
                key={group.user_id}
                group={group}
                onPress={() => openGroup(group)}
              />
            ))}

            {!myGroup && others.length === 0 && (
              <Text className="text-[#71809a] text-[12px] py-6 pr-4">
                No moments yet from your network.
              </Text>
            )}
          </ScrollView>
        </>
      )}

      {viewer && (
        <MomentViewer
          visible={!!viewer}
          moments={viewer.moments}
          startIndex={viewer.index}
          owner={viewer.owner}
          viewerId={user?.user_id}
          onClose={closeViewer}
          onMutated={mutated}
        />
      )}
    </View>
  );
}