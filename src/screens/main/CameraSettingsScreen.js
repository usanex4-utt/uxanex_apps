import React, { useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Switch,
  Platform,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

const MAX_CONTENT_WIDTH = 600;
const ROW_PADDING = 14;
const ICON_GAP = 12;

function SettingItem({ icon, title, subtitle, value, onValueChange, iconBox }) {
  return (
    <View
      style={{
        minHeight: 72,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: ROW_PADDING,
        paddingVertical: 12,
      }}
    >
      <View
        style={{
          width: iconBox,
          height: iconBox,
          borderRadius: 12,
          backgroundColor: "#252a32",
          alignItems: "center",
          justifyContent: "center",
          marginRight: ICON_GAP,
        }}
      >
        <Ionicons name={icon} size={21} color="#fff" />
      </View>

      <View style={{ flex: 1, minWidth: 0, paddingRight: 10 }}>
        <Text
          maxFontSizeMultiplier={1.3}
          style={{ color: "#fff", fontSize: 15, lineHeight: 20, fontWeight: "600" }}
        >
          {title}
        </Text>
        {!!subtitle && (
          <Text
            maxFontSizeMultiplier={1.3}
            style={{ color: "#9ca3af", fontSize: 12, lineHeight: 17, marginTop: 3 }}
          >
            {subtitle}
          </Text>
        )}
      </View>

      {/* Fixed-width slot keeps switches aligned on both platforms */}
      <View style={{ width: 52, alignItems: "flex-end", justifyContent: "center" }}>
        <Switch
          value={value}
          onValueChange={onValueChange}
          trackColor={{ false: "#555b65", true: "#247cff" }}
          thumbColor="#fff"
          ios_backgroundColor="#555b65"
          accessibilityLabel={title}
        />
      </View>
    </View>
  );
}

function SectionTitle({ children, style }) {
  return (
    <Text
      maxFontSizeMultiplier={1.3}
      style={[
        {
          color: "#9ca3af",
          fontSize: 11,
          fontWeight: "800",
          letterSpacing: 1.4,
          marginBottom: 10,
          marginLeft: 5,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

function Divider({ inset }) {
  return (
    <View
      style={{ height: 1, backgroundColor: "rgba(255,255,255,0.07)", marginLeft: inset }}
    />
  );
}

export default function CameraSettingsScreen({ navigation }) {
  const [grid, setGrid] = useState(false);
  const [mirror, setMirror] = useState(false);
  const [saveToDevice, setSaveToDevice] = useState(true);
  const [shutterSound, setShutterSound] = useState(true);

  const { width } = useWindowDimensions();
  const isSmall = width < 360;
  const screenPadding = isSmall ? 12 : 18;
  const iconBox = isSmall ? 36 : 40;
  const dividerInset = ROW_PADDING + iconBox + ICON_GAP;

  // Same centered column for header and content (useful on tablets / landscape)
  const column = { width: "100%", maxWidth: MAX_CONTENT_WIDTH, alignSelf: "center" };

  const card = { backgroundColor: "#171a1f", borderRadius: 18, overflow: "hidden" };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: "#000" }}
      edges={["top", "bottom", "left", "right"]}
    >
      <View style={{ borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.08)" }}>
        <View
          style={[
            column,
            {
              minHeight: 58,
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: screenPadding,
              paddingVertical: 8,
            },
          ]}
        >
          <Pressable
            onPress={() => navigation.goBack()}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => ({
              width: 40,
              height: 40,
              marginLeft: -8, // optically aligns the arrow with the cards
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Ionicons
              name={Platform.OS === "ios" ? "chevron-back" : "arrow-back"}
              size={24}
              color="#fff"
            />
          </Pressable>
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
            style={{ flex: 1, color: "#fff", fontSize: 19, fontWeight: "800", marginLeft: 8 }}
          >
            Camera Settings
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: screenPadding,
          paddingTop: 18,
          paddingBottom: 36,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={column}>
          <SectionTitle>CAPTURE</SectionTitle>
          <View style={card}>
            <SettingItem
              icon="grid-outline"
              title="Grid lines"
              subtitle="Show framing guides on the camera"
              value={grid}
              onValueChange={setGrid}
              iconBox={iconBox}
            />
            <Divider inset={dividerInset} />
            <SettingItem
              icon="phone-portrait-outline"
              title="Save to device"
              subtitle="Save captured photos and videos to your device"
              value={saveToDevice}
              onValueChange={setSaveToDevice}
              iconBox={iconBox}
            />
          </View>

          <SectionTitle style={{ marginTop: 26 }}>CAMERA</SectionTitle>
          <View style={card}>
            <SettingItem
              icon="invert-mode-outline"
              title="Mirror front camera"
              subtitle="Flip selfies to match the preview"
              value={mirror}
              onValueChange={setMirror}
              iconBox={iconBox}
            />
            <Divider inset={dividerInset} />
            <SettingItem
              icon="volume-high-outline"
              title="Shutter sound"
              subtitle="Play a sound when taking a photo"
              value={shutterSound}
              onValueChange={setShutterSound}
              iconBox={iconBox}
            />
          </View>

          <Text
            maxFontSizeMultiplier={1.3}
            style={{
              color: "#77808d",
              fontSize: 12,
              lineHeight: 18,
              marginTop: 18,
              marginHorizontal: 4,
            }}
          >
            Camera preferences are shown here. Some options may depend on device and browser
            support.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}