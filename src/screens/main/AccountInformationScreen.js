import { View, Text, Pressable, ScrollView, StatusBar } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

const BG = "#000000";
const CARD = "#111317";
const MUTED = "#969BA5";
const WHITE = "#FFFFFF";

function formatDate(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function InfoRow({ icon, label, value }) {
  return (
    <View style={{ minHeight: 76, flexDirection: "row", alignItems: "center", paddingHorizontal: 15, paddingVertical: 13 }}>
      <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: "#202329", alignItems: "center", justifyContent: "center", marginRight: 13 }}>
        <Ionicons name={icon} size={20} color="#FFFFFF" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: MUTED, fontSize: 12, marginBottom: 5 }}>{label}</Text>
        <Text selectable style={{ color: WHITE, fontSize: 15, fontWeight: "700" }}>{String(value ?? "Not available")}</Text>
      </View>
    </View>
  );
}

export default function AccountInformationScreen({ navigation, route }) {
  const user = route?.params?.user || {};
  const username = user.username ? "@" + user.username : "Not available";
  const userId = user.user_id ?? user.id ?? "Not available";
  const created = user.created_at || user.createdAt || user.joined_at || user.date_created;
  const rawType = user.account_type || user.accountType;
  const accountType = rawType
    ? (String(rawType).toLowerCase().includes("business") ? "Business Account" : "Personal Account")
    : "Not available";

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: BG }}>
      <StatusBar barStyle="light-content" backgroundColor={BG} />
      <View style={{ height: 58, flexDirection: "row", alignItems: "center", paddingHorizontal: 17 }}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "#17191D", alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="arrow-back" size={22} color={WHITE} />
        </Pressable>
        <Text style={{ color: WHITE, fontSize: 18, fontWeight: "800", marginLeft: 14 }}>Account Information</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 20, paddingBottom: 36 }} showsVerticalScrollIndicator={false}>
        <View style={{ alignItems: "center", marginBottom: 25 }}>
          <View style={{ width: 76, height: 76, borderRadius: 25, backgroundColor: "#17191D", borderWidth: 1, borderColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="shield-checkmark-outline" size={37} color={WHITE} />
          </View>
          <Text style={{ color: WHITE, fontSize: 20, fontWeight: "800", marginTop: 14 }}>Account details</Text>
          <Text style={{ color: MUTED, fontSize: 13, marginTop: 6, textAlign: "center" }}>Your UtaNexa account information</Text>
        </View>

        <View style={{ backgroundColor: CARD, borderRadius: 20, borderWidth: 1, borderColor: "#292C32", overflow: "hidden" }}>
          <InfoRow icon="at-outline" label="Username" value={username} />
          <View style={{ height: 1, backgroundColor: "#292C32", marginLeft: 70 }} />
          <InfoRow icon="finger-print-outline" label="User ID" value={userId} />
          <View style={{ height: 1, backgroundColor: "#292C32", marginLeft: 70 }} />
          <InfoRow icon="calendar-outline" label="Account created" value={formatDate(created)} />
          <View style={{ height: 1, backgroundColor: "#292C32", marginLeft: 70 }} />
          <InfoRow icon="briefcase-outline" label="Account type" value={accountType} />
        </View>

        <View style={{ flexDirection: "row", alignItems: "flex-start", marginTop: 17, paddingHorizontal: 4 }}>
          <Ionicons name="lock-closed-outline" size={16} color={MUTED} style={{ marginTop: 1, marginRight: 8 }} />
          <Text style={{ flex: 1, color: MUTED, fontSize: 12, lineHeight: 18 }}>This information is shown from the account data available to UtaNexa. If a field is not provided by the server, it is marked as Not available.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
