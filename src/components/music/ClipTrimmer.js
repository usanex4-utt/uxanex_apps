import { useRef, useState } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import { CLIP_SECONDS, formatTime } from "./clip";

const BAR_SECONDS = 1.5;

// Scroll the song under the fixed box to choose which 45 seconds play.
export default function ClipTrimmer({ duration, start, onChange }) {
  const scroll = useRef(null);
  const placed = useRef(false);
  const [width, setWidth] = useState(0);
  const box = Math.min(220, width * 0.65);
  const pxPerSecond = box / CLIP_SECONDS;
  const side = (width - box) / 2;
  const last = Math.max(0, Math.floor(duration - CLIP_SECONDS));
  const clamp = (value) => Math.min(last, Math.max(0, Math.round(value)));

  const moveTo = (value) => {
    const next = clamp(value);
    scroll.current?.scrollTo({ x: next * pxPerSecond, animated: false });
    onChange(next);
  };

  const chip = (label, value) => (
    <Pressable key={label} onPress={() => moveTo(value)} className="px-3 py-2 rounded-full bg-[#202530]">
      <Text className="text-white text-[12px] font-semibold">{label}</Text>
    </Pressable>
  );

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Text className="text-white text-center text-[15px] font-bold mb-3">
        {formatTime(start)} – {formatTime(start + CLIP_SECONDS)}
        <Text className="text-[#858B98] font-normal"> / {formatTime(duration)}</Text>
      </Text>
      {width > 0 && (
        <View style={{ height: 64 }}>
          <ScrollView
            ref={scroll}
            horizontal
            // Mouse users can drag the scrollbar.
            showsHorizontalScrollIndicator={Platform.OS === "web"}
            scrollEventThrottle={32}
            contentContainerStyle={{ paddingHorizontal: side, alignItems: "center" }}
            onContentSizeChange={() => {
              if (placed.current) return;
              placed.current = true;
              scroll.current?.scrollTo({ x: start * pxPerSecond, animated: false });
            }}
            onScroll={(e) => {
              if (!placed.current) return;
              const next = clamp(e.nativeEvent.contentOffset.x / pxPerSecond);
              if (next !== start) onChange(next);
            }}
          >
            <View style={{ width: duration * pxPerSecond, height: 56, flexDirection: "row", alignItems: "center", overflow: "hidden" }}>
              {Array.from({ length: Math.ceil(duration / BAR_SECONDS) }, (_, i) => (
                <View key={i} style={{ width: BAR_SECONDS * pxPerSecond, alignItems: "center" }}>
                  <View style={{ width: 3, borderRadius: 2, backgroundColor: "#8B93A3", height: 10 + ((i * 37) % 29) }} />
                </View>
              ))}
            </View>
          </ScrollView>
          <View
            pointerEvents="none"
            style={{ position: "absolute", left: side, width: box, top: 0, height: 56, borderWidth: 2, borderRadius: 12, borderColor: "#168cff" }}
          />
        </View>
      )}
      <View className="flex-row justify-center flex-wrap gap-2 mt-3">
        {chip("−5s", start - 5)}
        {chip("Start", 0)}
        {chip("Middle", last / 2)}
        {chip("End", last)}
        {chip("+5s", start + 5)}
      </View>
    </View>
  );
}
