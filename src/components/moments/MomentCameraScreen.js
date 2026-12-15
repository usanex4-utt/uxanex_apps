import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";

export default function MomentCameraScreen({ navigation }) {
  const [busy, setBusy] = useState(false);

  const openCapture = async (mediaType) => {
    if (busy) return;
    setBusy(true);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Camera permission needed",
          "Allow camera access in Settings to capture a Moment."
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes:
          mediaType === "video"
            ? ImagePicker.MediaTypeOptions.Videos
            : ImagePicker.MediaTypeOptions.Images,
        quality: 0.9,
        videoMaxDuration: 60,
        allowsEditing: false,
      });

      if (result.canceled || !result.assets?.[0]) return;

      const selectedAsset = result.assets[0];
      navigation.replace("MomentCreate", {
        initialType: mediaType,
        selectedAsset,
      });
    } catch (error) {
      Alert.alert(
        "Camera unavailable",
        error?.message || "Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  const openGallery = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Gallery permission needed",
          "Allow photo library access to choose media."
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        quality: 0.9,
        videoMaxDuration: 60,
        allowsEditing: false,
      });
      if (result.canceled || !result.assets?.[0]) return;

      const selectedAsset = result.assets[0];
      const mediaType =
        selectedAsset.type === "video" ||
        selectedAsset.mimeType?.startsWith("video/")
          ? "video"
          : "image";
      navigation.replace("MomentCreate", {
        initialType: mediaType,
        selectedAsset,
      });
    } catch (error) {
      Alert.alert(
        "Gallery unavailable",
        error?.message || "Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={{ flex: 1, backgroundColor: "#05070b" }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 20,
          paddingVertical: 14,
        }}
      >
        <Pressable
          onPress={() => navigation.goBack()}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(255,255,255,0.09)",
          }}
        >
          <Ionicons name="arrow-back" size={23} color="#fff" />
        </Pressable>
        <Text
          style={{
            color: "#fff",
            fontSize: 19,
            fontWeight: "800",
            marginLeft: 16,
          }}
        >
          Create Moment
        </Text>
      </View>

      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          paddingHorizontal: 28,
        }}
      >
        <View
          style={{
            width: 176,
            height: 176,
            borderRadius: 88,
            borderWidth: 1,
            borderColor: "rgba(167,139,250,0.55)",
            backgroundColor: "rgba(139,92,246,0.12)",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 28,
          }}
        >
          <Ionicons name="camera" size={76} color="#c4b5fd" />
        </View>

        <Text
          style={{
            color: "#fff",
            fontSize: 25,
            fontWeight: "900",
            textAlign: "center",
          }}
        >
          Capture your Moment
        </Text>
        <Text
          style={{
            color: "#9ca3af",
            fontSize: 14,
            lineHeight: 21,
            textAlign: "center",
            marginTop: 10,
            marginBottom: 34,
          }}
        >
          Take a photo or record a short video. You can add text, effects and
          music in the editor before sharing.
        </Text>

        {busy ? (
          <ActivityIndicator size="large" color="#a78bfa" />
        ) : (
          <>
            <Pressable
              onPress={() => openCapture("image")}
              style={{
                width: "100%",
                minHeight: 58,
                borderRadius: 18,
                backgroundColor: "#7c3aed",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 12,
              }}
            >
              <Ionicons name="camera-outline" size={23} color="#fff" />
              <Text
                style={{
                  color: "#fff",
                  fontSize: 16,
                  fontWeight: "800",
                  marginLeft: 10,
                }}
              >
                Take Photo
              </Text>
            </Pressable>

            <Pressable
              onPress={() => openCapture("video")}
              style={{
                width: "100%",
                minHeight: 58,
                borderRadius: 18,
                backgroundColor: "#171923",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.14)",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 12,
              }}
            >
              <Ionicons name="videocam-outline" size={23} color="#fff" />
              <Text
                style={{
                  color: "#fff",
                  fontSize: 16,
                  fontWeight: "800",
                  marginLeft: 10,
                }}
              >
                Record Video
              </Text>
            </Pressable>

            <Pressable
              onPress={openGallery}
              style={{
                width: "100%",
                minHeight: 54,
                borderRadius: 18,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="images-outline" size={21} color="#c4b5fd" />
              <Text
                style={{
                  color: "#c4b5fd",
                  fontSize: 15,
                  fontWeight: "700",
                  marginLeft: 9,
                }}
              >
                Choose from Gallery
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
