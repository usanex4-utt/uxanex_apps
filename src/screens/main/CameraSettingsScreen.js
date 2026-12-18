import React, { useState } from "react";
import { View, Text, Pressable, ScrollView, Switch } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

function SettingItem({ icon, title, subtitle, value, onValueChange }) {
  return (
    <View style={{ minHeight: 70, flexDirection: "row", alignItems: "center", paddingHorizontal: 15, paddingVertical: 12 }}>
      <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: "#252a32", alignItems: "center", justifyContent: "center", marginRight: 13 }}>
        <Ionicons name={icon} size={21} color="#fff" />
      </View>
      <View style={{ flex: 1, paddingRight: 10 }}>
        <Text style={{ color: "#fff", fontSize: 15, fontWeight: "600" }}>{title}</Text>
        {!!subtitle && <Text style={{ color: "#9ca3af", fontSize: 12, marginTop: 4 }}>{subtitle}</Text>}
      </View>
      <Switch value={value} onValueChange={onValueChange} trackColor={{ false: "#555b65", true: "#247cff" }} thumbColor="#fff" />
    </View>
  );
}

export default function CameraSettingsScreen({ navigation }) {
  const [grid, setGrid] = useState(false);
  const [mirror, setMirror] = useState(false);
  const [saveToDevice, setSaveToDevice] = useState(true);
  const [shutterSound, setShutterSound] = useState(true);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#090b10" }} edges={["top", "bottom"]}>
      <View style={{ height: 58, flexDirection: "row", alignItems: "center", paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.08)" }}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </Pressable>
        <Text style={{ color: "#fff", fontSize: 19, fontWeight: "800", marginLeft: 10 }}>Camera Settings</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 36 }} showsVerticalScrollIndicator={false}>
        <Text style={{ color: "#9ca3af", fontSize: 11, fontWeight: "800", letterSpacing: 1.4, marginBottom: 10, marginLeft: 5 }}>CAPTURE</Text>
        <View style={{ backgroundColor: "#171a1f", borderRadius: 18, overflow: "hidden" }}>
          <SettingItem icon="grid-outline" title="Grid lines" subtitle="Show framing guides on the camera" value={grid} onValueChange={setGrid} />
          <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.07)", marginLeft: 68 }} />
          <SettingItem icon="phone-portrait-outline" title="Save to device" subtitle="Save captured photos and videos to your device" value={saveToDevice} onValueChange={setSaveToDevice} />
        </View>

        <Text style={{ color: "#9ca3af", fontSize: 11, fontWeight: "800", letterSpacing: 1.4, marginTop: 26, marginBottom: 10, marginLeft: 5 }}>CAMERA</Text>
        <View style={{ backgroundColor: "#171a1f", borderRadius: 18, overflow: "hidden" }}>
          <SettingItem icon="invert-mode-outline" title="Mirror front camera" subtitle="Flip selfies to match the preview" value={mirror} onValueChange={setMirror} />
          <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.07)", marginLeft: 68 }} />
          <SettingItem icon="volume-high-outline" title="Shutter sound" subtitle="Play a sound when taking a photo" value={shutterSound} onValueChange={setShutterSound} />
        </View>
        <Text style={{ color: "#77808d", fontSize: 12, lineHeight: 18, marginTop: 18, marginHorizontal: 4 }}>
          Camera preferences are shown here. Some options may depend on device and browser support.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
