import {
  View,
  Text,
  TextInput,
  Pressable,
  Image,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

export function renderPostComposer({
  maxContent,
  topBarH,
  setPostEditorOpen,
  setPostGalleryOpen,
  fs,
  isLandscape,
  chosenAssets,
  postCaption,
  setPostCaption,
}) {
  return (
    <View className="flex-1 items-center bg-black">
      <SafeAreaView
        className="flex-1 bg-black"
        style={{ width: "100%", maxWidth: maxContent }}
        edges={["top", "bottom", "left", "right"]}
      >
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View className="flex-row items-center justify-between px-3" style={{ height: topBarH }}>
            <Pressable
              onPress={() => {
                setPostEditorOpen(false);
                setPostGalleryOpen(true);
              }}
              className="h-11 w-11 items-start justify-center"
            >
              <Ionicons name="arrow-back" size={23} color="#fff" />
            </Pressable>
            <Text className="font-bold text-white" style={{ fontSize: fs(17) }}>
              New post
            </Text>
            <View className="w-[54px]" />
          </View>

          <ScrollView
            className="flex-1"
            contentContainerStyle={{ flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={{ flex: 1, flexDirection: isLandscape ? "row" : "column" }}>
              {/* Preview + thumbnails */}
              <View style={{ flex: 1, minHeight: isLandscape ? 200 : 220 }}>
                <View className="mx-3 flex-1 items-center justify-center overflow-hidden rounded-3xl border border-white/10 bg-black">
                  {chosenAssets.length > 0 && (
                    <Image
                      source={{ uri: chosenAssets[0].uri }}
                      className="h-full w-full"
                      resizeMode="contain"
                    />
                  )}
                  {chosenAssets.length > 1 && (
                    <View className="absolute bottom-3.5 right-3.5 rounded-2xl bg-black/65 px-2.5 py-1.5">
                      <Text className="text-xs font-bold text-white">
                        1 / {chosenAssets.length}
                      </Text>
                    </View>
                  )}
                </View>

                {chosenAssets.length > 1 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={{ maxHeight: 82, flexGrow: 0 }}
                    contentContainerStyle={{ gap: 8, padding: 10 }}
                  >
                    {chosenAssets.map((asset, index) => (
                      <Image
                        key={asset.id || asset.uri || index}
                        source={{ uri: asset.uri }}
                        className="h-[62px] w-[62px] rounded-lg"
                      />
                    ))}
                  </ScrollView>
                )}
              </View>

              {/* Caption */}
              <View style={{ width: isLandscape ? "45%" : "100%" }}>
                <View className="mx-3 mt-3 min-h-[120px] rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5">
                  <TextInput
                    value={postCaption}
                    onChangeText={setPostCaption}
                    placeholder="Write a caption..."
                    placeholderTextColor="#858585"
                    multiline
                    maxLength={50}
                    className="min-h-[82px] text-white"
                    style={{ textAlignVertical: "top", fontSize: fs(15) }}
                  />
                  <Text className="text-right text-[11px] text-neutral-500">
                    {postCaption.length}/50
                  </Text>
                </View>

                <View className="flex-row items-start gap-2 px-4 py-3.5">
                  <Ionicons name="information-circle-outline" size={16} color="#9aa0a6" />
                  <Text
                    className="flex-1 text-[#9aa0a6]"
                    style={{ fontSize: fs(12), lineHeight: fs(18) }}
                  >
                    Photo selection and caption are ready. Post publishing is not connected yet.
                  </Text>
                </View>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}
