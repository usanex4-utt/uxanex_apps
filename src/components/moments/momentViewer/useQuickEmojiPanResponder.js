import { useEffect, useRef, useState } from "react";
import { Animated, PanResponder, BackHandler } from "react-native";

export function useQuickEmojiPanResponder({
  quickEmojiTrayOpen,
  inlineCommentOpen,
  setQuickEmojiTrayOpen,
  quickEmojiTranslateY,
  keyboardHeight,
  setInlineComment,
  setInlineCommentOpen,
  wasPausedBeforeComment,
  setPaused,
}) {
  const quickEmojiTrayOpenRef = useRef(quickEmojiTrayOpen);
  useEffect(() => {
    quickEmojiTrayOpenRef.current = quickEmojiTrayOpen;
  }, [quickEmojiTrayOpen]);

  useEffect(() => {
    if (!inlineCommentOpen && !quickEmojiTrayOpen) return;

    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      // Back should dismiss the emoji tray immediately, before handling keyboard.
      if (quickEmojiTrayOpenRef.current) {
        setQuickEmojiTrayOpen(false);
        quickEmojiTrayOpenRef.current = false;
        quickEmojiTranslateY.stopAnimation();
        quickEmojiTranslateY.setValue(260);
        return true;
      }

      // If the keyboard is visible, let Android dismiss it first.
      if (keyboardHeight > 0) return false;

      // If the keyboard is already closed, Back closes the comment composer.
      setInlineComment("");
      setInlineCommentOpen(false);
      if (!wasPausedBeforeComment.current) setPaused(false);
      return true;
    });

    return () => subscription.remove();
  }, [inlineCommentOpen, quickEmojiTrayOpen, keyboardHeight]);

  const quickEmojiPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dy) > 12 && Math.abs(gesture.dx) < 55,
      onPanResponderGrant: () => {
        quickEmojiTranslateY.stopAnimation();
        if (!quickEmojiTrayOpenRef.current) {
          setQuickEmojiTrayOpen(true);
          quickEmojiTrayOpenRef.current = true;
          quickEmojiTranslateY.setValue(260);
        }
      },
      onPanResponderMove: (_, gesture) => {
        if (quickEmojiTrayOpenRef.current) {
          quickEmojiTranslateY.setValue(Math.max(-20, Math.min(300, gesture.dy)));
        } else if (gesture.dy < 0) {
          setQuickEmojiTrayOpen(true);
          quickEmojiTrayOpenRef.current = true;
          quickEmojiTranslateY.setValue(Math.max(0, 260 + gesture.dy));
        }
      },
      onPanResponderRelease: (_, gesture) => {
        if (quickEmojiTrayOpenRef.current && gesture.dy > 55) {
          Animated.timing(quickEmojiTranslateY, {
            toValue: 300,
            duration: 180,
            useNativeDriver: true,
          }).start(() => {
            setQuickEmojiTrayOpen(false);
            quickEmojiTrayOpenRef.current = false;
          });
        } else if (quickEmojiTrayOpenRef.current) {
          Animated.spring(quickEmojiTranslateY, {
            toValue: 0,
            useNativeDriver: true,
            damping: 18,
            stiffness: 170,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        if (quickEmojiTrayOpenRef.current) {
          Animated.spring(quickEmojiTranslateY, {
            toValue: 0,
            useNativeDriver: true,
            damping: 18,
            stiffness: 170,
          }).start();
        }
      },
    }),
  ).current;

  const [reactionsOpen, setReactionsOpen] = useState(false);

  return { setReactionsOpen, quickEmojiPanResponder, reactionsOpen };
}
