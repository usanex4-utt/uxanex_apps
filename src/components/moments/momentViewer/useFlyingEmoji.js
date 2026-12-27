import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Dimensions } from "react-native";

export function useFlyingEmoji({ viewerTopInset, sendInlineEmojiComment, index, moments, paused }) {
  const [flyingEmoji, setFlyingEmoji] = useState("");
  const flyingEmojiPosition = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const flyingEmojiScale = useRef(new Animated.Value(1)).current;
  const flyingEmojiOpacity = useRef(new Animated.Value(1)).current;

  const playFlyingEmoji = (emoji) => {
    const { width, height } = Dimensions.get("window");
    const startX = width / 2 - 24;
    const startY = height * 0.41;
    setFlyingEmoji(emoji);
    flyingEmojiPosition.setValue({ x: startX, y: startY });
    flyingEmojiScale.setValue(1);
    flyingEmojiOpacity.setValue(1);
    Animated.parallel([
      Animated.timing(flyingEmojiPosition, {
        toValue: { x: 64, y: viewerTopInset + 38 },
        duration: 720,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.spring(flyingEmojiScale, {
          toValue: 1.8,
          friction: 5,
          useNativeDriver: true,
        }),
        Animated.timing(flyingEmojiScale, {
          toValue: 0.42,
          duration: 470,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(flyingEmojiOpacity, {
        toValue: 0,
        duration: 720,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setFlyingEmoji("");
      flyingEmojiPosition.setValue({ x: 0, y: 0 });
      flyingEmojiScale.setValue(1);
      flyingEmojiOpacity.setValue(1);
      sendInlineEmojiComment(emoji);
    });
  };

  const indexRef = useRef(index);
  const momentsRef = useRef(moments);
  const pausedRef = useRef(paused);

  const progressRef = useRef(0);
  const elapsedRef = useRef(0);
  const lastTickRef = useRef(0);

  const holdTimeout = useRef(null);
  const didHold = useRef(false);
  const wasPausedBeforeHold = useRef(false);

  // Keep refs synchronized.

  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  useEffect(() => {
    momentsRef.current = moments;
  }, [moments]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  return {
    progressRef,
    elapsedRef,
    indexRef,
    momentsRef,
    lastTickRef,
    pausedRef,
    holdTimeout,
    wasPausedBeforeHold,
    didHold,
    flyingEmoji,
    flyingEmojiOpacity,
    flyingEmojiPosition,
    flyingEmojiScale,
    playFlyingEmoji,
  };
}
