import { memo, useRef, useState } from "react";
import { View, Text, Animated, PanResponder } from "react-native";
import { fmtTime } from "./helpers";

// ========================================
// SEEKABLE PROGRESS BAR
// ========================================
export const ProgressBar = memo(function ProgressBar({
  isActive,
  itemId,
  progressAnim,
  progress,
  videoRefs,
  scrubbingRef,
  bottom = 0,
}) {
  const [dragging, setDragging] = useState(false);
  const [label, setLabel] = useState("");

  const widthRef = useRef(1);
  const startXRef = useRef(0);
  const fracRef = useRef(0);

  const latest = useRef({});
  latest.current = {
    isActive,
    itemId,
    progress,
    videoRefs,
    progressAnim,
  };

  const frac = (x) => Math.max(0, Math.min(1, x / (widthRef.current || 1)));

  const updateAt = (x) => {
    const { itemId: id, progress: pr, progressAnim: anim } = latest.current;

    const f = frac(x);

    fracRef.current = f;
    anim.setValue(f);

    const dur = pr.current?.[id]?.dur || 0;

    setLabel(dur ? `${fmtTime(f * dur)} / ${fmtTime(dur)}` : "");
  };

  const finish = () => {
    const { itemId: id, progress: pr, videoRefs: refs } = latest.current;

    const dur = pr.current?.[id]?.dur || 0;
    const ref = refs.current?.[id];

    if (ref && dur) {
      const pos = fracRef.current * dur;

      ref.setPositionAsync(pos).catch(() => {});

      if (pr.current) {
        pr.current[id] = { pos, dur };
      }
    }

    scrubbingRef.current = false;
    setDragging(false);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !!latest.current.isActive,

      onMoveShouldSetPanResponder: () => !!latest.current.isActive,

      onPanResponderTerminationRequest: () => false,

      onPanResponderGrant: (e) => {
        scrubbingRef.current = true;
        setDragging(true);

        startXRef.current = e.nativeEvent.locationX;

        updateAt(startXRef.current);
      },

      onPanResponderMove: (_, g) => {
        updateAt(startXRef.current + g.dx);
      },

      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
    }),
  ).current;

  const fillWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
    extrapolate: "clamp",
  });

  const trackHeight = dragging ? 6 : 4;

  return (
    <View
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: Math.max(0, bottom),
        zIndex: 9999,
        elevation: 20,
      }}
      pointerEvents={isActive ? "auto" : "none"}
      onLayout={(e) => {
        widthRef.current = e.nativeEvent.layout.width;
      }}
      {...(isActive ? pan.panHandlers : {})}
    >
      {/* TIME LABEL */}
      {dragging && label ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            bottom: 28,
            alignSelf: "center",
            paddingHorizontal: 12,
            paddingVertical: 4,
            borderRadius: 999,
            backgroundColor: "rgba(0,0,0,0.85)",
          }}
        >
          <Text
            style={{
              color: "#fff",
              fontSize: 12,
              fontWeight: "600",
            }}
          >
            {label}
          </Text>
        </View>
      ) : null}

      {/* PROGRESS TRACK */}
      <View
        pointerEvents="none"
        style={{
          width: "100%",
          height: 8,
          justifyContent: "center",
          position: "relative",
        }}
      >
        <View
          style={{
            width: "100%",
            height: trackHeight,
            backgroundColor: "rgba(255,255,255,0.5)",
            borderRadius: trackHeight / 2,
            overflow: "hidden",
          }}
        >
          {isActive ? (
            <Animated.View
              style={{
                width: fillWidth,
                height: "100%",
                backgroundColor: "#fff",
              }}
            />
          ) : null}
        </View>

        {/* THUMB */}
        {isActive && dragging ? (
          <Animated.View
            style={{
              position: "absolute",
              left: fillWidth,
              marginLeft: -8,
              width: 16,
              height: 16,
              borderRadius: 8,
              backgroundColor: "#fff",
              shadowColor: "#000",
              shadowOffset: {
                width: 0,
                height: 1,
              },
              shadowOpacity: 0.4,
              shadowRadius: 3,
              elevation: 4,
            }}
          />
        ) : null}
      </View>
    </View>
  );
});
