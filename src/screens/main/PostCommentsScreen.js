import { useCallback, useEffect, useState } from "react";
import { View, Text, Pressable, TextInput, FlatList, Image, ActivityIndicator, KeyboardAvoidingView, Platform, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../api/client";
import { EP } from "../../api/endpoints";

export default function PostCommentsScreen({ route, navigation }) {
  const postId = route.params?.postId;
  const isReel = route.params?.type === "reel";
  const commentsEndpoint = isReel ? EP.reelComments(postId) : EP.postComments(postId);
  const [comments, setComments] = useState([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const loadComments = useCallback(async () => {
    if (!postId) { setLoading(false); return; }
    setLoading(true);
    try {
      const data = await api(commentsEndpoint + "?limit=100");
      setComments(Array.isArray(data?.comments) ? data.comments : Array.isArray(data) ? data : []);
    } catch (error) { Alert.alert("Comments unavailable", error?.message || "Please try again."); }
    finally { setLoading(false); }
  }, [postId]);
  useEffect(() => { loadComments(); }, [loadComments]);
  const sendComment = async () => {
    const content = draft.trim();
    if (!content || sending || !postId) return;
    setSending(true);
    try {
      const data = await api(commentsEndpoint, { method: "POST", body: { content } });
      if (data?.comment) setComments((items) => [data.comment, ...items]);
      else await loadComments();
      setDraft("");
    } catch (error) { Alert.alert("Could not comment", error?.message || "Please try again."); }
    finally { setSending(false); }
  };
  const renderComment = ({ item }) => {
    const author = item?.user || item?.author || item;
    const uri = author?.profile_photo || author?.profile_image || author?.avatar || author?.photo_url;
    const name = item?.username || author?.username || item?.name || author?.name || "UtaNexa user";
    const body = item?.content || item?.text || item?.comment || "";
    const created = item?.created_at ? new Date(item.created_at).toLocaleDateString() : "";
    return (
      <View style={{ flexDirection: "row", alignItems: "flex-start", paddingHorizontal: 16, paddingVertical: 11 }}>
        {uri ? <Image source={{ uri }} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: "#252525" }} /> : <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: "#292929", alignItems: "center", justifyContent: "center" }}><Ionicons name="person" size={18} color="#B8B8B8" /></View>}
        <View style={{ flex: 1, marginLeft: 11, paddingTop: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", marginBottom: 4 }}>
            <Text style={{ color: "#F5F5F5", fontSize: 13, fontWeight: "700" }}>{String(name).startsWith("@") ? name : "@" + name}</Text>
            {!!created && <Text style={{ color: "#858585", fontSize: 11, marginLeft: 8 }}>{created}</Text>}
          </View>
          <Text style={{ color: "#E7E7E7", fontSize: 14, lineHeight: 21 }}>{body}</Text>
          <Pressable style={{ alignSelf: "flex-start", marginTop: 7 }} onPress={() => setDraft((value) => value || "@" + name + " ")}><Text style={{ color: "#929292", fontSize: 12, fontWeight: "600" }}>Reply</Text></Pressable>
        </View>
        <View style={{ padding: 7 }}><Ionicons name="heart-outline" size={17} color="#A5A5A5" /></View>
      </View>
    );
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.52)", justifyContent: "flex-end" }} edges={["top", "left", "right"]}>
      <Pressable
        onPress={() => navigation.goBack()}
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
        accessibilityLabel="Close comments"
      />
      <KeyboardAvoidingView
        style={{
          height: "82%",
          backgroundColor: "#101010",
          borderTopLeftRadius: 22,
          borderTopRightRadius: 22,
          overflow: "hidden",
        }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={{ alignSelf: "center", width: 38, height: 4, borderRadius: 2, backgroundColor: "#555555", marginTop: 9, marginBottom: 2 }} />
        <View style={{ height: 54, flexDirection: "row", alignItems: "center", justifyContent: "center", borderBottomWidth: 1, borderBottomColor: "#292929" }}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={{ position: "absolute", left: 16, padding: 5 }}><Ionicons name="arrow-back" size={23} color="#FFFFFF" /></Pressable>
          <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "700" }}>Comments</Text>
        </View>
        {loading ? <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color="#4DA3FF" /></View> : <FlatList data={comments} keyExtractor={(item, index) => String(item?.id ?? index)} renderItem={renderComment} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 9, paddingBottom: 18, flexGrow: 1 }} ListEmptyComponent={<View style={{ flex: 1, minHeight: 280, alignItems: "center", justifyContent: "center", paddingHorizontal: 30 }}><Ionicons name="chatbubble-ellipses-outline" size={48} color="#777777" /><Text style={{ color: "#FFFFFF", fontSize: 18, fontWeight: "700", marginTop: 15 }}>No comments yet</Text><Text style={{ color: "#929292", fontSize: 13, marginTop: 6, textAlign: "center" }}>Be the first to comment on this post.</Text></View>} />}
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingTop: 10, paddingBottom: 9, borderTopWidth: 1, borderTopColor: "#292929", backgroundColor: "#101010" }}>
          <View style={{ flex: 1, minHeight: 44, maxHeight: 108, flexDirection: "row", alignItems: "center", borderRadius: 23, borderWidth: 1, borderColor: "rgba(255,255,255,0.14)", backgroundColor: "#1A1A1A", paddingLeft: 15, paddingRight: 5 }}>
            <TextInput value={draft} onChangeText={setDraft} placeholder="Add a comment..." placeholderTextColor="#858585" multiline maxLength={2000} style={{ flex: 1, color: "#FFFFFF", fontSize: 14, paddingTop: 10, paddingBottom: 10, maxHeight: 88 }} />
            <Pressable onPress={sendComment} disabled={!draft.trim() || sending} style={{ width: 35, height: 35, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: draft.trim() && !sending ? "#287BFF" : "rgba(255,255,255,0.09)" }}>
              {sending ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Ionicons name="arrow-up" size={19} color={draft.trim() ? "#FFFFFF" : "#7F7F7F"} />}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}