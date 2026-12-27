import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  Image,
  Modal,
  FlatList,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { STATES, Field, inputStyle } from "./profileSetupScreen/helpers";

export default function ProfileSetupScreen({ navigation, route }) {
  const account = route?.params?.user || {};
  const [name, setName] = useState(account.name || "");
  const [username] = useState(account.username || "");
  const [accountType, setAccountType] = useState("Personal Account");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [referral, setReferral] = useState("");
  const [referralOpen, setReferralOpen] = useState(false);
  const [stateOpen, setStateOpen] = useState(false);
  const [genderOpen, setGenderOpen] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [businessName, setBusinessName] = useState("");
  const [registrationDetails, setRegistrationDetails] = useState("");

  const pickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission required", "Please allow photo access to select a profile picture.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (!result.canceled && result.assets?.[0]?.uri) setPhoto(result.assets[0].uri);
  };

  const field = (label, value, setter, placeholder, props = {}) => (
    <Field label={label}>
      <TextInput
        value={value}
        onChangeText={setter}
        placeholder={placeholder}
        placeholderTextColor="#777777"
        style={inputStyle}
        {...props}
      />
    </Field>
  );

  const selectBox = (value, placeholder, onPress) => (
    <Pressable
      onPress={onPress}
      style={[
        inputStyle,
        { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
      ]}
    >
      <Text style={{ color: value ? "#ffffff" : "#777777", fontSize: 14 }}>
        {value || placeholder}
      </Text>
      <Ionicons name="chevron-down" size={19} color="#ffffff" />
    </Pressable>
  );

  const save = () => {
    if (!name.trim()) return Alert.alert("Required", "Please enter your full name.");
    if (!state) return Alert.alert("Required", "Please select your state.");
    if (!city.trim()) return Alert.alert("Required", "Please enter your city.");
    Alert.alert(
      "Profile form ready",
      "The Profile Setup page is created. Database saving for these new profile fields needs the matching backend and database update before this button can save them.",
      [{ text: "OK" }],
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#000000" }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 38 }}
        >
          <View
            style={{
              height: 54,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={{ padding: 5 }}>
              <Ionicons name="arrow-back" size={23} color="#ffffff" />
            </Pressable>
            <Text style={{ color: "#ffffff", fontSize: 14, fontWeight: "800", letterSpacing: 1.4 }}>
              PROFILE SETUP
            </Text>
          </View>

          <Text style={{ color: "#ffffff", fontSize: 25, fontWeight: "800", marginTop: 14 }}>
            Complete Your Profile
          </Text>
          <Text
            style={{
              color: "#929292",
              fontSize: 13,
              lineHeight: 20,
              marginTop: 7,
              marginBottom: 22,
            }}
          >
            Add your details to complete your UtaNexa profile.
          </Text>

          <Pressable
            onPress={pickPhoto}
            style={{ alignSelf: "center", alignItems: "center", marginBottom: 25 }}
          >
            <View
              style={{
                width: 94,
                height: 94,
                borderRadius: 47,
                borderWidth: 1,
                borderColor: "#444444",
                backgroundColor: "#000000",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              {photo ? (
                <Image source={{ uri: photo }} style={{ width: "100%", height: "100%" }} />
              ) : (
                <Ionicons name="camera-outline" size={32} color="#ffffff" />
              )}
            </View>
            <Text style={{ color: "#ffffff", fontSize: 13, fontWeight: "600", marginTop: 9 }}>
              Add Profile Photo
            </Text>
            <Text style={{ color: "#777777", fontSize: 11, marginTop: 3 }}>Optional</Text>
          </Pressable>

          <Field label="Account Type">
            <View style={{ flexDirection: "row", gap: 10 }}>
              {["Personal Account", "Registered Business"].map((item) => (
                <Pressable
                  key={item}
                  onPress={() => setAccountType(item)}
                  style={{
                    flex: 1,
                    minHeight: 54,
                    borderRadius: 11,
                    borderWidth: 1,
                    borderColor: accountType === item ? "#ffffff" : "#303030",
                    backgroundColor: "#000000",
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    paddingHorizontal: 7,
                  }}
                >
                  <Ionicons
                    name={item === "Personal Account" ? "person-outline" : "business-outline"}
                    size={17}
                    color="#ffffff"
                  />
                  <Text
                    style={{
                      color: "#ffffff",
                      fontSize: 11,
                      fontWeight: "600",
                      marginLeft: 6,
                      textAlign: "center",
                      flexShrink: 1,
                    }}
                  >
                    {item}
                  </Text>
                </Pressable>
              ))}
            </View>
          </Field>

          {field("Full Name", name, setName, "Enter your full name")}
          {accountType === "Registered Business" && (
            <>
              {field(
                "Business Name",
                businessName,
                setBusinessName,
                "Enter registered business name",
              )}
              {field(
                "Registration Details",
                registrationDetails,
                setRegistrationDetails,
                "Enter registration details",
              )}
            </>
          )}
          {field("Date of Birth", dob, setDob, "DD / MM / YYYY", {
            keyboardType: "numbers-and-punctuation",
            maxLength: 10,
          })}
          <Field label="Gender">
            {selectBox(gender, "Select Gender", () => setGenderOpen(true))}
          </Field>
          <Field label="State">{selectBox(state, "Select State", () => setStateOpen(true))}</Field>
          {field("City", city, setCity, "Enter City")}
          <Field label="Username">
            <View
              style={[
                inputStyle,
                { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
              ]}
            >
              <Text style={{ color: username ? "#ffffff" : "#777777", fontSize: 14 }}>
                {username || "Username will appear here"}
              </Text>
              <Ionicons name="lock-closed-outline" size={17} color="#888888" />
            </View>
          </Field>

          <Pressable
            onPress={() => setReferralOpen(!referralOpen)}
            style={{
              minHeight: 48,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              borderTopWidth: 1,
              borderTopColor: "#252525",
              marginTop: 3,
            }}
          >
            <Text style={{ color: "#ffffff", fontSize: 13, fontWeight: "600" }}>
              Have a Referral Code? (Optional)
            </Text>
            <Ionicons
              name={referralOpen ? "chevron-up" : "chevron-down"}
              size={19}
              color="#ffffff"
            />
          </Pressable>
          {referralOpen &&
            field("Referral Code", referral, setReferral, "Enter Referral Code", {
              autoCapitalize: "characters",
            })}

          <Pressable
            onPress={save}
            style={{
              height: 52,
              borderRadius: 11,
              backgroundColor: "#101B2C",
              alignItems: "center",
              justifyContent: "center",
              marginTop: 18,
            }}
          >
            <Text style={{ color: "#ffffff", fontSize: 14, fontWeight: "800", letterSpacing: 1 }}>
              SAVE DETAILS
            </Text>
          </Pressable>
          <Text style={{ color: "#686868", fontSize: 11, textAlign: "center", marginTop: 12 }}>
            Your profile details belong to your UtaNexa account.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={stateOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setStateOpen(false)}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.82)", justifyContent: "flex-end" }}>
          <View
            style={{
              height: "75%",
              backgroundColor: "#000000",
              borderTopWidth: 1,
              borderColor: "#333333",
              borderTopLeftRadius: 18,
              borderTopRightRadius: 18,
              padding: 18,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <Text style={{ color: "#ffffff", fontSize: 17, fontWeight: "700" }}>
                Select State / UT
              </Text>
              <Pressable onPress={() => setStateOpen(false)}>
                <Ionicons name="close" size={24} color="#ffffff" />
              </Pressable>
            </View>
            <FlatList
              data={STATES}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    setState(item);
                    setStateOpen(false);
                  }}
                  style={{
                    paddingVertical: 13,
                    borderBottomWidth: 1,
                    borderBottomColor: "#202020",
                  }}
                >
                  <Text style={{ color: "#ffffff", fontSize: 14 }}>{item}</Text>
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>

      <Modal
        visible={genderOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setGenderOpen(false)}
      >
        <Pressable
          onPress={() => setGenderOpen(false)}
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.8)",
            justifyContent: "center",
            padding: 28,
          }}
        >
          <View
            style={{
              backgroundColor: "#000000",
              borderWidth: 1,
              borderColor: "#333333",
              borderRadius: 14,
              padding: 18,
            }}
          >
            {["Male", "Female", "Other", "Prefer not to say"].map((item) => (
              <Pressable
                key={item}
                onPress={() => {
                  setGender(item);
                  setGenderOpen(false);
                }}
                style={{ paddingVertical: 14 }}
              >
                <Text style={{ color: "#ffffff", fontSize: 15 }}>{item}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
