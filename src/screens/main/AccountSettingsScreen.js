import { View, Text, Pressable, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

export default function AccountSettingsScreen({ navigation }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#000000" }} edges={["top"]}>
      <View style={{ height: 64, flexDirection: "row", alignItems: "center", paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.1)" }}>
        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="arrow-back" size={23} color="#FFFFFF" />
        </Pressable>
        <Text style={{ marginLeft: 12, color: "#FFFFFF", fontSize: 20, fontWeight: "700" }}>Account Settings</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 18 }}>
        <Text style={{ color: "#9B9B9B", fontSize: 12, fontWeight: "700", letterSpacing: 1.5, marginBottom: 12 }}>SECURITY</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate("TwoFactorSettings")}
          style={({ pressed }) => ({
            minHeight: 72, flexDirection: "row", alignItems: "center",
            borderRadius: 16, backgroundColor: "#202020", paddingHorizontal: 16,
            opacity: pressed ? 0.75 : 1,
          })}
        >
          <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.1)", alignItems: "center", justifyContent: "center", marginRight: 12 }}>
            <Ionicons name="shield-checkmark-outline" size={23} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "600" }}>Two-Step Verification</Text>
            <Text style={{ color: "#A3A3A3", fontSize: 12, marginTop: 4 }}>Protect your account with an authenticator app</Text>
          </View>
          <Ionicons name="chevron-forward" size={19} color="#888888" />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
