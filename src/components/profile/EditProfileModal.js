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
  Share,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import * as Clipboard from "expo-clipboard";
import * as FileSystem from "expo-file-system";
import * as MediaLibrary from "expo-media-library";
import { absUrl } from "../../api/client";
import ProfilePhotoCamera from "./ProfilePhotoCamera";

const FIELDS = [
  ["name", "Full Name", 100, "person-outline"],
  ["state", "Location", 100, "location-outline"],
  ["bio", "Bio", 500, "create-outline"],
  ["website", "Website", 500, "globe-outline"],
  ["instagram", "Instagram", 500, "logo-instagram"],
  ["social_link", "Other Link", 500, "link-outline"],
];

const WHITE = "#FFFFFF";
const MUTED = "#A9A9A9";
const LINE = "rgba(255,255,255,0.30)";
const BG = "#08090B";

const INDIA_STATES_AND_UTS = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand",
  "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur",
  "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab",
  "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi",
  "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
];

export default function EditProfileModal({
  visible,
  onClose,
  form,
  setForm,
  saving,
  onSave,
  onChangePhoto,
  onTakePhoto,
  onCapturePhoto,
  onDeletePhoto,
  u,
  navigation,
}) {
  const [accountType, setAccountType] = useState(null);
  const [businessSetupOpen, setBusinessSetupOpen] = useState(false);
  const [profileLinksOpen, setProfileLinksOpen] = useState(false);
  const [businessSection, setBusinessSection] = useState(null);
  const [photoPreviewOpen, setPhotoPreviewOpen] = useState(false);
  const [deletingPhoto, setDeletingPhoto] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [photoSourceOpen, setPhotoSourceOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [statePickerOpen, setStatePickerOpen] = useState(false);
  const [stateSearch, setStateSearch] = useState("");
  const [genderPickerOpen, setGenderPickerOpen] = useState(false);
  const profilePhotoUri = u?.profile_photo ? absUrl(u.profile_photo) : null;
  const profileLink = u?.profile_url || u?.profile_link || (u?.username ? "https://uxanexapps.vercel.app/profile/" + u.username : "https://uxanexapps.vercel.app");

  useEffect(() => {
    if (visible) {
      setAccountType(u?.account_type === "Business" ? "Business Account" : "Personal Account");
    }
  }, [visible, u?.account_type]);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const shareProfile = async () => {
    try { await Share.share({ message: "View my UtaNexa profile: " + profileLink, url: profileLink }); }
    catch { Alert.alert("Unable to share", "Please try again."); }
  };

  const copyProfileLink = async () => {
    try { await Clipboard.setStringAsync(profileLink); Alert.alert("Copied", "Profile link copied."); }
    catch { Alert.alert("Unable to copy", "Please try again."); }
  };

  const downloadProfilePhoto = async () => {
    if (!profilePhotoUri) { Alert.alert("No profile photo", "Add a profile photo before downloading."); return; }
    try {
      const permission = await MediaLibrary.requestPermissionsAsync();
      if (!permission.granted) { Alert.alert("Permission needed", "Allow photo library access to save your profile picture."); return; }
      const file = await FileSystem.downloadAsync(profilePhotoUri, FileSystem.cacheDirectory + "utanexa-profile-photo.jpg");
      await MediaLibrary.saveToLibraryAsync(file.uri);
      Alert.alert("Saved", "Profile photo saved to your gallery.");
    } catch { Alert.alert("Download failed", "Could not save this profile photo. Please try again."); }
  };

  const filteredStates = INDIA_STATES_AND_UTS.filter((item) =>
    item.toLowerCase().includes(stateSearch.trim().toLowerCase())
  );

  const GENDER_OPTIONS = ["Male", "Female", "Other", "Prefer not to say"];

  const renderGenderField = () => (
    <View style={{ marginBottom: 13 }}>
      <Text style={{ color: WHITE, fontSize: 15, fontWeight: "700", marginBottom: 6 }}>Gender</Text>
      <Pressable
        onPress={() => setGenderPickerOpen(true)}
        disabled={saving}
        accessibilityRole="button"
        accessibilityLabel="Select gender"
        style={{ minHeight: 48, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: LINE, borderRadius: 24, backgroundColor: BG, paddingHorizontal: 15 }}
      >
        <Ionicons name="person-outline" size={19} color={WHITE} />
        <Text style={{ flex: 1, color: form?.gender ? WHITE : "#858585", fontSize: 15, marginLeft: 13 }}>
          {form?.gender || "Select gender"}
        </Text>
        <Ionicons name="chevron-down" size={18} color={MUTED} />
      </Pressable>
    </View>
  );

  const renderLocationField = () => (
    <View style={{ marginBottom: 13 }}>
      <Text style={{ color: WHITE, fontSize: 15, fontWeight: "700", marginBottom: 6 }}>
        Location
      </Text>
      <Pressable
        onPress={() => { setStateSearch(""); setStatePickerOpen(true); }}
        disabled={saving}
        accessibilityRole="button"
        accessibilityLabel="Select state"
        style={{
          minHeight: 48,
          flexDirection: "row",
          alignItems: "center",
          borderWidth: 1,
          borderColor: LINE,
          borderRadius: 24,
          backgroundColor: BG,
          paddingHorizontal: 15,
        }}
      >
        <Ionicons name="location-outline" size={19} color={WHITE} />
        <Text style={{ flex: 1, color: form?.state ? WHITE : "#858585", fontSize: 15, marginLeft: 13 }}>
          {form?.state || "State"}
        </Text>
        <Ionicons name="chevron-down" size={18} color={MUTED} />
      </Pressable>
    </View>
  );

  const renderContactField = (key, label, icon, options = {}) => (
    <View key={key} style={{ marginBottom: 13 }}>
      <Text style={{ color: WHITE, fontSize: 15, fontWeight: "700", marginBottom: 6 }}>{label}</Text>
      <View style={{ minHeight: options.multiline ? 88 : 48, flexDirection: "row", alignItems: options.multiline ? "flex-start" : "center", borderWidth: 1, borderColor: LINE, borderRadius: 24, backgroundColor: BG, paddingHorizontal: 15 }}>
        <Ionicons name={icon} size={19} color={WHITE} style={options.multiline ? { marginTop: 15 } : undefined} />
        {options.prefix ? <Text style={{ color: WHITE, fontSize: 15, marginLeft: 12 }}>{options.prefix}</Text> : null}
        <TextInput value={form?.[key] || ""} onChangeText={(value) => update(key, value)} editable={!saving} keyboardType={options.keyboardType || "default"} autoCapitalize={options.email ? "none" : "sentences"} autoCorrect={false} multiline={!!options.multiline} placeholder={options.placeholder || label} placeholderTextColor="#858585" style={{ flex: 1, color: WHITE, fontSize: 15, marginLeft: options.prefix ? 5 : 13, minHeight: options.multiline ? 76 : 46, paddingVertical: options.multiline ? 12 : 0, textAlignVertical: options.multiline ? "top" : "center" }} />
      </View>
    </View>
  );

  const renderContactDetails = () => (
    <>
      <Pressable onPress={() => setContactDetailsOpen((open) => !open)} disabled={saving} accessibilityRole="button" accessibilityLabel={contactDetailsOpen ? "Hide contact details" : "Show contact details"} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: WHITE, fontSize: 17, fontWeight: "800" }}>Contact Details</Text>
        <Ionicons name={contactDetailsOpen ? "chevron-up" : "chevron-down"} size={17} color={WHITE} />
      </Pressable>
      {contactDetailsOpen ? (
        <View>
          {renderContactField("phone_number", "Phone Number", "call-outline", { prefix: "+91", keyboardType: "phone-pad", placeholder: "Enter phone number" })}
          {renderContactField("contact_email", "Gmail", "mail-outline", { keyboardType: "email-address", email: true, placeholder: "example@gmail.com" })}
          {renderContactField("whatsapp_number", "WhatsApp Number", "logo-whatsapp", { prefix: "+91", keyboardType: "phone-pad", placeholder: "Enter WhatsApp number" })}
          {renderContactField("business_address", "Business Address", "location-outline", { multiline: true, placeholder: "Enter business address" })}
        </View>
      ) : null}
    </>
  );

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
          <View style={{ width: 25 }} />
          <Pressable
            onPress={() => {
              onClose?.();
              setTimeout(() => {
                navigation?.navigate("AccountInformation", { user: u });
              }, 250);
            }}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Profile information"
          >
            <Ionicons name="information-circle-outline" size={25} color={WHITE} />
          </Pressable>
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
              <View style={{ width: 132, height: 132, alignItems: "center", justifyContent: "center" }}>
                <Pressable
                  onPress={() => setPhotoPreviewOpen(true)}
                  disabled={saving}
                  style={{
                    width: 128,
                    height: 128,
                    borderRadius: 64,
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
                </Pressable>
                <Pressable
                  onPress={() => setPhotoSourceOpen(true)}
                  disabled={saving}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Choose profile picture source"
                  style={{
                    position: "absolute",
                    right: 2,
                    bottom: 3,
                    width: 29,
                    height: 29,
                    borderRadius: 16,
                    backgroundColor: "#17191D",
                    borderWidth: 1.5,
                    borderColor: WHITE,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name="add" size={19} color={WHITE} />
                </Pressable>
              </View>

              <Pressable
                onPress={onChangePhoto}
                disabled={saving}
                style={{
                  marginTop: 10,
                  minHeight: 44,
                  minWidth: 245,
                  paddingHorizontal: 18,
                  borderRadius: 24,
                  borderWidth: 0,
                  borderColor: "transparent",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ color: WHITE, fontSize: 17, fontWeight: "700" }}>
                  Profile Picture
                </Text>
              </Pressable>

              <View style={{ width: "100%", marginTop: 8, marginBottom: 12, alignItems: "center" }}>
                <Text style={{ color: MUTED, fontSize: 13, textAlign: "center" }}>Manage your profile details and information.</Text>
                <Text style={{ color: MUTED, fontSize: 13, textAlign: "center", marginTop: 7, lineHeight: 19 }}>Select Personal Account or Business Account to open your profile setup.</Text>
              </View>
              <View style={{ flexDirection: "row", width: "100%", gap: 10, marginTop: 4 }}>
                {[
                  ["Personal Account", "person"],
                  ["Business Account", "briefcase"],
                ].map(([label, icon]) => {
                  const selected = accountType === label;
                  return (
                    <Pressable
                      key={label}
                      onPress={() => {
                        setAccountType(label);
                        setForm((current) => ({ ...current, account_type: label === "Business Account" ? "Business" : "Personal" }));
                        if (label === "Business Account") setBusinessSetupOpen(true);
                      }}
                      style={({ pressed }) => ({
                        flex: 1,
                        minHeight: 46,
                        paddingHorizontal: 8,
                        borderRadius: 12,
                        borderWidth: 2,
                        borderColor: "#FFFFFF",
                        backgroundColor: "#FFFFFF",
                        alignItems: "center",
                        justifyContent: "center",
                        flexDirection: "row",
                        opacity: pressed ? 0.78 : 1,
                        transform: [{ scale: pressed ? 0.96 : 1 }],
                      })}
                    >
                      <Ionicons name={icon} size={16} color="#111111" />
                      <Text
                        numberOfLines={1}
                        style={{
                          color: "#111111",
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
                {renderLocationField()}
                {renderGenderField()}
                <View style={{ marginBottom: 13 }}>
                  <Text style={{ color: WHITE, fontSize: 15, fontWeight: "700", marginBottom: 6 }}>Username</Text>
                  <View style={{ minHeight: 48, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: LINE, borderRadius: 24, paddingHorizontal: 15 }}>
                    <Ionicons name="person-outline" size={19} color={WHITE} />
                    <Text numberOfLines={1} style={{ color: WHITE, fontSize: 15, marginLeft: 13, flex: 1 }}>{u?.username || "Username"}</Text>
                    <Ionicons name="lock-closed-outline" size={16} color={WHITE} />
                  </View>
                </View>
                <View style={{ height: 1, backgroundColor: LINE, marginTop: 2, marginBottom: 15 }} />
                <Pressable
                  onPress={() => setProfileLinksOpen((open) => !open)}
                  disabled={saving}
                  accessibilityRole="button"
                  accessibilityLabel={profileLinksOpen ? "Hide profile links" : "Show profile links"}
                  style={{ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
                >
                  <Text style={{ color: WHITE, fontSize: 17, fontWeight: "800" }}>Profile Links</Text>
                  <Ionicons name={profileLinksOpen ? "chevron-up" : "chevron-down"} size={17} color={WHITE} />
                </Pressable>
                {profileLinksOpen ? (
                  <View>
                    <Text style={{ color: MUTED, fontSize: 13, marginTop: 1, marginBottom: 10 }}>Add up to 3 links to your profile.</Text>
                    {FIELDS.slice(3).map(renderField)}
                  </View>
                ) : null}
                <Pressable onPress={onSave} disabled={saving} style={{ height: 50, borderRadius: 28, backgroundColor: WHITE, alignItems: "center", justifyContent: "center", marginTop: 8, opacity: saving ? 0.7 : 1 }}>
                  {saving ? <ActivityIndicator color="#08090B" /> : <Text style={{ color: "#08090B", fontSize: 16, fontWeight: "800" }}>Save Changes</Text>}
                </Pressable>
              </>
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>

        {genderPickerOpen ? (
          <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 61, backgroundColor: "rgba(0,0,0,0.72)", justifyContent: "center", paddingHorizontal: 22 }}>
            <Pressable onPress={() => setGenderPickerOpen(false)} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
            <View style={{ borderRadius: 20, backgroundColor: "#17191D", borderWidth: 1, borderColor: "rgba(255,255,255,0.24)", padding: 16 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                <Text style={{ color: WHITE, fontSize: 18, fontWeight: "800" }}>Select Gender</Text>
                <Pressable onPress={() => setGenderPickerOpen(false)} hitSlop={10}><Ionicons name="close" size={24} color={WHITE} /></Pressable>
              </View>
              {GENDER_OPTIONS.map((item) => {
                const selected = form?.gender === item;
                return (
                  <Pressable key={item} onPress={() => { update("gender", item); setGenderPickerOpen(false); }} style={{ minHeight: 48, paddingHorizontal: 10, borderRadius: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: selected ? "rgba(255,255,255,0.09)" : "transparent" }}>
                    <Text style={{ color: WHITE, fontSize: 15, fontWeight: selected ? "700" : "400" }}>{item}</Text>
                    {selected ? <Ionicons name="checkmark" size={20} color={WHITE} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {statePickerOpen ? (
          <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 60, backgroundColor: "rgba(0,0,0,0.72)", justifyContent: "center", paddingHorizontal: 18, paddingVertical: 28 }}>
            <Pressable onPress={() => setStatePickerOpen(false)} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
            <View style={{ maxHeight: "82%", borderRadius: 20, backgroundColor: "#17191D", borderWidth: 1, borderColor: "rgba(255,255,255,0.24)", padding: 16, overflow: "hidden" }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                <Text style={{ color: WHITE, fontSize: 18, fontWeight: "800" }}>Select State</Text>
                <Pressable onPress={() => setStatePickerOpen(false)} hitSlop={10}>
                  <Ionicons name="close" size={24} color={WHITE} />
                </Pressable>
              </View>
              <View style={{ minHeight: 46, borderRadius: 23, borderWidth: 1, borderColor: LINE, flexDirection: "row", alignItems: "center", paddingHorizontal: 13, marginBottom: 10 }}>
                <Ionicons name="search" size={18} color={MUTED} />
                <TextInput
                  value={stateSearch}
                  onChangeText={setStateSearch}
                  placeholder="Search state or union territory"
                  placeholderTextColor="#858585"
                  autoCapitalize="words"
                  style={{ flex: 1, color: WHITE, fontSize: 14, marginLeft: 9, minHeight: 44 }}
                />
                {stateSearch ? (
                  <Pressable onPress={() => setStateSearch("")} hitSlop={8}>
                    <Ionicons name="close-circle" size={18} color={MUTED} />
                  </Pressable>
                ) : null}
              </View>
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                {filteredStates.length ? filteredStates.map((item) => {
                  const selected = form?.state === item;
                  return (
                    <Pressable
                      key={item}
                      onPress={() => { update("state", item); setStatePickerOpen(false); setStateSearch(""); }}
                      style={{ minHeight: 48, paddingHorizontal: 10, borderRadius: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: selected ? "rgba(255,255,255,0.09)" : "transparent" }}
                    >
                      <Text style={{ color: WHITE, fontSize: 15, fontWeight: selected ? "700" : "400", flex: 1 }}>{item}</Text>
                      {selected ? <Ionicons name="checkmark" size={20} color={WHITE} /> : null}
                    </Pressable>
                  );
                }) : (
                  <Text style={{ color: MUTED, textAlign: "center", paddingVertical: 24, fontSize: 14 }}>No state found</Text>
                )}
              </ScrollView>
            </View>
          </View>
        ) : null}

        {photoPreviewOpen ? (
          <Pressable onPress={() => setPhotoPreviewOpen(false)} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, alignItems: "center", justifyContent: "center" }}>
            <BlurView intensity={65} tint="dark" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
            <Pressable onPress={() => setPhotoPreviewOpen(false)} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.42)" }} />
            <View style={{ width: "90%", maxWidth: 390, alignItems: "center" }}>
              <Pressable onPress={() => {}} style={{ width: 300, height: 300, maxWidth: "100%", borderRadius: 18, overflow: "hidden", borderWidth: 1.5, borderColor: "rgba(255,255,255,0.75)", backgroundColor: "#101216", alignItems: "center", justifyContent: "center" }}>
                {profilePhotoUri ? (
                  <Image source={{ uri: profilePhotoUri }} resizeMode="cover" style={{ width: "100%", height: "100%" }} />
                ) : (
                  <Ionicons name="person" size={180} color={WHITE} />
                )}
              </Pressable>
            </View>
          </Pressable>
        ) : null}
        {confirmDeleteOpen ? (
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 5,
              backgroundColor: "rgba(0,0,0,0.62)",
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: 24,
            }}
          >
            <Pressable
              onPress={() => { if (!deletingPhoto) setConfirmDeleteOpen(false); }}
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
            />
            <View
              style={{
                width: "100%",
                maxWidth: 340,
                borderRadius: 20,
                padding: 18,
                backgroundColor: "#17191D",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.20)",
              }}
            >
              <Text style={{ color: "#FFFFFF", fontSize: 19, fontWeight: "800", textAlign: "center" }}>
                Delete Profile Picture?
              </Text>
              <Text style={{ color: "#B8B8B8", fontSize: 14, lineHeight: 20, textAlign: "center", marginTop: 10, marginBottom: 20 }}>
                Are you sure you want to delete your profile picture?
              </Text>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Pressable
                  onPress={() => setConfirmDeleteOpen(false)}
                  disabled={deletingPhoto}
                  style={{
                flex: 1,
                minHeight: 46,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.35)",
                alignItems: "center",
                justifyContent: "center",
                  }}
                >
                  <Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "700" }}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={async () => {
                if (!profilePhotoUri || deletingPhoto || saving) return;
                setDeletingPhoto(true);
                try {
                  await onDeletePhoto?.();
                  setConfirmDeleteOpen(false);
                  setPhotoPreviewOpen(false);
                } catch (error) {
                  Alert.alert("Delete failed", error?.message || "Could not remove your profile picture. Please try again.");
                } finally {
                  setDeletingPhoto(false);
                }
                  }}
                  disabled={deletingPhoto || saving || !profilePhotoUri}
                  style={{
                flex: 1,
                minHeight: 46,
                borderRadius: 12,
                backgroundColor: "#D93636",
                alignItems: "center",
                justifyContent: "center",
                opacity: deletingPhoto ? 0.65 : 1,
                  }}
                >
                  <Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "800" }}>
                {deletingPhoto ? "Deleting..." : "Delete Picture"}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}
        {photoSourceOpen ? (
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 8,
              backgroundColor: "rgba(0,0,0,0.62)",
              alignItems: "center",
              justifyContent: "flex-end",
              paddingHorizontal: 0,
            }}
          >
            <Pressable
              onPress={() => setPhotoSourceOpen(false)}
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
            />
            <View
              style={{
                width: "100%",
                maxWidth: "100%",
                borderTopLeftRadius: 22,
                borderTopRightRadius: 22,
                borderBottomLeftRadius: 0,
                borderBottomRightRadius: 0,
                paddingTop: 20,
                paddingBottom: 28,
                paddingHorizontal: 20,
                backgroundColor: "#17191D",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.20)",
              }}
            >
              <Pressable
                onPress={() => { setPhotoSourceOpen(false); onChangePhoto?.(); }}
                disabled={saving}
                style={{ minHeight: 43, flexDirection: "row", alignItems: "center", paddingHorizontal: 8 }}
              >
                <Ionicons name="images-outline" size={22} color="#FFFFFF" />
                <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "600", marginLeft: 12 }}>Choose from gallery</Text>
              </Pressable>
              <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.14)" }} />
              <Pressable
                onPress={() => { setPhotoSourceOpen(false); setCameraOpen(true); }}
                disabled={saving}
                style={{ minHeight: 43, flexDirection: "row", alignItems: "center", paddingHorizontal: 8 }}
              >
                <Ionicons name="camera-outline" size={22} color="#FFFFFF" />
                <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "600", marginLeft: 12 }}>Take photo</Text>
              </Pressable>
              <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.14)" }} />
              <Pressable
                onPress={() => {
                  setPhotoSourceOpen(false);
                  if (profilePhotoUri) {
                    setPhotoPreviewOpen(false);
                    setConfirmDeleteOpen(true);
                  }
                }}
                disabled={!profilePhotoUri || saving || deletingPhoto}
                style={{ minHeight: 43, flexDirection: "row", alignItems: "center", paddingHorizontal: 8, opacity: profilePhotoUri ? 1 : 0.45 }}
              >
                <Ionicons name="trash-outline" size={22} color="#FFFFFF" />
                <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "600", marginLeft: 12 }}>Delete</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <Modal
          visible={businessSetupOpen}
          animationType="slide"
          presentationStyle="fullScreen"
          onRequestClose={() => setBusinessSetupOpen(false)}
        >
          <SafeAreaView style={{ flex: 1, backgroundColor: BG }}>
            <View style={{ height: 58, flexDirection: "row", alignItems: "center", paddingHorizontal: 18 }}>
              <Pressable onPress={() => setBusinessSetupOpen(false)} hitSlop={12} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: "#17191D", alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="arrow-back" size={22} color={WHITE} />
              </Pressable>
              <View style={{ flex: 1, marginLeft: 13 }}>
                <Text style={{ color: WHITE, fontSize: 18, fontWeight: "800" }}>Business Account</Text>
                <Text style={{ color: MUTED, fontSize: 11, marginTop: 2 }}>Set up your business profile</Text>
              </View>
              <Pressable
                onPress={async () => {
                  await onSave?.();
                  setBusinessSetupOpen(false);
                }}
                disabled={saving}
                hitSlop={10}
                style={{ paddingHorizontal: 15, paddingVertical: 8, minWidth: 62, borderRadius: 18, backgroundColor: WHITE, alignItems: "center", justifyContent: "center", opacity: saving ? 0.6 : 1 }}
              >
                {saving ? <ActivityIndicator size="small" color={BG} /> : <Text style={{ color: BG, fontSize: 15, fontWeight: "800" }}>Save</Text>}
              </Pressable>
            </View>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
              <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 15, paddingBottom: 38 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <View style={{ padding: 16, borderRadius: 17, backgroundColor: "#17191D", borderWidth: 1, borderColor: "rgba(255,255,255,0.16)", marginBottom: 20 }}>
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: "#292C32", alignItems: "center", justifyContent: "center", marginRight: 12 }}>
                      <Ionicons name="briefcase-outline" size={21} color={WHITE} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: WHITE, fontSize: 15, fontWeight: "800" }}>Business profile details</Text>
                      <Text style={{ color: MUTED, fontSize: 12, marginTop: 3 }}>Add the same profile information available in a personal account.</Text>
                    </View>
                  </View>
                </View>
                {renderField(FIELDS[0])}
                {renderLocationField()}
                {renderGenderField()}
                <View style={{ marginBottom: 13 }}>
                  <Text style={{ color: WHITE, fontSize: 15, fontWeight: "700", marginBottom: 6 }}>Username</Text>
                  <View style={{ minHeight: 48, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: LINE, borderRadius: 24, paddingHorizontal: 15 }}>
                    <Ionicons name="person-outline" size={19} color={WHITE} />
                    <Text numberOfLines={1} style={{ color: WHITE, fontSize: 15, marginLeft: 13, flex: 1 }}>{u?.username || "Username"}</Text>
                    <Ionicons name="lock-closed-outline" size={16} color={WHITE} />
                  </View>
                </View>
                <View style={{ height: 1, backgroundColor: LINE, marginTop: 2, marginBottom: 15 }} />
                {[
                  ["Profile Links", "links", "#4DA3FF"],
                  ["Contact Details", "contact", "#39D98A"],
                  ["Verify Your Business", "verify", "#F5C451"],
                ].map(([label, section, color]) => (
                  <Pressable
                    key={section}
                    onPress={() => setBusinessSection(section)}
                    disabled={saving}
                    accessibilityRole="button"
                    style={{ minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.14)" }}
                  >
                    <Text style={{ color, fontSize: 17, fontWeight: "800" }}>{label}</Text>
                    <Ionicons name="chevron-forward" size={18} color={color} />
                  </Pressable>
                ))}
              </ScrollView>
            </KeyboardAvoidingView>
          </SafeAreaView>
        </Modal>

        <Modal
          visible={!!businessSection}
          animationType="slide"
          presentationStyle="fullScreen"
          onRequestClose={() => setBusinessSection(null)}
        >
          <SafeAreaView style={{ flex: 1, backgroundColor: BG }}>
            <View style={{ height: 58, flexDirection: "row", alignItems: "center", paddingHorizontal: 18 }}>
              <Pressable onPress={() => setBusinessSection(null)} hitSlop={12} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: "#17191D", alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="arrow-back" size={22} color={WHITE} />
              </Pressable>
              <Text style={{ color: WHITE, fontSize: 18, fontWeight: "800", marginLeft: 13 }}>
                {businessSection === "links" ? "Profile Links" : businessSection === "contact" ? "Contact Details" : "Verify Your Business"}
              </Text>
            </View>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
              <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 22, paddingBottom: 38 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                {businessSection === "links" ? (
                  <>
                    <Text style={{ color: MUTED, fontSize: 13, marginBottom: 18 }}>Add your business website and social profile links.</Text>
                    {FIELDS.slice(3).map(renderField)}
                  </>
                ) : null}
                {businessSection === "contact" ? (
                  <>
                    {renderContactField("phone_number", "Phone Number", "call-outline", { prefix: "+91", keyboardType: "phone-pad", placeholder: "Enter phone number" })}
                    {renderContactField("contact_email", "Gmail", "mail-outline", { keyboardType: "email-address", email: true, placeholder: "example@gmail.com" })}
                    {renderContactField("whatsapp_number", "WhatsApp Number", "logo-whatsapp", { prefix: "+91", keyboardType: "phone-pad", placeholder: "Enter WhatsApp number" })}
                    {renderContactField("business_address", "Business Address", "location-outline", { multiline: true, placeholder: "Enter business address" })}
                  </>
                ) : null}
                {businessSection === "verify" ? (
                  <>
                    <Text style={{ color: MUTED, fontSize: 13, marginBottom: 18 }}>Enter your business registration information for verification.</Text>
                    {renderContactField("business_name", "Business Name", "business-outline", { placeholder: "Enter registered business name" })}
                    {renderContactField("registration_details", "Registration Details", "document-text-outline", { multiline: true, placeholder: "Enter business registration details" })}
                  </>
                ) : null}
              </ScrollView>
            </KeyboardAvoidingView>
          </SafeAreaView>
        </Modal>

        <ProfilePhotoCamera
          visible={cameraOpen}
          onClose={() => setCameraOpen(false)}
          onCapture={onCapturePhoto}
        />
      </SafeAreaView>
    </Modal>
  );
}
