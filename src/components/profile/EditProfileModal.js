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
import { BlurView } from "expo-blur";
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
  const [accountType, setAccountType] = useState(null);
  const [photoPreviewOpen, setPhotoPreviewOpen] = useState(false);

  useEffect(() => {
    if (visible) {
      setAccountType(null);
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
                onPress={() => setPhotoPreviewOpen(true)}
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
                        minHeight: 58,
                        paddingHorizontal: 10,
                        borderRadius: 30,
                        borderWidth: 2,
                        borderColor: "#303238",
                        backgroundColor: selected ? "#17191D" : "#0D0E11",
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

            {accountType ? (
              <>
                <View style={{ height: 1, backgroundColor: LINE, marginBottom: 16 }} />
                {renderField(FIELDS[0])}
                {renderField(FIELDS[1])}
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <View style={{ flex: 1 }}>{renderField(FIELDS[2])}</View>
                  <View style={{ flex: 1 }}>{renderField(FIELDS[3])}</View>
                </View>
                <View style={{ marginBottom: 13 }}>
                  <Text style={{ color: WHITE, fontSize: 15, fontWeight: "700", marginBottom: 6 }}>Username</Text>
                  <View style={{ minHeight: 48, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: LINE, borderRadius: 24, paddingHorizontal: 15 }}>
                    <Ionicons name="person-outline" size={19} color={WHITE} />
                    <Text numberOfLines={1} style={{ color: WHITE, fontSize: 15, marginLeft: 13, flex: 1 }}>{u?.username || "Username"}</Text>
                    <Ionicons name="lock-closed-outline" size={16} color={WHITE} />
                  </View>
                </View>
                {renderField(FIELDS[4])}
                <View style={{ height: 1, backgroundColor: LINE, marginTop: 2, marginBottom: 15 }} />
                <Text style={{ color: WHITE, fontSize: 17, fontWeight: "800" }}>Profile Links</Text>
                <Text style={{ color: MUTED, fontSize: 13, marginTop: 3, marginBottom: 10 }}>Add up to 3 links to your profile.</Text>
                {FIELDS.slice(5).map(renderField)}
                <Pressable onPress={onSave} disabled={saving} style={{ height: 50, borderRadius: 28, backgroundColor: WHITE, alignItems: "center", justifyContent: "center", marginTop: 8, opacity: saving ? 0.7 : 1 }}>
                  {saving ? <ActivityIndicator color="#08090B" /> : <Text style={{ color: "#08090B", fontSize: 16, fontWeight: "800" }}>Save Changes</Text>}
                </Pressable>
              </>
            ) : (
              <Text style={{ color: MUTED, textAlign: "center", fontSize: 14, marginTop: 14 }}>Select Personal Account or Business Account to open your profile form.</Text>
            )}
          </ScrollView>
        </KeyboardAvoidingView>

        {photoPreviewOpen ? (
          <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, alignItems: "center", justifyContent: "center" }}>
            <BlurView intensity={65} tint="dark" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
            <Pressable onPress={() => setPhotoPreviewOpen(false)} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.42)" }} />
            <Pressable onPress={(event) => event.stopPropagation()} style={{ width: 300, height: 300, maxWidth: "82%", maxHeight: "82%", borderRadius: 18, overflow: "hidden", borderWidth: 1.5, borderColor: "rgba(255,255,255,0.75)", backgroundColor: "#101216", alignItems: "center", justifyContent: "center" }}>
              {u?.profile_photo ? (
                <Image source={{ uri: absUrl(u.profile_photo) }} resizeMode="cover" style={{ width: "100%", height: "100%" }} />
              ) : (
                <Ionicons name="person" size={180} color={WHITE} />
              )}
            </Pressable>
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}
