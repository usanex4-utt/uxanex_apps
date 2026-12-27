import { useEffect, useState } from "react";
import {
  Modal,
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Avatar } from "../../ui";
import { MomentsAPI } from "../../../api/moments";
import { when } from "../momentUtils";
import { notify } from "./helpers";

// ==================================================
// COMMENT SHEET
// ==================================================
export const CommentSheet = ({ visible, moment, viewerId, onClose, onMutated }) => {
  const insets = useSafeAreaInsets();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const isMomentOwner = Boolean(
    moment?.is_mine ||
    (moment?.user_id != null && viewerId != null && String(moment.user_id) === String(viewerId)),
  );

  useEffect(() => {
    if (!visible || !moment?.id) return;
    // Only the Moment owner may load and see the private comment list.
    if (!isMomentOwner) {
      setList([]);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    MomentsAPI.comments(moment.id)
      .then((d) => {
        if (active) setList(d.comments || []);
      })
      .catch(() => {
        if (active) setList([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [visible, moment?.id, isMomentOwner]);

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      await MomentsAPI.comment(moment.id, text);
      // A commenter can submit, but only the Moment owner sees the comment list.
      if (isMomentOwner) {
        const d = await MomentsAPI.comments(moment.id);
        setList(d.comments || []);
      }
      setDraft("");
      if (!isMomentOwner) {
        notify("Comment sent", "Only the status owner can see your comment.");
      }
      onMutated && onMutated();
    } catch (e) {
      notify("Failed", e.message || "Could not post comment.");
    } finally {
      setSending(false);
    }
  };

  const del = async (comment) => {
    try {
      await MomentsAPI.deleteComment(moment.id, comment.id);
      setList((items) => items.filter((item) => String(item.id) !== String(comment.id)));
      onMutated && onMutated();
    } catch (e) {
      notify("Failed", e.message || "Could not delete comment.");
    }
  };

  const canDelete = (comment) => comment.is_owner || String(moment?.user_id) === String(viewerId);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.68)" }}>
        <Pressable
          onPress={onClose}
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
          style={{ width: "100%" }}
        >
          <View
            style={{
              height: "88%",
              maxHeight: 760,
              minHeight: 360,
              backgroundColor: "#171a1f",
              borderTopLeftRadius: 25,
              borderTopRightRadius: 25,
              borderTopWidth: 1,
              borderColor: "rgba(255,255,255,0.12)",
              overflow: "hidden",
              paddingBottom: Math.max(insets.bottom, 10),
            }}
          >
            <View style={{ alignItems: "center", paddingTop: 10, paddingBottom: 7 }}>
              <View
                style={{
                  width: 38,
                  height: 4,
                  borderRadius: 4,
                  backgroundColor: "rgba(255,255,255,0.28)",
                }}
              />
            </View>

            <View
              style={{
                height: 52,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                borderBottomWidth: 1,
                borderBottomColor: "rgba(255,255,255,0.10)",
              }}
            >
              <Text
                style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "800", letterSpacing: 0.2 }}
              >
                Activity
              </Text>
              {isMomentOwner && (
                <Text style={{ color: "#9AA9BF", fontSize: 13, marginLeft: 6 }}>{list.length}</Text>
              )}
              <Pressable
                onPress={onClose}
                hitSlop={12}
                style={{ position: "absolute", right: 18, padding: 5 }}
              >
                <Ionicons name="close" size={23} color="#F5F7FB" />
              </Pressable>
            </View>

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{
                paddingHorizontal: 17,
                paddingTop: 17,
                paddingBottom: 22,
                flexGrow: 1,
              }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {!isMomentOwner ? (
                <View
                  style={{
                    flex: 1,
                    minHeight: 230,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingHorizontal: 28,
                  }}
                >
                  <View
                    style={{
                      width: 76,
                      height: 76,
                      borderRadius: 38,
                      borderWidth: 1.5,
                      borderColor: "rgba(255,255,255,0.75)",
                      alignItems: "center",
                      justifyContent: "center",
                      marginBottom: 16,
                    }}
                  >
                    <Ionicons name="lock-closed-outline" size={30} color="#F4F6FA" />
                  </View>
                  <Text
                    style={{ color: "#FFFFFF", fontSize: 18, fontWeight: "800", marginBottom: 7 }}
                  >
                    Private comments
                  </Text>
                  <Text
                    style={{ color: "#9AA9BF", fontSize: 13, textAlign: "center", lineHeight: 19 }}
                  >
                    Your comment will be sent privately. Only the status owner can see comments.
                  </Text>
                </View>
              ) : (
                <>
                  {loading && (
                    <View style={{ paddingVertical: 24 }}>
                      <ActivityIndicator color="#8FB4FF" />
                    </View>
                  )}

                  {!loading && !list.length && (
                    <View
                      style={{
                        flex: 1,
                        minHeight: 230,
                        alignItems: "center",
                        justifyContent: "center",
                        paddingHorizontal: 25,
                      }}
                    >
                      <View
                        style={{
                          width: 76,
                          height: 76,
                          borderRadius: 38,
                          borderWidth: 1.5,
                          borderColor: "rgba(255,255,255,0.85)",
                          alignItems: "center",
                          justifyContent: "center",
                          marginBottom: 16,
                        }}
                      >
                        <Ionicons name="chatbubble-outline" size={34} color="#F4F6FA" />
                      </View>
                      <Text
                        style={{
                          color: "#FFFFFF",
                          fontSize: 19,
                          fontWeight: "800",
                          marginBottom: 7,
                        }}
                      >
                        No comment
                      </Text>
                      <Text
                        style={{
                          color: "#9AA9BF",
                          fontSize: 13,
                          textAlign: "center",
                          lineHeight: 19,
                        }}
                      >
                        No comment activity yet.
                      </Text>
                    </View>
                  )}

                  {list.map((c) => (
                    <View
                      key={c.id}
                      style={{ flexDirection: "row", alignItems: "flex-start", marginBottom: 19 }}
                    >
                      <Avatar uri={c.profile_photo} name={c.name || c.username} size={38} />
                      <View style={{ flex: 1, marginLeft: 11, paddingTop: 1 }}>
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            flexWrap: "wrap",
                            marginBottom: 4,
                          }}
                        >
                          <Text style={{ color: "#F5F7FB", fontSize: 13, fontWeight: "800" }}>
                            {c.username ? `@${c.username}` : c.name || "UtaNexa user"}
                          </Text>
                          <Text style={{ color: "#8493A9", fontSize: 11, marginLeft: 8 }}>
                            {c.created_at ? when(c.created_at) : ""}
                          </Text>
                        </View>
                        <Text style={{ color: "#E7ECF4", fontSize: 14, lineHeight: 21 }}>
                          {c.content}
                        </Text>
                      </View>
                      {canDelete(c) && (
                        <Pressable
                          onPress={() => del(c)}
                          hitSlop={10}
                          style={{ padding: 7, marginTop: 1 }}
                        >
                          <Ionicons name="trash-outline" size={17} color="#9AA9BF" />
                        </Pressable>
                      )}
                    </View>
                  ))}
                </>
              )}
            </ScrollView>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 14,
                paddingTop: 11,
                paddingBottom: 9,
                borderTopWidth: 1,
                borderTopColor: "rgba(255,255,255,0.10)",
                backgroundColor: "#171a1f",
              }}
            >
              <View
                style={{
                  flex: 1,
                  minHeight: 44,
                  maxHeight: 110,
                  flexDirection: "row",
                  alignItems: "center",
                  borderRadius: 23,
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.14)",
                  backgroundColor: "#17263B",
                  paddingLeft: 15,
                  paddingRight: 5,
                }}
              >
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  maxLength={2000}
                  placeholder="Add a comment..."
                  placeholderTextColor="#8795AA"
                  multiline
                  returnKeyType="send"
                  blurOnSubmit={false}
                  onSubmitEditing={send}
                  style={{
                    flex: 1,
                    color: "#FFFFFF",
                    fontSize: 14,
                    paddingTop: 10,
                    paddingBottom: 10,
                    maxHeight: 88,
                  }}
                />
                <Pressable
                  onPress={send}
                  disabled={!draft.trim() || sending}
                  style={{
                    width: 35,
                    height: 35,
                    borderRadius: 18,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor:
                      draft.trim() && !sending ? "#287BFF" : "rgba(255,255,255,0.09)",
                  }}
                >
                  {sending ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Ionicons
                      name="arrow-up"
                      size={19}
                      color={draft.trim() ? "#FFFFFF" : "#7F8DA2"}
                    />
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};
