
import React, {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  View,
  Text,
  Pressable,
  FlatList,
  Image,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { MomentsAPI } from "../../api/moments";
import { useAuth } from "../../context/AuthContext";

import { mediaUri, when } from "./momentUtils";
import ConfirmDialog from "./ConfirmDialog";

// Notification helper
const notify = (title, msg) => {
  if (Platform.OS === "web") {
    window.alert(
      `${title}\n\n${msg || ""}`.trim()
    );
  } else {
    Alert.alert(title, msg);
  }
};

export default function MomentArchiveScreen({
  navigation,
}) {
  const { user } = useAuth();

  const userId = user?.user_id;

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [pending, setPending] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [restoringId, setRestoringId] = useState(null);

  // Load archived moments.
  const load = useCallback(async () => {
    if (!userId) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const response = await MomentsAPI.archive(userId);

      setItems(response?.moments || []);
    } catch (error) {
      console.error(
        "Moment archive loading failed:",
        error
      );

      notify(
        "Error",
        error?.message || "Unable to load archive."
      );
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  // Restore archived moment.
  const restore = useCallback(
    async (moment) => {
      if (!userId || restoringId) return;

      setRestoringId(moment.id);

      try {
        await MomentsAPI.restoreOne(moment.id);

        setItems((current) =>
          current.filter(
            (item) => item.id !== moment.id
          )
        );

        notify(
          "Restored",
          "Moment restored successfully."
        );
      } catch (error) {
        notify(
          "Restore failed",
          error?.message || "Unable to restore moment."
        );
      } finally {
        setRestoringId(null);
      }
    },
    [userId, restoringId]
  );

  // Open delete confirmation.
  const askDelete = useCallback((moment) => {
    setPending(moment);
  }, []);

  // Permanently delete archived moment.
  const executeDelete = useCallback(async () => {
    if (!pending || deleting || !userId) return;

    setDeleting(true);

    try {
      await MomentsAPI.remove(pending.id);

      setItems((current) =>
        current.filter(
          (item) => item.id !== pending.id
        )
      );

      setPending(null);

      notify(
        "Deleted",
        "Moment permanently deleted."
      );
    } catch (error) {
      setPending(null);

      notify(
        "Delete failed",
        error?.message || "Unable to delete moment."
      );
    } finally {
      setDeleting(false);
    }
  }, [pending, deleting, userId]);

  // Archive item renderer.
  const renderItem = useCallback(
    ({ item: moment }) => {
      const uri = mediaUri(moment);

      const isRestoring =
        restoringId === moment.id;

      return (
        <View
          className="flex-row items-center p-3 rounded-2xl bg-white/4 border border-white/8"
        >

          {/* Thumbnail */}
          {uri ? (
            <Image
              source={{ uri }}
              className="w-14 h-14 rounded-xl bg-black"
              resizeMode="cover"
            />
          ) : (
            <View className="w-14 h-14 rounded-xl bg-white/8 items-center justify-center">
              <Ionicons
                name="text-outline"
                size={22}
                color="#8fb4ff"
              />
            </View>
          )}

          {/* Moment information */}
          <View className="flex-1 ml-3">

            <Text
              className="text-white text-[13px] font-semibold"
              numberOfLines={1}
            >
              {moment.caption || "Moment"}
            </Text>

            <Text className="text-[#71809a] text-[11px] mt-0.5">
              {moment.moment_type} · {when(moment.created_at)}
            </Text>

          </View>

          {/* Restore */}
          <Pressable
            onPress={() => restore(moment)}
            disabled={!!restoringId || deleting}
            hitSlop={6}
            className="w-9 h-9 rounded-full bg-white/8 items-center justify-center active:opacity-70"
          >
            {isRestoring ? (
              <ActivityIndicator
                size="small"
                color="#8fb4ff"
              />
            ) : (
              <Ionicons
                name="refresh-outline"
                size={16}
                color="#8fb4ff"
              />
            )}
          </Pressable>

          {/* Delete */}
          <Pressable
            onPress={() => askDelete(moment)}
            disabled={deleting || !!restoringId}
            hitSlop={6}
            className="w-9 h-9 rounded-full items-center justify-center ml-2 active:opacity-70"
          >
            <Ionicons
              name="trash-outline"
              size={15}
              color="#ffffff"
            />
          </Pressable>

        </View>
      );
    },
    [restore, askDelete, restoringId, deleting]
  );

  return (
    <SafeAreaView className="flex-1 bg-[#05070b]">

      {/* Header */}
      <View className="h-14 flex-row items-center px-3">

        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={8}
          className="w-10 h-10 rounded-full bg-white/8 items-center justify-center"
        >
          <Ionicons
            name="chevron-back"
            size={22}
            color="#fff"
          />
        </Pressable>

        <Text className="flex-1 text-center text-white text-[16px] font-bold">
          Archive
        </Text>

        <View className="w-10" />

      </View>

      {/* Loading */}
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator
            color="#247cff"
            size="large"
          />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(moment) =>
            String(moment.id)
          }
          renderItem={renderItem}
          contentContainerClassName="px-4 pb-16 gap-3"
          showsVerticalScrollIndicator={false}

          // Pull to refresh
          refreshing={loading}
          onRefresh={load}

          // Empty state
          ListEmptyComponent={
            <View className="items-center pt-24 px-10">

              <Ionicons
                name="archive-outline"
                size={40}
                color="#5d6a80"
              />

              <Text className="text-white text-[16px] font-bold mt-4">
                Archive is empty
              </Text>

              <Text className="text-[#71809a] text-[12px] text-center mt-2">
                Archived moments will appear here.
              </Text>

            </View>
          }
        />
      )}

      {/* Delete confirmation */}
      <ConfirmDialog
        visible={!!pending}
        title={
          deleting
            ? "Deleting…"
            : "Delete moment?"
        }
        message="This moment will be permanently removed. This cannot be undone."
        confirmText={
          deleting ? "…" : "Delete"
        }
        cancelText="Cancel"
        danger
        onCancel={() => {
          if (!deleting) {
            setPending(null);
          }
        }}
        onConfirm={executeDelete}
      />

    </SafeAreaView>
  );
}
