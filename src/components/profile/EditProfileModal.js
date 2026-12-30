import { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { absUrl } from "../../api/client";

const FIELDS = [
  ["name", "Full Name", 100, "person-outline"],
  ["country", "Location", 100, "location-outline"],
  ["district", "City", 100, "location-outline"],
  ["state", "State", 100, "location-outline"],
  ["bio", "Bio", 500, "create-outline"],
  ["website", "Website", 500, "globe-outline"],
  ["instagram", "Instagram", 500, "logo-instagram"],
  ["social_link", "Other Link", 500, "link-outline"],
];

const WHITE = "#FFFFFF";
const MUTED = "#A9A9A9";
const LINE = "rgba(255,255,255,0.30)";
const BG = "#08090B";

export default function EditProfileModal({
  visible,
  onClose,
  form,
  setForm,
  saving,
  onSave,
  onChangePhoto,
  u,
}) {
  const [accountType, setAccountType] = useState("Personal Account");

  useEffect(() => {
    if (visible) {
      setAccountType(
        String(u?.account_type || "").toLowerCase().includes("business")
          ? "Business Account"
          : "Personal Account",
      );
    }
  }, [visible, u?.account_type]);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const renderField = ([key, label, max, icon]) => (
    <View key={key} style={{ marginBottom: 13 }}>
      <Text style={{ color: WHITE, fontSize: 15, fontWeight: "700", marginBottom: 6 }}>
        {label}
      </Text>
      <View
        style={{
          minHeight: key === "bio" ? 56 : 48,
          flexDirection: "row",
          alignItems: key === "bio" ? "flex-start" : "center",
          borderWidth: 1,
          borderColor: LINE,
          borderRadius: 24,
          backgroundColor: BG,
          paddingHorizontal: 15,
        }}
      >
        <Ionicons
          name={icon}
          size={19}
          color={WHITE}
          style={key === "bio" ? { marginTop: 17 } : undefined}
        />
        <TextInput
          value={form?.[key] || ""}
          onChangeText={(value) => update(key, value)}
          maxLength={max}
          editable={!saving}
          multiline={key === "bio"}
          autoCapitalize={key === "name" || key === "bio" ? "sentences" : "none"}
          placeholderTextColor="#858585"
          placeholder={
            key === "website"
              ? "https://yourwebsite.com"
              : key === "instagram"
                ? "Instagram profile link"
                : key === "social_link"
                  ? "Paste another link"
                  : label
          }
          style={{
            flex: 1,
            color: WHITE,
            fontSize: 15,
            marginLeft: 13,
            minHeight: key === "bio" ? 88 : 46,
            paddingVertical: key === "bio" ? 13 : 0,
            textAlignVertical: key === "bio" ? "top" : "center",
          }}
        />
      </View>
      {key === "bio" ? (
        <Text style={{ color: MUTED, fontSize: 11, textAlign: "right", marginTop: 4 }}>
          {(form?.bio || "").length}/{max}
        </Text>
      ) : null}
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: BG }}>
        <View
          style={{
            height: 54,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 18,
          }}
        >
          <Pressable onPress={onClose} disabled={saving} hitSlop={12}>
            <Ionicons name="arrow-back" size={25} color={WHITE} />
          </Pressable>
          <Text style={{ color: WHITE, fontSize: 20, fontWeight: "800" }}>Edit Profile</Text>
          <View style={{ width: 25 }} />
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 34 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={{ alignItems: "center", marginBottom: 18 }}>
              <Pressable
                onPress={onChangePhoto}
                disabled={saving}
                style={{ width: 150, height: 150, alignItems: "center", justifyContent: "center" }}
              >
                <View
                  style={{
                    width: 146,
                    height: 146,
                    borderRadius: 73,
                    borderWidth: 2,
                    borderColor: WHITE,
                    backgroundColor: "#101216",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                  }}
                >
                  {u?.profile_photo ? (
                    <Image
                      source={{ uri: absUrl(u.profile_photo) }}
                      style={{ width: "100%", height: "100%" }}
                    />
                  ) : (
                    <Ionicons name="person" size={91} color={WHITE} />
                  )}
                </View>
                <View
                  style={{
                    position: "absolute",
                    right: -1,
                    bottom: 4,
                    width: 45,
                    height: 45,
                    borderRadius: 23,
                    backgroundColor: "#2479E8",
                    borderWidth: 2,
                    borderColor: BG,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name="camera" size={24} color={WHITE} />
                </View>
              </Pressable>

              <Pressable
                onPress={onChangePhoto}
                disabled={saving}
                style={{
                  marginTop: 10,
                  minHeight: 44,
                  minWidth: 245,
                  paddingHorizontal: 18,
                  borderRadius: 24,
                  borderWidth: 1.5,
                  borderColor: WHITE,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="image-outline" size={20} color={WHITE} />
                <Text style={{ color: WHITE, fontSize: 15, fontWeight: "700", marginLeft: 9 }}>
                  Change profile photo
                </Text>
              </Pressable>

              <View style={{ flexDirection: "row", width: "100%", gap: 10, marginTop: 12 }}>
                {[
                  ["Personal Account", "person"],
                  ["Business Account", "briefcase"],
                ].map(([label, icon]) => {
                  const selected = accountType === label;
                  return (
                    <Pressable
                      key={label}
                      onPress={() => setAccountType(label)}
                      style={{
                        flex: 1,
                        minHeight: 48,
                        paddingHorizontal: 7,
                        borderRadius: 25,
                        borderWidth: 1.5,
                        borderColor: selected ? WHITE : LINE,
                        alignItems: "center",
                        justifyContent: "center",
                        flexDirection: "row",
                      }}
                    >
                      <Ionicons name={icon} size={19} color={WHITE} />
                      <Text
                        numberOfLines={1}
                        style={{
                          color: WHITE,
                          fontSize: 12,
                          fontWeight: "700",
                          marginLeft: 7,
                          flexShrink: 1,
                        }}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={{ height: 1, backgroundColor: LINE, marginBottom: 16 }} />

            {FIELDS.slice(0, 1).map(renderField)}
            {FIELDS.slice(1, 4).map(renderField)}

            <View style={{ marginBottom: 13 }}>
              <Text style={{ color: WHITE, fontSize: 15, fontWeight: "700", marginBottom: 6 }}>
                Username
              </Text>
              <View
                style={{
                  minHeight: 48,
                  flexDirection: "row",
                  alignItems: "center",
                  borderWidth: 1,
                  borderColor: LINE,
                  borderRadius: 24,
                  paddingHorizontal: 15,
                }}
              >
                <Ionicons name="person-outline" size={19} color={WHITE} />
                <Text
                  numberOfLines={1}
                  style={{ color: WHITE, fontSize: 15, marginLeft: 13, flex: 1 }}
                >
                  {u?.username || "Username"}
                </Text>
                <Ionicons name="lock-closed-outline" size={16} color={WHITE} />
              </View>
            </View>

            {renderField(FIELDS[4])}

            <View style={{ height: 1, backgroundColor: LINE, marginTop: 2, marginBottom: 15 }} />
            <Text style={{ color: WHITE, fontSize: 17, fontWeight: "800" }}>Profile Links</Text>
            <Text style={{ color: MUTED, fontSize: 13, marginTop: 3, marginBottom: 10 }}>
              Add up to 3 links to your profile.
            </Text>
            {FIELDS.slice(5).map(renderField)}

            <Pressable
              onPress={onSave}
              disabled={saving}
              style={{
                height: 50,
                borderRadius: 28,
                backgroundColor: WHITE,
                alignItems: "center",
                justifyContent: "center",
                marginTop: 8,
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? (
                <ActivityIndicator color="#08090B" />
              ) : (
                <Text style={{ color: "#08090B", fontSize: 16, fontWeight: "800" }}>
                  Save Changes
                </Text>
              )}
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
