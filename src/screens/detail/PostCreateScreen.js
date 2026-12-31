import { useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  Image,
  Alert,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { api } from "../../api/client";
import { EP } from "../../api/endpoints";

import MusicField from "../../components/music/MusicField";
import { attachMusic } from "../../api/music";

const MAX_MEDIA = 10;

export default function PostCreateScreen({ navigation, route }) {
  // Photos, caption and song may arrive from the camera screen.
  const [media, setMedia] = useState(() => (route?.params?.selectedAssets || []).slice(0, MAX_MEDIA));
  const [caption, setCaption] = useState(route?.params?.caption || "");
  const [visibility, setVisibility] = useState("public");
  const [busy, setBusy] = useState(false);
  const [track, setTrack] = useState(route?.params?.track || null);

  const pickMedia = async () => {
    if (busy || media.length >= MAX_MEDIA) return;
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Permission needed", "Allow gallery access to select photos.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        selectionLimit: MAX_MEDIA - media.length,
        quality: 0.9,
      });
      if (result.canceled || !result.assets?.length) return;
      setMedia((current) => [...current, ...result.assets].slice(0, MAX_MEDIA));
    } catch (error) {
      Alert.alert("Gallery error", error?.message || "Could not open gallery.");
    }
  };

  const uploadOne = async (asset, index) => {
    if (!asset?.uri) {
      throw new Error("Selected photo has no valid URI.");
    }
    if (asset.type === "video" || String(asset.mimeType || "").startsWith("video/")) {
      throw new Error("Posts accept photos only. Please select a photo.");
    }

    const extension = (asset.fileName || asset.uri.split("?")[0]).split(".").pop()?.toLowerCase();

    const mime =
      asset.mimeType ||
      (extension === "png" ? "image/png" : extension === "webp" ? "image/webp" : "image/jpeg");
    if (!["image/jpeg", "image/png", "image/webp"].includes(mime.toLowerCase())) {
      throw new Error("Please select a JPG, PNG or WebP photo.");
    }

    const filename = asset.fileName || `utanexa-post-${Date.now()}-${index}.${extension || "jpg"}`;

    const form = new FormData();

    if (Platform.OS === "web") {
      let file = asset.file;

      if (!file) {
        const response = await fetch(asset.uri);

        if (!response.ok) {
          throw new Error("Could not read selected media.");
        }

        file = await response.blob();
      }

      form.append("file", new File([file], filename, { type: mime }));
    } else {
      form.append("file", {
        uri: asset.uri,
        name: filename,
        type: mime,
      });
    }

    const uploaded = await api(EP.postsUpload, {
      method: "POST",
      form,
    });

    const url = uploaded?.url || uploaded?.ufsUrl || uploaded?.ufs_url;

    const fileKey = uploaded?.file_key || uploaded?.fileKey || uploaded?.key;

    if (!url || !fileKey) {
      console.error("[Post Upload] Invalid response:", uploaded);
      throw new Error("Upload completed but backend did not return a valid file URL and key.");
    }

    return {
      url,
      file_key: fileKey,
      type: uploaded?.media_type || uploaded?.mimeType || mime,
    };
  };

  const publish = async () => {
    if (busy) return;
    if (!media.length && !caption.trim()) {
      Alert.alert("Add something", "Select a photo or write a caption.");
      return;
    }
    setBusy(true);
    try {
      const uploadedMedia = [];
      for (let i = 0; i < media.length; i += 1) {
        uploadedMedia.push(await uploadOne(media[i], i));
      }
      const created = await api(EP.postsCreate, {
        method: "POST",
        body: { caption: caption.trim(), media: uploadedMedia, visibility },
      });
      const added = await attachMusic("post", created?.post?.id, track);
      Alert.alert(
        "Posted",
        added ? "Your post has been shared." : "Your post has been shared, but the music could not be added.",
      );
      navigation.navigate("Tabs", {
        screen: "Posts",
        params: {
          refreshKey: Date.now(),
        },
      });
    } catch (error) {
      Alert.alert("Post failed", error?.message || "Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#080B10]" edges={["top"]}>
      <View className="h-14 px-4 flex-row items-center justify-between">
        <Pressable
          onPress={() => navigation.goBack()}
          disabled={busy}
          className="w-10 h-10 items-center justify-center"
        >
          <Ionicons name="close" size={27} color="#fff" />
        </Pressable>
        <Text className="text-white text-[17px] font-bold">Create Post</Text>
        <Pressable
          onPress={publish}
          disabled={busy}
          className={`px-5 h-9 rounded-full items-center justify-center ${busy ? "bg-white/15" : "bg-[#168cff]"}`}
        >
          {busy ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text className="text-white font-bold">Share</Text>
          )}
        </Pressable>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-white font-semibold text-[15px]">Photos</Text>
            <Text className="text-[#9299A5] text-xs">
              {media.length}/{MAX_MEDIA}
            </Text>
          </View>
          <View className="flex-row flex-wrap">
            {media.map((item, index) => (
              <View
                key={item.assetId || item.uri || index}
                className="w-[31.5%] aspect-square mr-[1.8%] mb-2 relative rounded-xl overflow-hidden bg-[#171A20]"
              >
                <Image source={{ uri: item.uri }} className="w-full h-full" resizeMode="cover" />
                <Pressable
                  onPress={() => setMedia((current) => current.filter((_, i) => i !== index))}
                  disabled={busy}
                  className="absolute top-1 right-1 w-7 h-7 rounded-full bg-black/75 items-center justify-center"
                >
                  <Ionicons name="close" size={17} color="#fff" />
                </Pressable>
                <View className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/65">
                  <Text className="text-white text-[10px]">{index + 1}</Text>
                </View>
              </View>
            ))}
            {media.length < MAX_MEDIA && (
              <Pressable
                onPress={pickMedia}
                disabled={busy}
                className="w-[31.5%] aspect-square mr-[1.8%] mb-2 rounded-xl border border-dashed border-white/25 items-center justify-center bg-[#15181E]"
              >
                <Ionicons name="add" size={34} color="#fff" />
                <Text className="text-[#AEB5C0] text-xs mt-1">Add photo</Text>
              </Pressable>
            )}
          </View>

          <Text className="text-white font-semibold text-[15px] mt-5 mb-2">Caption</Text>
          <TextInput
            value={caption}
            onChangeText={setCaption}
            editable={!busy}
            multiline
            maxLength={5000}
            placeholder="Write a caption… add #hashtags"
            placeholderTextColor="#707987"
            textAlignVertical="top"
            className="min-h-[130px] rounded-2xl bg-[#15181E] px-4 py-3 text-white text-[14px]"
          />
          <Text className="text-[#78818E] text-right text-[11px] mt-1">{caption.length}/5000</Text>

          <MusicField clip value={track} onChange={setTrack} disabled={busy} />

          <Text className="text-white font-semibold text-[15px] mt-5 mb-3">Post visibility</Text>
          <View className="flex-row gap-2">
            {[
              ["public", "Public", "globe-outline"],
              ["private", "Only me", "lock-closed-outline"],
            ].map(([value, label, icon]) => (
              <Pressable
                key={value}
                onPress={() => setVisibility(value)}
                disabled={busy}
                className={`flex-1 rounded-xl py-3 items-center ${visibility === value ? "bg-[#18344D]" : "bg-[#15181E]"}`}
              >
                <Ionicons name={icon} size={18} color="#fff" />
                <Text className="text-white text-[11px] mt-1">{label}</Text>
              </Pressable>
            ))}
          </View>
          <Text className="text-[#7E8794] text-xs mt-4 leading-5">
            You can add up to 10 photos in one post. Videos are not supported in Posts.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
