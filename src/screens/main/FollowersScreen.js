import React, { useCallback, useState } from "react";
import { View, Text, Pressable, FlatList, ActivityIndicator, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { Avatar } from "../../components/ui";

export default function FollowersScreen({ navigation, route }) {
  const userId = route.params?.userId;
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadFollowers = useCallback(async (refresh = false) => {
    if (!userId) { setLoading(false); return; }
    if (refresh) setRefreshing(true); else setLoading(true);
    try {
      const data = await api(EP.userFollowers(userId));
      setUsers(Array.isArray(data?.users) ? data.users : []);
    } catch (error) {
      Alert.alert("Unable to load followers", error?.message || "Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  useFocusEffect(useCallback(() => {
    loadFollowers();
  }, [loadFollowers]));

  const followBack = async (person) => {
    try {
      await api(EP.follow, { method: "POST", body: { user_id: person.user_id } });
      setUsers((current) => current.map((item) =>
        item.user_id === person.user_id ? { ...item, is_following: true } : item
      ));
    } catch (error) {
      Alert.alert("Failed", error?.message || "Could not follow this user.");
    }
  };

  const renderUser = ({ item }) => (
    <View className="flex-row items-center py-3 border-b border-white/5">
      <Pressable
        onPress={() => navigation.navigate("UserProfile", { userId: item.user_id })}
        className="flex-row items-center flex-1 min-w-0 active:opacity-70"
      >
        <Avatar uri={item.profile_photo} name={item.name || item.username} size={46} />
        <View className="ml-3 flex-1 min-w-0">
          <Text className="text-white text-[15px] font-bold" numberOfLines={1}>
            {item.name || item.username || "UtaNexa user"}
          </Text>
          {!!item.username && (
            <Text className="text-[#8493ab] text-[12px]" numberOfLines={1}>@{item.username}</Text>
          )}
        </View>
      </Pressable>
      {!item.is_following && (
        <Pressable onPress={() => followBack(item)} className="ml-3 h-9 px-4 rounded-full bg-[#1685ff] items-center justify-center active:opacity-80">
          <Text className="text-white text-[12px] font-bold">Follow back</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-black" edges={["top"]}>
      <View className="h-14 flex-row items-center px-4 border-b border-white/10">
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} className="w-10 h-10 items-start justify-center">
          <Ionicons name="chevron-back" size={25} color="#fff" />
        </Pressable>
        <Text className="text-white text-[18px] font-extrabold ml-2">Followers</Text>
      </View>
      {loading ? (
        <ActivityIndicator color="#1685ff" size="large" className="mt-12" />
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item, index) => String(item.user_id || index)}
          renderItem={renderUser}
          refreshing={refreshing}
          onRefresh={() => loadFollowers(true)}
          contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 32, flexGrow: 1 }}
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center py-20">
              <Ionicons name="people-outline" size={42} color="#65738a" />
              <Text className="text-[#9aa6b8] text-[14px] mt-3">No followers yet.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}
