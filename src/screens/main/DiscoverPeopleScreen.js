import { useCallback, useState } from "react";
import { View, Text, Pressable, ScrollView, ActivityIndicator, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { Avatar } from "../../components/ui";

const CATEGORIES = [
  { key: "similar_users", label: "Similar Users", icon: "people-outline" },
  { key: "mutual_connections", label: "Mutual Connections", icon: "git-network-outline" },
  { key: "people_you_may_know", label: "People You May Know", icon: "person-add-outline" },
  { key: "suggested_creators", label: "Suggested Creators", icon: "star-outline" },
];

export default function DiscoverPeopleScreen({ navigation }) {
  const [data, setData] = useState({});
  const [active, setActive] = useState("similar_users");
  const [loading, setLoading] = useState(true);
  const [busyIds, setBusyIds] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api(EP.discoverPeople);
      setData({
        similar_users: Array.isArray(result?.similar_users) ? result.similar_users : [],
        mutual_connections: Array.isArray(result?.mutual_connections) ? result.mutual_connections : [],
        people_you_may_know: Array.isArray(result?.people_you_may_know) ? result.people_you_may_know : [],
        suggested_creators: Array.isArray(result?.suggested_creators) ? result.suggested_creators : [],
      });
    } catch (error) {
      Alert.alert("Unable to load suggestions", error?.message || "Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const updatePerson = (id, patch) => {
    setData(current => Object.fromEntries(
      Object.entries(current).map(([key, people]) => [key, people.map(person =>
        String(person.user_id) === String(id) ? { ...person, ...patch } : person
      )])
    ));
  };

  const follow = async person => {
    const id = person.user_id;
    if (!id || busyIds.includes(id)) return;
    setBusyIds(current => [...current, id]);
    try {
      await api(person.is_following ? EP.unfollow : EP.follow, {
        method: "POST", body: { user_id: id },
      });
      updatePerson(id, { is_following: !person.is_following });
    } catch (error) {
      Alert.alert("Follow failed", error?.message || "Please try again.");
    } finally {
      setBusyIds(current => current.filter(item => item !== id));
    }
  };

  const connect = async person => {
    const id = person.user_id;
    if (!id || person.request_sent || busyIds.includes(id)) return;
    setBusyIds(current => [...current, id]);
    try {
      await api(EP.connectionRequest, { method: "POST", body: { user_id: id } });
      updatePerson(id, { request_sent: true });
    } catch (error) {
      Alert.alert("Request failed", error?.message || "Please try again.");
    } finally {
      setBusyIds(current => current.filter(item => item !== id));
    }
  };

  const people = data[active] || [];
  const currentCategory = CATEGORIES.find(item => item.key === active);

  return (
    <SafeAreaView className="flex-1 bg-[#05070b]" edges={["top"]}>
      <View className="h-14 flex-row items-center px-4">
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} className="w-10 h-10 justify-center">
          <Ionicons name="arrow-back" size={25} color="#fff" />
        </Pressable>
        <Text className="flex-1 text-center text-white text-[18px] font-extrabold">Discover People</Text>
        <Pressable onPress={load} hitSlop={10} className="w-10 h-10 items-end justify-center">
          <Ionicons name="refresh" size={21} color="#fff" />
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 12, gap: 8 }}>
        {CATEGORIES.map(category => (
          <Pressable key={category.key} onPress={() => setActive(category.key)}
            className={"px-3.5 py-2.5 rounded-full flex-row items-center " + (active === category.key ? "bg-white" : "bg-[#191c24]")}>
            <Ionicons name={category.icon} size={15} color={active === category.key ? "#111" : "#aab3c2"} />
            <Text className={"ml-1.5 text-[12px] font-bold " + (active === category.key ? "text-black" : "text-[#c4cad4]")}>{category.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View className="px-5 pt-2 pb-3">
        <Text className="text-white text-[17px] font-extrabold">{currentCategory?.label}</Text>
        <Text className="text-[#8f9bad] text-[12px] mt-1">Discover new people and creators on UtaNexa.</Text>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center"><ActivityIndicator size="large" color="#1685ff" /></View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 36 }}>
          {people.map(person => (
            <View key={String(person.user_id)} className="flex-row items-center py-3 border-b border-white/10">
              <Pressable onPress={() => navigation.navigate("UserProfile", { userId: person.user_id })}
                className="flex-1 flex-row items-center min-w-0">
                <Avatar uri={person.profile_photo} name={person.name || person.username} size={48} />
                <View className="ml-3 flex-1 min-w-0">
                  <Text className="text-white text-[14px] font-bold" numberOfLines={1}>@{person.username || person.user_id}</Text>
                  <Text className="text-[#a0a8b5] text-[12px] mt-0.5" numberOfLines={1}>{person.name || "UtaNexa user"}</Text>
                  {person.mutual_connections > 0 ? <Text className="text-[#8292aa] text-[11px] mt-0.5">{person.mutual_connections} mutual connection{person.mutual_connections === 1 ? "" : "s"}</Text> : null}
                </View>
              </Pressable>
              <View className="items-end gap-1.5 ml-2">
                <Pressable disabled={busyIds.includes(person.user_id)} onPress={() => follow(person)}
                  className={"min-w-[88px] px-3 h-8 rounded-lg items-center justify-center " + (person.is_following ? "bg-[#252a32]" : "bg-[#1685ff]")}>
                  <Text className="text-white text-[12px] font-bold">{person.is_following ? "Following" : "Follow"}</Text>
                </Pressable>
                <Pressable disabled={person.request_sent || busyIds.includes(person.user_id)} onPress={() => connect(person)}
                  className="min-w-[88px] px-3 h-8 rounded-lg border border-white/20 items-center justify-center">
                  <Text className="text-[#d6dbe4] text-[12px] font-semibold">{person.request_sent ? "Requested" : "Connect"}</Text>
                </Pressable>
              </View>
            </View>
          ))}
          {!people.length ? (
            <View className="items-center justify-center py-20">
              <Ionicons name="people-outline" size={42} color="#68758a" />
              <Text className="text-[#a0a8b5] text-[14px] mt-3">No suggestions available right now.</Text>
              <Text className="text-[#6f7b8e] text-[12px] mt-1">Check again later.</Text>
            </View>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
