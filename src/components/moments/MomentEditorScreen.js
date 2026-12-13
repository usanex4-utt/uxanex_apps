import React, { useRef, useState } from "react";
import {
  View, Text, TextInput, Pressable, ScrollView, Alert, Image,
  ActivityIndicator, Platform, KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { Audio } from "expo-av";
import { MomentsAPI } from "../../api/moments";
import AudienceSheet from "./AudienceSheet";
import { THEME_COLORS } from "./momentUtils";

const TYPES = [
  ["text",         "Text",       "text-outline"],
  ["image",        "Photo",      "image-outline"],
  ["video",        "Video",      "videocam-outline"],
  ["gif",          "GIF",        "film-outline"],
  ["countdown",    "Countdown",  "timer-outline"],
  ["emoji_slider", "Emoji slider","happy-outline"],
];

export default function MomentEditorScreen({ navigation, route }) {
  const initialType = route?.params?.initialType;
  const [type, setType] = useState(
    ["text", "image", "video", "gif", "countdown", "emoji_slider"].includes(initialType)
      ? initialType
      : "text"
  );
  const [caption, setCaption] = useState("");
  const [themeIdx, setThemeIdx] = useState(-1);
  const [asset, setAsset] = useState(null);
  const [gifUrl, setGifUrl] = useState("");
  const [countdownTitle, setCountdownTitle] = useState("");
  const [countdownDate, setCountdownDate] = useState("");
  const [sliderEmoji, setSliderEmoji] = useState("❤️");
  const [sliderValue, setSliderValue] = useState(50);
  const [audience, setAudience] = useState("connections");
  const [selected, setSelected] = useState([]);
  const [audienceOpen, setAudienceOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [audioAsset, setAudioAsset] = useState(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const audioRef = useRef(null);
  const textInputRef = useRef(null);
  
  // ── Toast State ──
  const [toast, setToast] = useState(null); 
  const abortRef = useRef(null);

  const pickMedia = async (mediaType) => {
    try {
      const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!p.granted) return Alert.alert("Permission needed", "Allow library access.");
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: mediaType === "video"
          ? ImagePicker.MediaTypeOptions.Videos
          : ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
      });
      if (r.canceled) return;
      setAsset(r.assets[0]);
    } catch (e) { Alert.alert("Picker failed", e.message); }
  };

  const pickAudio = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: "audio/*", copyToCacheDirectory: true, multiple: false });
      if (result.canceled || !result.assets?.[0]) return;
      if (audioRef.current) { await audioRef.current.unloadAsync().catch(() => {}); audioRef.current = null; }
      setAudioPlaying(false);
      setAudioAsset(result.assets[0]);
    } catch (e) { Alert.alert("Audio selection failed", e.message || "Please try again."); }
  };

  const toggleAudioPreview = async () => {
    try {
      if (!audioAsset?.uri) return;
      if (audioRef.current && audioPlaying) { await audioRef.current.pauseAsync(); setAudioPlaying(false); return; }
      if (audioRef.current) { await audioRef.current.playAsync(); setAudioPlaying(true); return; }
      const created = await Audio.Sound.createAsync({ uri: audioAsset.uri }, { shouldPlay: true }, (status) => {
        if (status.didJustFinish) setAudioPlaying(false);
      });
      audioRef.current = created.sound;
      setAudioPlaying(true);
    } catch (e) { Alert.alert("Audio preview failed", e.message || "This audio file cannot be played."); }
  };

  React.useEffect(() => () => {
    if (audioRef.current) audioRef.current.unloadAsync().catch(() => {});
  }, []);

  const buildForm = async () => {
    const uri = asset.uri;
    const isVideo = type === "video";
    
    let filename = asset.fileName;
    if (!filename) {
      let ext = isVideo ? "mp4" : "jpg";
      if (asset.mimeType) {
        ext = asset.mimeType.split("/")[1] || ext;
      }
      filename = `moment_${Date.now()}.${ext}`;
    }
    if (!/\.\w+$/.test(filename)) filename += isVideo ? ".mp4" : ".jpg";

    const mime = asset.mimeType || (isVideo ? "video/mp4" : "image/jpeg");
    const fd = new FormData();
    
    if (Platform.OS === "web") {
      let blob;
      if (asset.file) blob = asset.file;
      else { const resp = await fetch(uri); blob = await resp.blob(); }
      const fileObj = new File([blob], filename, { type: mime });
      fd.append("file", fileObj, filename);
    } else {
      fd.append("file", { uri, name: filename, type: mime });
    }
    
    if (caption.trim()) fd.append("caption", caption.trim());
    fd.append("audience", audience);
    fd.append("moment_scope", "normal");
    selected.forEach((id) => fd.append("selected_user_ids", id));
    return fd;
  };

  const publish = async () => {
    setBusy(true);
    setToast(null);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      if (type === "image" || type === "video") {
        if (!asset) throw new Error("Pick a photo or video first.");
        const fd = await buildForm();
        await MomentsAPI.upload(fd);
      } else {
        const metadata = {};
        if (type === "text") {
          metadata.color = THEME_COLORS[themeIdx][1];
          metadata.background = THEME_COLORS[themeIdx][0];
        }
        if (type === "gif") {
          if (!gifUrl.trim()) throw new Error("GIF URL is required.");
        }
        if (type === "countdown") {
          if (!countdownDate.trim()) throw new Error("Enter target date.");
          metadata.title = countdownTitle.trim();
          metadata.target_date = countdownDate.trim();
        }
        if (type === "emoji_slider") {
          metadata.emoji = sliderEmoji;
          metadata.slider_value = sliderValue;
        }
        await MomentsAPI.create({
          moment_type: type,
          caption: caption.trim(),
          audience,
          moment_scope: "normal",
          selected_user_ids: audience === "selected_people" ? selected : [],
          metadata,
          gif_url: type === "gif" ? gifUrl.trim() : null,
        });
      }
      
      // SUCCESS TOAST
      setToast({ type: "success", msg: "Moment shared successfully!" });
      setTimeout(() => {
        setToast(null);
        navigation.goBack();
      }, 1500);

    } catch (e) {
      if (e.name !== "AbortError") {
        // ERROR TOAST
        setToast({ type: "error", msg: e.message || "Publish failed" });
        setTimeout(() => setToast(null), 3000);
      }
    } finally {
      abortRef.current = null; setBusy(false);
    }
  };

  const canPublish =
    (type === "text" && caption.trim().length > 0) ||
    (type === "image" && !!asset) ||
    (type === "video" && !!asset) ||
    (type === "gif" && gifUrl.trim().length > 0) ||
    (type === "countdown" && countdownTitle.trim() && countdownDate.trim()) ||
    (type === "emoji_slider" && !!sliderEmoji);

  return (
    <SafeAreaView className="flex-1 bg-black">
      <View className="flex-1 overflow-hidden" style={{ backgroundColor: type === "text" ? (themeIdx >= 0 ? THEME_COLORS[themeIdx][0] : "#000000") : "#080c16" }}>
        <View className="h-[76px] flex-row items-center justify-between px-4">
          <Pressable onPress={() => navigation.goBack()} disabled={busy} className="w-12 h-12 rounded-full bg-[#17213b] items-center justify-center">
            <Ionicons name="arrow-back" size={28} color="#fff" />
          </Pressable>
          {audioAsset ? (
            <View className="flex-row items-center max-w-[58%] px-3 py-2 rounded-2xl bg-[#10182e]">
              <Pressable onPress={toggleAudioPreview}><Ionicons name={audioPlaying ? "pause-circle" : "play-circle"} size={25} color="#fff" /></Pressable>
              <Text numberOfLines={1} className="text-white text-[13px] font-semibold mx-2 flex-1">{audioAsset.name || "Selected audio"}</Text>
              <Pressable onPress={() => { setAudioAsset(null); setAudioPlaying(false); if (audioRef.current) { audioRef.current.unloadAsync().catch(() => {}); audioRef.current = null; } }}><Ionicons name="close-circle" size={23} color="#fff" /></Pressable>
            </View>
          ) : <View />}
          <Pressable onPress={publish} disabled={!canPublish || busy} className="px-4 h-11 rounded-full bg-[#354cff] items-center justify-center">
            {busy ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="arrow-forward" size={24} color="#fff" />}
          </Pressable>
        </View>

        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
          <View className="flex-1 justify-center px-6 pb-20">
            {type === "text" && <TextInput ref={textInputRef} value={caption} onChangeText={setCaption} multiline maxLength={500}
              placeholder="Add a caption..." placeholderTextColor="#ffffff99" textAlignVertical="center"
              style={{ color: themeIdx >= 0 ? THEME_COLORS[themeIdx][1] : "#ffffff", fontSize: 25, fontWeight: "700", textAlign: "center", minHeight: 180, width: "100%" }} />}
            {type === "image" && <Pressable onPress={() => pickMedia("image")} className="flex-1 items-center justify-center">
              {asset ? <Image source={{ uri: asset.uri }} style={{ width: "100%", height: "75%", borderRadius: 20 }} resizeMode="cover" /> : <><Ionicons name="image-outline" size={48} color="#fff" /><Text className="text-white mt-3">Select photo</Text></>}
            </Pressable>}
            {type === "video" && <Pressable onPress={() => pickMedia("video")} className="flex-1 items-center justify-center"><Ionicons name="videocam-outline" size={48} color="#fff" /><Text className="text-white mt-3">{asset?.fileName || "Select video"}</Text></Pressable>}
            {type === "gif" && <TextInput value={gifUrl} onChangeText={setGifUrl} placeholder="GIF URL" placeholderTextColor="#fff8" className="text-white bg-black/20 rounded-xl p-4" />}
            {type === "countdown" && <View className="gap-3"><TextInput value={countdownTitle} onChangeText={setCountdownTitle} placeholder="Countdown title" placeholderTextColor="#fff8" className="text-white bg-black/20 rounded-xl p-4" /><TextInput value={countdownDate} onChangeText={setCountdownDate} placeholder="Target date (YYYY-MM-DD)" placeholderTextColor="#fff8" className="text-white bg-black/20 rounded-xl p-4" /></View>}
            {type === "emoji_slider" && <View className="items-center gap-5"><Text style={{ fontSize: 76 }}>{sliderEmoji}</Text><View className="flex-row gap-3">{["❤️", "😂", "😮", "😢", "🔥"].map((e) => <Pressable key={e} onPress={() => setSliderEmoji(e)}><Text style={{ fontSize: 32 }}>{e}</Text></Pressable>)}</View></View>}
          </View>
        </KeyboardAvoidingView>

        {type === "text" && <View className="absolute right-3 top-5 items-center gap-3">
          <Pressable onPress={() => textInputRef.current?.focus()} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: "#17213b", alignItems: "center", justifyContent: "center", borderWidth: 0, elevation: 0 }}><Text style={{ color: "#ffffff", fontSize: 26 }}>Aa</Text></Pressable>
          <Pressable onPress={() => Alert.alert("Stickers", "Sticker selection will be added next.")} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: "#17213b", alignItems: "center", justifyContent: "center", borderWidth: 0, elevation: 0 }}><Ionicons name="happy-outline" size={27} color="#fff" /></Pressable>
          <Pressable onPress={pickAudio} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: "#17213b", alignItems: "center", justifyContent: "center", borderWidth: 0, elevation: 0 }}><Ionicons name="musical-notes" size={28} color="#fff" /></Pressable>
          <Pressable onPress={() => setThemeIdx((themeIdx + 1) % THEME_COLORS.length)} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: "#17213b", alignItems: "center", justifyContent: "center", borderWidth: 0, elevation: 0 }}><Ionicons name="color-wand-outline" size={27} color="#fff" /></Pressable>
          <Pressable onPress={() => Alert.alert("More options", "More text tools will be added next.")} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: "#17213b", alignItems: "center", justifyContent: "center", borderWidth: 0, elevation: 0 }}><Ionicons name="expand-outline" size={26} color="#fff" /></Pressable>
        </View>}

        {type !== "text" && <ScrollView horizontal showsHorizontalScrollIndicator={false} className="absolute top-3 left-3 right-3" contentContainerStyle={{ gap: 8 }}>
          {TYPES.map(([k, label, icon]) => <Pressable key={k} onPress={() => setType(k)} className={`px-3 h-9 rounded-full flex-row items-center ${type === k ? "bg-[#247cff]" : "bg-[#17213b]"}`}><Ionicons name={icon} size={15} color="#fff" /><Text className="text-white ml-1 text-xs">{label}</Text></Pressable>)}
        </ScrollView>}

        <View className="absolute bottom-3 left-3 right-3 flex-row items-center gap-2">
          <Pressable className="flex-1 h-[54px] rounded-full bg-[#20272b] flex-row items-center justify-center"><Ionicons name="person-circle-outline" size={27} color="#fff" /><Text className="text-white text-[15px] font-bold ml-2">Your Moment</Text></Pressable>
          <Pressable onPress={() => setAudienceOpen(true)} className="flex-1 h-[54px] rounded-full bg-[#20272b] flex-row items-center justify-center"><Ionicons name="people" size={23} color="#35d985" /><Text className="text-white text-[15px] font-bold ml-2">Connections</Text></Pressable>
          <Pressable onPress={publish} disabled={!canPublish || busy} className="w-[54px] h-[54px] rounded-full bg-[#4055ff] items-center justify-center">{busy ? <ActivityIndicator color="#fff" /> : <Ionicons name="arrow-forward" size={27} color="#fff" />}</Pressable>
        </View>
      </View>

      <AudienceSheet visible={audienceOpen} initialAudience={audience} initialSelected={selected}
        onClose={() => setAudienceOpen(false)}
        onSave={({ audience: a, selected_user_ids }) => { setAudience(a); setSelected(selected_user_ids); }} />

      {toast && <View className="absolute top-1/2 left-0 right-0 items-center justify-center z-50 pointer-events-none">
        <View className="bg-black/90 px-6 py-4 rounded-2xl items-center border border-white/20 shadow-xl">
          <Ionicons name={toast.type === "success" ? "checkmark-circle" : "alert-circle"} size={44} color={toast.type === "success" ? "#43d9a3" : "#ff6b6b"} />
          <Text className="text-white font-bold mt-2 text-[14px]">{toast.msg}</Text>
        </View>
      </View>}
    </SafeAreaView>
  );
}
