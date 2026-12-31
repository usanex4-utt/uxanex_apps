import { View, Text } from "react-native";
import { Video, ResizeMode } from "expo-av";
import { MOMENT_EFFECT_COLORS } from "./helpers";
import { textShadow } from "../../../theme/textShadow";

export function renderVideoBody({
  current,
  videoRef,
  uri,
  muted,
  hasMusic,
  paused,
  visible,
  setProgress,
  finishedRef,
  next,
}) {
  return (
    <View style={{ width: "100%", height: "100%", position: "relative" }}>
      <Video
        key={current.id}
        ref={videoRef}
        source={{ uri }}
        style={{
          width: "100%",
          height: "100%",
        }}
        resizeMode={ResizeMode.COVER}
        isMuted={muted || hasMusic}
        volume={hasMusic ? 0 : 1}
        shouldPlay={!paused && visible}
        isLooping={false}
        useNativeControls={false}
        progressUpdateIntervalMillis={250}
        onPlaybackStatusUpdate={(s) => {
          if (!s.isLoaded) return;
          // Web ignores `volume`, so keep the video muted while an added song plays.
          if (hasMusic && !s.isMuted) videoRef.current?.setIsMutedAsync(true);

          const d = s.durationMillis || 0;

          if (d > 0) {
            setProgress(Math.min(1, (s.positionMillis || 0) / d));
          }

          if (s.didJustFinish && !finishedRef.current) {
            finishedRef.current = true;
            next();
          }
        }}
      />
      {current.metadata?.effect && current.metadata.effect !== "original" ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: MOMENT_EFFECT_COLORS[current.metadata.effect] || "transparent",
            zIndex: 2,
          }}
        />
      ) : null}
      {current.metadata?.sticker ? (
        <Text
          pointerEvents="none"
          style={{
            position: "absolute",
            left: `${Math.max(0.06, Math.min(0.94, Number(current.metadata?.sticker_position?.x ?? 0.5))) * 100}%`,
            top: `${Math.max(0.06, Math.min(0.94, Number(current.metadata?.sticker_position?.y ?? 0.35))) * 100}%`,
            transform: [{ translateX: -30 }, { translateY: -30 }],
            fontSize: Math.max(24, Math.min(140, Number(current.metadata?.sticker_size ?? 60))),
            includeFontPadding: false,
            ...textShadow("rgba(0,0,0,0.25)", 5),
          }}
        >
          {current.metadata.sticker}
        </Text>
      ) : null}
    </View>
  );
}
