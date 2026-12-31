import { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import * as FileSystem from "expo-file-system";
import VideoPicker from "../../components/reel-upload/VideoPicker";
import TagField, {
  Field,
  inputBase,
  parseTags,
  TagChips,
} from "../../components/reel-upload/TagField";
import CategoryPicker from "../../components/reel-upload/CategoryPicker";
import LanguagePicker from "../../components/reel-upload/LanguagePicker";

import MusicField from "../../components/music/MusicField";
import { attachMusic } from "../../api/music";

const MIME = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  mkv: "video/x-matroska",
};

export default function ReelUploadScreen({ navigation, route }) {
  const sourceMomentVideoUrl = route?.params?.sourceMomentVideoUrl;
  const sourceMomentCaption = route?.params?.sourceMomentCaption || "";
  const [video, setVideo] = useState(() => route?.params?.selectedAsset || null);
  const [caption, setCaption] = useState(sourceMomentCaption);
  const [hashtags, setHashtags] = useState("");
  const [language, setLanguage] = useState("");
  const [category, setCategory] = useState("reels");
  const [busy, setBusy] = useState(false);
  const [track, setTrack] = useState(route?.params?.track || null);

  // ── Toast State ──
  const [toast, setToast] = useState(null);

  const abortRef = useRef(null);

  // When opened from an owner's video Moment, reuse that exact video and caption.
  useEffect(() => {
    let active = true;
    if (!sourceMomentVideoUrl)
      return () => {
        active = false;
      };

    setCaption(sourceMomentCaption);
    const prepareMomentVideo = async () => {
      try {
        let localUri = sourceMomentVideoUrl;
        if (/^https?:\/\//i.test(sourceMomentVideoUrl)) {
          const directory = FileSystem.cacheDirectory || FileSystem.documentDirectory;
          if (!directory) throw new Error("Video cache is unavailable.");
          const downloaded = await FileSystem.downloadAsync(
            sourceMomentVideoUrl,
            `${directory}utanexa-moment-reel-${Date.now()}.mp4`,
          );
          localUri = downloaded?.uri;
        }
        if (!localUri) throw new Error("Could not prepare this Moment video.");
        if (active) {
          setVideo({
            uri: localUri,
            fileName: "utanexa-moment-reel.mp4",
            mimeType: "video/mp4",
          });
        }
      } catch (error) {
        if (active)
          setToast({ type: "error", msg: error?.message || "Could not load Moment video." });
      }
    };
    prepareMomentVideo();
    return () => {
      active = false;
    };
  }, [sourceMomentVideoUrl, sourceMomentCaption]);

  const buildFormData = async () => {
    const extFromUri = (video.uri.split("?")[0].split(".").pop() || "").toLowerCase();
    const extFromName = (video.fileName?.split(".").pop() || "").toLowerCase();
    const ext = MIME[extFromName] ? extFromName : MIME[extFromUri] ? extFromUri : "mp4";
    const filename =
      video.fileName && /\.\w+$/.test(video.fileName)
        ? video.fileName
        : `reel_${Date.now()}.${ext}`;
    const mimeType =
      video.mimeType && video.mimeType.startsWith("video/") ? video.mimeType : MIME[ext];
    const fd = new FormData();
    if (Platform.OS === "web") {
      let blob;
      if (video.file) blob = video.file;
      else {
        const resp = await fetch(video.uri);
        blob = await resp.blob();
      }
      const fileObj = new File([blob], filename, { type: mimeType });
      fd.append("video", fileObj, filename);
    } else {
      fd.append("video", { uri: video.uri, name: filename, type: mimeType });
    }
    if (caption.trim()) fd.append("caption", caption.trim());
    if (hashtags.trim()) fd.append("hashtags", hashtags.trim());
    if (language.trim()) fd.append("language", language.trim());
    fd.append("category", category || "reels");
    return fd;
  };

  const post = async () => {
    if (!video || busy) return;
    setBusy(true);
    setToast(null);
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const fd = await buildFormData();
      const uploadResponse = await api(EP.reelUpload, {
        method: "POST",
        form: fd,
        signal: ctrl.signal,
      });
      const uploadedReel = uploadResponse?.reel || null;
      if (!(await attachMusic("reel", uploadedReel?.id, track))) {
        Alert.alert("Reel shared", "The music could not be added.");
      }

      // Show the saved Reel on Profile immediately; media jobs continue in background.
      navigation.navigate("Tabs", {
        screen: "Profile",
        params: {
          reelUploadedAt: Date.now(),
          uploadedReel,
        },
      });
    } catch (e) {
      if (e?.name === "AbortError") return;
      // ERROR TOAST
      setToast({ type: "error", msg: e?.message || "Upload failed. Try again." });
      setTimeout(() => setToast(null), 3000);
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  };

  const cancelUpload = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
  };
  const canPost = !!video && !busy;
  const chips = parseTags(hashtags);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#08090B" }}>
      <View style={{ minHeight: 70, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.08)" }}>
        <Pressable
          onPress={() => navigation.goBack()}
          disabled={busy}
          style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: "#191B20", borderWidth: 1, borderColor: "rgba(255,255,255,0.10)", alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name="chevron-back" size={22} color="#fff" />
        </Pressable>
        <View style={{ flex: 1, marginLeft: 14 }}><Text style={{ color: "#FFFFFF", fontSize: 18, fontWeight: "800" }}>Create reel</Text><Text style={{ color: "#8F969F", fontSize: 11, marginTop: 2 }}>Prepare your video for UtaNexa</Text></View>
        <Pressable
          onPress={post}
          disabled={!canPost}
          style={{ height: 40, minWidth: 82, paddingHorizontal: 18, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: canPost ? "#FFFFFF" : "#25272C", opacity: canPost ? 1 : 0.65 }}
        >
          {busy ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={{ color: canPost ? "#08090B" : "#858B94", fontSize: 13, fontWeight: "800" }}>Share</Text>
          )}
        </Pressable>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 18, paddingBottom: 36 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ marginBottom: 6 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "800" }}>Your video</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.06)" }}><Ionicons name="videocam-outline" size={13} color="#AAB1BA" /><Text style={{ color: "#AAB1BA", fontSize: 10, fontWeight: "700" }}>REEL</Text></View>
            </View>
            <VideoPicker video={video} setVideo={setVideo} busy={busy} />
            <View style={{ flexDirection: "row", alignItems: "center", marginTop: 12, paddingHorizontal: 2 }}><Ionicons name="information-circle-outline" size={15} color="#7E8792" /><Text style={{ color: "#7E8792", fontSize: 11, marginLeft: 6 }}>MP4, MOV, WebM or MKV · Up to 5 minutes</Text></View>
          </View>

          <Field label="Caption" hint={`${caption.length}/5000`}>
            <TextInput
              value={caption}
              onChangeText={setCaption}
              multiline
              maxLength={5000}
              editable={!busy}
              placeholder="Say something about your reel…"
              placeholderTextColor="#6f8295"
              className={`${inputBase} min-h-[110px] pt-3.5 pb-3.5`}
              style={{ textAlignVertical: "top", backgroundColor: "#14161A", borderColor: "rgba(255,255,255,0.13)", borderRadius: 16 }}
            />
          </Field>

          <MusicField clip value={track} onChange={setTrack} disabled={busy} />

          <Field label="Hashtags" hint="Add up to 12 tags">
            <TagField
              icon="pricetag-outline"
              placeholder="#travel #food"
              value={hashtags}
              onChange={setHashtags}
            />
            <TagChips chips={chips} />
          </Field>

          <Field label="Language" hint="Help people discover your reel">
            <LanguagePicker value={language} onChange={setLanguage} busy={busy} />
          </Field>

          <Field label="Category" hint="Choose the best match">
            <CategoryPicker value={category} onChange={setCategory} busy={busy} />
          </Field>

          <Pressable
            onPress={post}
            disabled={!canPost}
            style={{ marginTop: 30, height: 54, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: canPost ? "#FFFFFF" : "#24262B", opacity: canPost ? 1 : 0.65 }}
          >
            {busy ? (
              <>
                <ActivityIndicator color="#fff" />
                <Text style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 15, marginLeft: 12 }}>Uploading…</Text>
              </>
            ) : (
              <>
                <Ionicons
                  name="cloud-upload-outline"
                  size={20}
                  color={canPost ? "#08090B" : "#858B94"}
                />
                <Text
                  style={{ color: canPost ? "#08090B" : "#858B94", fontWeight: "800", fontSize: 15, marginLeft: 9 }}
                >
                  {video ? "Share reel" : "Select a video to share"}
                </Text>
              </>
            )}
          </Pressable>

          {busy && (
            <>
              <View className="flex-row items-center justify-center mt-4 px-4">
                <Ionicons name="information-circle-outline" size={15} color="#8d96a5" />
                <Text className="text-[#8d96a5] text-xs ml-1.5 flex-shrink">
                  Large videos can take a while. Keep the app open.
                </Text>
              </View>
              <Pressable
                onPress={cancelUpload}
                className="mt-3 self-center h-10 px-5 rounded-full bg-red-500/15 border border-red-500/30 flex-row items-center active:opacity-70"
              >
                <Ionicons name="close-circle-outline" size={16} color="#ff6b6b" />
                <Text className="text-[#ff6b6b] font-bold text-[13px] ml-2">Cancel upload</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── SUCCESS / ERROR TOAST ── */}
      {toast && (
        <View className="absolute top-1/2 left-0 right-0 items-center justify-center z-50 pointer-events-none">
          <View className="bg-black/90 px-6 py-4 rounded-2xl items-center border border-white/20 shadow-xl">
            <Ionicons
              name={toast.type === "success" ? "checkmark-circle" : "alert-circle"}
              size={44}
              color={toast.type === "success" ? "#43d9a3" : "#ff6b6b"}
            />
            <Text className="text-white font-bold mt-2 text-[14px]">{toast.msg}</Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}
