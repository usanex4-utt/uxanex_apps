import { useEffect, useRef } from "react";
import { View, Text, Image, Animated } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { USE_NATIVE_DRIVER, SPLASH_DURATION } from "./helpers";

// =====================================================
// LOADING SCREEN
// =====================================================
export function LoadingScreen({ onLoadingComplete }) {
  const insets = useSafeAreaInsets();
  const shine = useRef(new Animated.Value(-1)).current;
  const pulse = useRef(new Animated.Value(1)).current;

  const onCompleteRef = useRef(onLoadingComplete);
  useEffect(() => {
    onCompleteRef.current = onLoadingComplete;
  }, [onLoadingComplete]);

  useEffect(() => {
    const shineLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(shine, {
          toValue: 1,
          duration: 1050,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(shine, {
          toValue: -1,
          duration: 0,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.delay(350),
      ]),
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.07,
          duration: 850,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 850,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
    );

    shineLoop.start();
    pulseLoop.start();

    const loadingTimer = setTimeout(() => {
      onCompleteRef.current?.();
    }, SPLASH_DURATION);

    return () => {
      shineLoop.stop();
      pulseLoop.stop();
      clearTimeout(loadingTimer);
    };
  }, [shine, pulse]);

  const shineTranslate = shine.interpolate({
    inputRange: [-1, 1],
    outputRange: [-150, 150],
  });

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#05070b",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <View
        style={{
          position: "absolute",
          width: 270,
          height: 270,
          borderRadius: 135,
          backgroundColor: "rgba(36,124,255,0.07)",
        }}
      />

      <Animated.View
        style={{
          width: 124,
          height: 124,
          borderRadius: 32,
          padding: 3,
          borderWidth: 1,
          borderColor: "rgba(80,155,255,0.8)",
          backgroundColor: "#101B2C",
          shadowColor: "#247cff",
          shadowOpacity: 0.75,
          shadowRadius: 28,
          elevation: 16,
          transform: [{ scale: pulse }],
        }}
      >
        <View
          style={{
            flex: 1,
            borderRadius: 28,
            overflow: "hidden",
            backgroundColor: "#0d1117",
          }}
        >
          <Image
            source={require("../../../assets/logo.jpeg")}
            resizeMode="contain"
            style={{ width: "100%", height: "100%" }}
          />
          <Animated.View
            style={{
              position: "absolute",
              top: -12,
              bottom: -12,
              width: 38,
              backgroundColor: "rgba(255,255,255,0.32)",
              transform: [{ translateX: shineTranslate }, { skewX: "-25deg" }],
            }}
          />
        </View>
      </Animated.View>

      <Text
        style={{
          color: "#FFFFFF",
          fontSize: 27,
          fontWeight: "900",
          letterSpacing: 4,
          marginTop: 27,
        }}
      >
        UtaNexa
      </Text>

      <Text
        style={{
          color: "#8EA0B8",
          fontSize: 12,
          fontWeight: "600",
          letterSpacing: 2.2,
          marginTop: 9,
        }}
      >
        A HUMAN BASE AI
      </Text>

      <View
        style={{
          position: "absolute",
          bottom: Math.max(insets.bottom, 12) + 28,
          alignItems: "center",
        }}
      >
        <Image
          source={require("../../../assets/loading.gif")}
          style={{ width: 86, height: 86 }}
          resizeMode="contain"
        />
        <Text
          style={{
            color: "#AAB6C8",
            fontSize: 12,
            fontWeight: "600",
            letterSpacing: 1.4,
            marginTop: 4,
          }}
        >
          GETTING THINGS READY
        </Text>
      </View>
    </View>
  );
}
