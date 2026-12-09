
import React, {
  useCallback,
  useEffect,
  useState,
} from "react";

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
import {
  fetchStoryRow,
  hydrateMoments,
} from "../../store/slices/momentsSlice";

import {
  readHomeCache,
  writeHomeCache,
} from "../../services/homeCache";
import { selectMomentGroups } from "../../store/selectors";

import MomentRing from "./MomentRing";
import MomentViewer from "./MomentViewer";
import { Avatar } from "../ui";
import MomentSkeleton from "./MomentSkeleton";

export default function MomentStrip({ onCreate, refreshKey }) {
  const dispatch = useDispatch();

  const groups = useSelector(selectMomentGroups) || [];

  const loading = useSelector(
    (state) => state.moments.status === "loading"
  );

  const lastFetchedAt = useSelector(
    (state) => state.moments.lastFetchedAt
  );

  const { user } = useAuth();

  const userId = user?.user_id;

  const [viewer, setViewer] = useState(null);

  // Fetch moments when screen gets focus.
  // Avoid unnecessary requests within 30 seconds.
  useFocusEffect(
   useCallback(() => {
    if (!userId) return;

    let active = true;

    const loadMoments = async () => {
      try {
        const cached = await readHomeCache(userId, "moments");

        if (
          active &&
          cached &&
          Array.isArray(cached.groups)
        ) {
          dispatch(hydrateMoments(cached));
        }

        if (!active) return;

        const fetchedAt = cached?.fetchedAt || lastFetchedAt || 0;

        if (
          !fetchedAt ||
          Date.now() - fetchedAt >= 30_000
        ) {
          dispatch(fetchStoryRow(userId));
        }
      } catch (error) {
        console.log("Moments cache error:", error?.message || error);

        if (active) {
          dispatch(fetchStoryRow(userId));
        }
      }
    };

    loadMoments();

    return () => {
      active = false;
    };
  }, [dispatch, lastFetchedAt, userId])
);

  // Explicit refresh from parent.
  useEffect(() => {
    if (!refreshKey || !userId) return;

    dispatch(fetchStoryRow(userId));
  }, [dispatch, refreshKey, userId]);

  // Open selected user's moments.
  const openGroup = useCallback((group) => {
    if (!group?.moments?.length) return;

    const firstUnviewed = group.moments.findIndex(
      (moment) => !moment.viewed
    );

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

  // Close viewer and refresh moments.
  const closeViewer = useCallback(() => {
    setViewer(null);

    if (userId) {
      dispatch(fetchStoryRow(userId));
    }
  }, [dispatch, userId]);

  // Refresh after moment mutation.
  const mutated = useCallback(() => {
    if (userId) {
      dispatch(fetchStoryRow(userId));
    }
  }, [dispatch, userId]);

  const myGroup = groups.find(
    (group) => group.is_mine
  );

  const others = groups.filter(
    (group) => !group.is_mine
  );

  return (
    <View className="py-2">

      {loading && groups.length === 0 ? (
        <MomentSkeleton />
      ) : (
        <>
          {/* Header */}
          <View className="flex-row items-center justify-between px-4 mb-2">

            <View className="flex-row items-center">
              <Ionicons
                name="sparkles"
                size={13}
                color="#247cff"
              />

              <Text className="text-white text-[13px] font-bold ml-1.5">
                Moments
              </Text>
            </View>

            <Text className="text-[#71809a] text-[11px]">
              24h
            </Text>

          </View>

          {/* Horizontal moments list */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: 16,
              gap: 16,
            }}
          >

            {/* My Moment */}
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
                    <Ionicons
                      name="add"
                      size={19}
                      color="#fff"
                    />
                  </View>

                </View>

                <Text className="text-[#8bb8ff] text-[11px] mt-1 font-semibold">
                  Add Moment
                </Text>

              </Pressable>
            )}

            {/* Other users' moments */}
            {others.map((group) => (
              <MomentRing
                key={group.user_id}
                group={group}
                onPress={() => openGroup(group)}
              />
            ))}

            {/* Empty state */}
            {!myGroup && others.length === 0 && (
              <Text className="text-[#71809a] text-[12px] py-6 pr-4">
                No moments yet from your network.
              </Text>
            )}

          </ScrollView>
        </>
      )}

      {/* Moment Viewer */}
      {viewer && (
        <MomentViewer
          visible={!!viewer}
          moments={viewer.moments}
          startIndex={viewer.index}
          owner={viewer.owner}
          viewerId={userId}
          onClose={closeViewer}
          onMutated={mutated}
        />
      )}

    </View>
  );
}
