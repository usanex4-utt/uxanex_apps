import { useCallback, useState } from "react";
import {
  View,
  Text,
  Pressable,
  FlatList,
  ActivityIndicator,
  Alert,
  TextInput,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { TabView } from "react-native-tab-view";
import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { Avatar } from "../../components/ui";

const TABS = ["Followers", "Following", "Connected"];

export default function FollowersScreen({ navigation, route }) {
  const userId = route.params?.userId;
  const profileName = route.params?.profileName || "Profile";
  const followerCount = Number(route.params?.followerCount || 0);
  const followingCount = Number(route.params?.followingCount || 0);
  const connectedCount = Number(route.params?.connectedCount || 0);
  const initialTab = TABS.includes(route.params?.initialTab)
    ? route.params.initialTab
    : "Followers";
  const [index, setIndex] = useState(TABS.indexOf(initialTab));
  const activeTab = TABS[index];
  const [usersByTab, setUsersByTab] = useState({ Followers: [], Following: [], Connected: [] });
  const [loadingByTab, setLoadingByTab] = useState({
    Followers: true,
    Following: true,
    Connected: true,
  });
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [ascending, setAscending] = useState(true);
  const layout = useWindowDimensions();

  const loadUsers = useCallback(
    async (refresh = false, tab = activeTab) => {
      if (!userId) {
        setLoadingByTab((current) => ({ ...current, [tab]: false }));
        return;
      }
      if (refresh) setRefreshing(true);
      else setLoadingByTab((current) => ({ ...current, [tab]: true }));
      try {
        let nextUsers = [];
        if (tab === "Following") {
          const [followingData, connectedData] = await Promise.all([
            api(EP.userFollowing(userId)),
            api(EP.connections),
          ]);
          const followingUsers = Array.isArray(followingData?.users) ? followingData.users : [];
          const connectedUsers = Array.isArray(connectedData?.users)
            ? connectedData.users
            : Array.isArray(connectedData?.connections)
              ? connectedData.connections
              : [];
          const connectedIds = new Set(
            connectedUsers.map((person) =>
              String(person.user_id || person.id || person.user?.user_id || person.user?.id || ""),
            ),
          );
          nextUsers = followingUsers.map((person) => ({
            ...person,
            is_connected:
              !!person.is_connected ||
              person.connection_status === "connected" ||
              connectedIds.has(String(person.user_id || person.id || "")),
          }));
        } else {
          const endpoint = tab === "Followers" ? EP.userFollowers(userId) : EP.connections;
          const data = await api(endpoint);
          nextUsers = Array.isArray(data?.users)
            ? data.users
            : Array.isArray(data?.connections)
              ? data.connections
              : [];
        }
        setUsersByTab((current) => ({ ...current, [tab]: nextUsers }));
      } catch (error) {
        Alert.alert("Unable to load users", error?.message || "Please try again.");
      } finally {
        setLoadingByTab((current) => ({ ...current, [tab]: false }));
        setRefreshing(false);
      }
    },
    [userId, activeTab],
  );

  useFocusEffect(
    useCallback(() => {
      TABS.forEach((tab) => loadUsers(false, tab));
    }, [loadUsers]),
  );

  const changeTab = (tab) => {
    const nextIndex = TABS.indexOf(tab);
    if (nextIndex < 0) return;
    setIndex(nextIndex);
    setSearch("");
    if (loadingByTab[tab]) loadUsers(false, tab);
  };

  const updateTabUsers = (tab, updater) => {
    setUsersByTab((current) => ({ ...current, [tab]: updater(current[tab] || []) }));
  };

  const sendConnectionRequest = async (person, tab) => {
    const targetId = person.user_id || person.id;
    if (!targetId || person.request_sent || person.connection_status === "pending_sent") return;
    updateTabUsers(tab, (list) =>
      list.map((item) =>
        String(item.user_id || item.id) === String(targetId)
          ? { ...item, request_sent: true, connection_status: "pending_sent" }
          : item,
      ),
    );
    try {
      await api(EP.connectionRequest, { method: "POST", body: { user_id: targetId } });
    } catch (error) {
      updateTabUsers(tab, (list) =>
        list.map((item) =>
          String(item.user_id || item.id) === String(targetId)
            ? { ...item, request_sent: false, connection_status: "none" }
            : item,
        ),
      );
      Alert.alert("Failed", error?.message || "Could not send connection request.");
    }
  };

  const toggleFollow = async (person, tab) => {
    const currentlyFollowing = !!person.is_following;
    try {
      await api(currentlyFollowing ? EP.unfollow : EP.follow, {
        method: "POST",
        body: { user_id: person.user_id },
      });
      updateTabUsers(tab, (list) =>
        list.map((item) =>
          item.user_id === person.user_id ? { ...item, is_following: !currentlyFollowing } : item,
        ),
      );
    } catch (error) {
      Alert.alert(
        "Failed",
        error?.message ||
          (currentlyFollowing ? "Could not unfollow this user." : "Could not follow this user."),
      );
    }
  };

  const renderUser =
    (tab) =>
    ({ item }) => (
      <View className="flex-row items-center py-3 border-b border-[#20242b]">
        <Pressable
          onPress={() => navigation.navigate("UserProfile", { userId: item.user_id })}
          className="flex-row items-center flex-1 min-w-0 active:opacity-70"
        >
          <Avatar uri={item.profile_photo} name={item.name || item.username} size={52} />
          <View className="ml-3 flex-1 min-w-0">
            <Text className="text-white text-[15px] font-extrabold" numberOfLines={1}>
              {item.username || item.name || "UtaNexa user"}
            </Text>
            {!!item.name && !!item.username && (
              <Text className="text-[#a0a4ad] text-[14px] mt-0.5" numberOfLines={1}>
                {item.name}
              </Text>
            )}
            {!!item.new_posts && (
              <Text className="text-[#a0a4ad] text-[12px] mt-0.5">{item.new_posts} new post</Text>
            )}
          </View>
        </Pressable>
        {tab === "Followers" ? (
          <Pressable
            onPress={() => toggleFollow(item, tab)}
            className={
              "ml-2 h-10 px-4 rounded-[12px] items-center justify-center active:opacity-80 " +
              (item.is_following ? "bg-[#292d34]" : "bg-[#4d5cf5]")
            }
          >
            <Text className="text-white text-[14px] font-bold">
              {item.is_following ? "Unfollow" : "Follow back"}
            </Text>
          </Pressable>
        ) : tab === "Following" && !item.is_connected ? (
          <Pressable
            onPress={() => sendConnectionRequest(item, tab)}
            disabled={!!item.request_sent || item.connection_status === "pending_sent"}
            className="ml-2 h-10 px-5 rounded-[12px] bg-[#4d5cf5] items-center justify-center active:opacity-80"
          >
            <Text className="text-white text-[14px] font-bold">
              {item.request_sent || item.connection_status === "pending_sent"
                ? "Requested"
                : "Connect"}
            </Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() =>
              navigation.navigate("Chat", {
                user: {
                  ...item,
                  id: item.id ?? item.db_id,
                  user_id: String(item.user_id || item.id),
                },
                user_id: String(item.user_id || item.id),
              })
            }
            className="ml-2 h-10 px-5 rounded-[12px] bg-[#292d34] items-center justify-center active:opacity-80"
          >
            <Text className="text-white text-[14px] font-bold">Message</Text>
          </Pressable>
        )}
      </View>
    );

  const renderScene = ({ route: sceneRoute }) => {
    const tab = sceneRoute.key;
    const users = usersByTab[tab] || [];
    const q = search.trim().toLowerCase();
    const visibleUsers = [...users]
      .filter(
        (item) =>
          !q ||
          String(item.username || "")
            .toLowerCase()
            .includes(q) ||
          String(item.name || "")
            .toLowerCase()
            .includes(q),
      )
      .sort((a, b) => {
        const aa = String(a.username || a.name || "").toLowerCase();
        const bb = String(b.username || b.name || "").toLowerCase();
        return (aa < bb ? -1 : aa > bb ? 1 : 0) * (ascending ? 1 : -1);
      });
    const loading = loadingByTab[tab];
    return (
      <FlatList
        data={loading ? [] : visibleUsers}
        keyExtractor={(item, itemIndex) => String(item.user_id || item.id || itemIndex)}
        renderItem={renderUser(tab)}
        refreshing={refreshing && tab === activeTab}
        onRefresh={() => loadUsers(true, tab)}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 34, flexGrow: 1 }}
        ListHeaderComponent={
          <View>
            <View className="mt-4 h-12 rounded-[14px] bg-[#252930] flex-row items-center px-4">
              <Ionicons name="search" size={23} color="#a0a4ad" />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search username or display name"
                placeholderTextColor="#a0a4ad"
                className="flex-1 text-white text-[15px] ml-3"
                autoCapitalize="none"
              />
            </View>
            <Pressable
              onPress={() => setAscending((value) => !value)}
              className="flex-row items-center justify-between px-2 mt-6 mb-2"
            >
              <Text className="text-white text-[16px]">
                Sorted by <Text className="font-bold">Default</Text>
              </Text>
              <Ionicons name="swap-vertical" size={29} color="#fff" />
            </Pressable>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color="#4d5cf5" size="large" className="mt-12" />
          ) : (
            <View className="flex-1 items-center justify-center py-20">
              <Ionicons name="people-outline" size={42} color="#65738a" />
              <Text className="text-[#a0a4ad] text-[14px] mt-3">
                {search ? "No matching users." : "No users found."}
              </Text>
            </View>
          )
        }
      />
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-black" edges={["top"]}>
      <View className="h-[72px] flex-row items-center justify-between px-5">
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={10}
          className="w-10 h-10 justify-center"
        >
          <Ionicons name="arrow-back" size={30} color="#fff" />
        </Pressable>
        <Text
          className="flex-1 text-center text-white text-[18px] font-extrabold mx-2"
          numberOfLines={1}
        >
          {profileName}
        </Text>
        <Pressable
          onPress={() => navigation.navigate("Search")}
          hitSlop={10}
          className="w-10 h-10 items-end justify-center"
        >
          <Ionicons name="person-add-outline" size={28} color="#fff" />
        </Pressable>
      </View>

      <View className="flex-row border-b border-[#292d34]">
        {[
          { label: "Followers", count: followerCount },
          { label: "Following", count: followingCount },
          { label: "Connected", count: connectedCount },
        ].map((tab) => (
          <Pressable
            key={tab.label}
            onPress={() => changeTab(tab.label)}
            className={
              "flex-1 items-center justify-center px-1 py-4 border-b-[3px] " +
              (activeTab === tab.label ? "border-white" : "border-transparent")
            }
          >
            <Text
              numberOfLines={1}
              className={
                "text-[13px] font-bold " +
                (activeTab === tab.label ? "text-white" : "text-[#a0a4ad]")
              }
            >
              {tab.count} {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <TabView
        navigationState={{ index, routes: TABS.map((key) => ({ key, title: key })) }}
        renderScene={renderScene}
        onIndexChange={(nextIndex) => {
          setIndex(nextIndex);
          setSearch("");
          const nextTab = TABS[nextIndex];
          if (loadingByTab[nextTab]) loadUsers(false, nextTab);
        }}
        initialLayout={{ width: layout.width }}
        renderTabBar={() => null}
        swipeEnabled
        lazy={false}
        animationEnabled
      />
    </SafeAreaView>
  );
}
