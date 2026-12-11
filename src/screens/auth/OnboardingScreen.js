import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  StatusBar,
  Animated,
  Easing,
  useWindowDimensions,
  Platform,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import tw from "twrnc";
import LogoImage from "../../../assets/logo.jpeg";

const SLIDES = [
  {
    key: "nexa",
    title: "Meet Nexa AI",
    subtitle: "Smart • Helpful • Always With You",
    description:
      "Your smart friend who chats, helps, guides and makes every moment more fun and easy.",
    buttonText: "Next",
    accent: "#167BFF",
    gradient: ["#167BFF", "#3159F5"],
    icon: "sparkles",
    chips: [
      { icon: "chatbubble-ellipses", label: "Chat", top: "10%", left: "-2%", phase: 0 },
      { icon: "bulb", label: "Ideas", top: "42%", right: "-4%", phase: 1 },
      { icon: "flash", label: "Instant", bottom: "8%", left: "6%", phase: 1 },
    ],
  },
  {
    key: "safety",
    title: "Your Safety, Our Priority",
    subtitle: "Private • Secure • Trusted",
    description:
      "Your chats, photos and moments stay protected with end-to-end encryption, always.",
    buttonText: "Next",
    accent: "#22C1A0",
    gradient: ["#22C1A0", "#167BFF"],
    icon: "shield-checkmark",
    chips: [
      { icon: "lock-closed", label: "Encrypted", top: "14%", right: "-2%", phase: 1 },
      { icon: "eye-off", label: "Private", top: "48%", left: "-4%", phase: 0 },
      { icon: "key", label: "Secure", bottom: "8%", right: "4%", phase: 0 },
    ],
  },
  {
    key: "welcome",
    title: "Welcome to UtaNexa",
    subtitle: "Connect • Couple • Chat • Reels • Nexa AI",
    description:
      "Where friendships grow, love feels special, and every moment becomes a beautiful memory.",
    buttonText: "Get Started",
    accent: "#9338E8",
    gradient: ["#3159F5", "#9338E8"],
    icon: "heart",
    chips: [
      { icon: "videocam", label: "Reels", top: "10%", left: "2%", phase: 0 },
      { icon: "people", label: "Friends", top: "44%", right: "-4%", phase: 1 },
      { icon: "chatbubbles", label: "Couple", bottom: "8%", left: "-2%", phase: 1 },
    ],
  },
];

const AUTO_SLIDE_MS = 5000;
const MAX_CONTENT_WIDTH = 520;

/* LOGO */
function Logo({ compact }) {
  const size = compact ? 36 : 44;

  return (
    <View style={tw`flex-row items-center`}>
      <Image
        source={LogoImage}
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.3,
        }}
        resizeMode="contain"
      />

      <Text
        style={[
          tw`text-white font-extrabold ml-2.5`,
          {
            fontSize: compact ? 18 : 21,
            letterSpacing: 0.3,
          },
        ]}
      >
        Uta<Text style={{ color: "#3C8DFF" }}>Nexa</Text>
      </Text>
    </View>
  );
}

/* BACKGROUND GLOW */
function Glow({ size, color, style }) {
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", width: size, height: size }, style]}
    >
      {[1, 0.82, 0.64, 0.46, 0.3].map((r, k) => (
        <Animated.View
          key={k}
          style={{
            position: "absolute",
            width: size * r,
            height: size * r,
            borderRadius: size,
            top: (size - size * r) / 2,
            left: (size - size * r) / 2,
            backgroundColor: color,
            opacity: 0.05,
          }}
        />
      ))}
    </Animated.View>
  );
}

/* SLIDE */
function Slide({ item, i, width, height, scrollX, float }) {
  const compact = height < 480 || width < 340;
  const tablet = width >= 768;

  const heroSize = Math.max(
    150,
    Math.min(width * 0.72, height * (compact ? 0.46 : 0.5), 300)
  );

  const titleSize = tablet ? 38 : width < 360 || compact ? 26 : 30;
  const titleLine = Math.round(titleSize * 1.23);

  const inputRange = [(i - 1) * width, i * width, (i + 1) * width];

  const heroStyle = {
    opacity: scrollX.interpolate({
      inputRange,
      outputRange: [0, 1, 0],
      extrapolate: "clamp",
    }),
    transform: [
      {
        translateX: scrollX.interpolate({
          inputRange,
          outputRange: [width * 0.35, 0, -width * 0.35],
        }),
      },
      {
        scale: scrollX.interpolate({
          inputRange,
          outputRange: [0.75, 1, 0.75],
          extrapolate: "clamp",
        }),
      },
    ],
  };

  const textStyle = {
    opacity: scrollX.interpolate({
      inputRange,
      outputRange: [0, 1, 0],
      extrapolate: "clamp",
    }),
    transform: [
      {
        translateX: scrollX.interpolate({
          inputRange,
          outputRange: [width * 0.18, 0, -width * 0.18],
        }),
      },
    ],
  };

  return (
    <View
      style={[
        tw`items-center justify-center px-6`,
        { width, height, paddingTop: compact ? 4 : 8 },
      ]}
    >
      <View
        style={{
          width: "100%",
          maxWidth: MAX_CONTENT_WIDTH,
          alignItems: "center",
        }}
      >
        {/* HERO */}
        <Animated.View
          style={[
            { width: heroSize, height: heroSize },
            tw`items-center justify-center`,
            heroStyle,
          ]}
        >
          {/* Concentric rings */}
          {[1, 0.74, 0.5].map((r, k) => (
            <View
              key={k}
              style={{
                position: "absolute",
                width: heroSize * r,
                height: heroSize * r,
                borderRadius: heroSize,
                borderWidth: 1,
                borderColor: item.accent + ["26", "3A", "55"][k],
                backgroundColor:
                  k === 0 ? item.accent + "0D" : "transparent",
              }}
            />
          ))}

          {/* CENTER ICON - NO BOX / NO SHADOW */}
          <View
            style={{
              width: heroSize * 0.3,
              height: heroSize * 0.3,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "transparent",
              shadowOpacity: 0,
              shadowRadius: 0,
              shadowOffset: { width: 0, height: 0 },
              elevation: 0,
            }}
          >
            <Ionicons
              name={item.icon}
              size={heroSize * 0.25}
              color={item.accent}
            />
          </View>

          {/* FLOATING ICONS - NO BACKGROUND BOX */}
          {item.chips.map((c, k) => {
            const translateY = float.interpolate({
              inputRange: [0, 1],
              outputRange: c.phase ? [-6, 6] : [6, -6],
            });

            const { phase, icon, label, ...pos } = c;

            return (
              <Animated.View
                key={k}
                style={[
                  {
                    position: "absolute",
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: "transparent",
                    borderWidth: 0,
                    borderColor: "transparent",
                    padding: 0,
                    shadowOpacity: 0,
                    shadowRadius: 0,
                    elevation: 0,
                    transform: [{ translateY }],
                  },
                  pos,
                ]}
              >
                {/* ICON WITHOUT CIRCLE */}
                <View
                  style={{
                    width: 28,
                    height: 28,
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 7,
                    backgroundColor: "transparent",
                    borderWidth: 0,
                    shadowOpacity: 0,
                    elevation: 0,
                  }}
                >
                  <Ionicons name={icon} size={20} color={item.accent} />
                </View>

                <Text
                  style={{
                    color: "#FFFFFF",
                    fontSize: 12,
                    fontWeight: "600",
                    backgroundColor: "transparent",
                  }}
                >
                  {label}
                </Text>
              </Animated.View>
            );
          })}
        </Animated.View>

        {/* TEXT */}
        <Animated.View
          style={[
            tw`items-center w-full`,
            { marginTop: compact ? 16 : 28 },
            textStyle,
          ]}
        >
          <Text
            style={[
              tw`text-white font-extrabold text-center`,
              { fontSize: titleSize, lineHeight: titleLine },
            ]}
          >
            {item.title}
          </Text>

          <View
            style={[
              tw`mt-3 px-4 py-1.5 rounded-full border`,
              {
                borderColor: item.accent + "40",
                backgroundColor: item.accent + "14",
              },
            ]}
          >
            <Text
              style={[
                tw`text-xs font-semibold text-center`,
                { color: item.accent },
              ]}
            >
              {item.subtitle}
            </Text>
          </View>

          <Text
            style={[
              tw`text-gray-400 text-center px-2`,
              {
                fontSize: compact ? 13.5 : 15,
                lineHeight: compact ? 20 : 24,
                marginTop: compact ? 12 : 20,
              },
            ]}
          >
            {item.description}
          </Text>
        </Animated.View>
      </View>
    </View>
  );
}

/* SCREEN */
export default function OnboardingScreen({ onComplete }) {
  const { width, height } = useWindowDimensions();
  const compactScreen = height < 640 || width < 340;

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [carouselHeight, setCarouselHeight] = useState(0);

  const listRef = useRef(null);
  const indexRef = useRef(0);
  const scrollX = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const float = useRef(new Animated.Value(0)).current;

  /* FLOATING ANIMATION */
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(float, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    loop.start();
    return () => loop.stop();
  }, [float]);

  /* TRACK CURRENT PAGE */
  useEffect(() => {
    const id = scrollX.addListener(({ value }) => {
      const i = Math.min(
        SLIDES.length - 1,
        Math.max(0, Math.round(value / width))
      );

      if (i !== indexRef.current) {
        indexRef.current = i;
        setIndex(i);
      }
    });

    return () => scrollX.removeListener(id);
  }, [scrollX, width]);

  /* HANDLE RESIZE */
  useEffect(() => {
    listRef.current?.scrollToOffset({
      offset: indexRef.current * width,
      animated: false,
    });
  }, [width]);

  const goTo = useCallback(
    (i) => {
      listRef.current?.scrollToOffset({
        offset: i * width,
        animated: true,
      });
    },
    [width]
  );

  /* AUTO SLIDE */
  useEffect(() => {
    if (paused) return undefined;

    progress.setValue(0);

    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: AUTO_SLIDE_MS,
      easing: Easing.linear,
      useNativeDriver: false,
    });

    anim.start(({ finished }) => {
      if (finished) {
        goTo((indexRef.current + 1) % SLIDES.length);
      }
    });

    return () => anim.stop();
  }, [index, paused, goTo, progress]);

  const isLast = index === SLIDES.length - 1;

  /* ✅ FIXED LABEL: 1st = Next, 2nd = Next, 3rd = Get Started */
  const buttonLabel = isLast ? "Get Started" : "Next";

  const handlePrimary = () => {
    if (isLast) onComplete?.();
    else goTo(index + 1);
  };

  const handleSkip = () => onComplete?.();

  /* ANIMATED GLOW */
  const colorRange = {
    inputRange: SLIDES.map((_, i) => i * width),
    outputRange: SLIDES.map((s) => s.accent),
  };

  const glowColor = scrollX.interpolate(colorRange);

  const glowA = Math.min(Math.max(width * 1.1, 300), 520);
  const glowB = Math.min(Math.max(width * 0.95, 260), 460);

  const topPadding =
    Platform.OS === "web"
      ? 20
      : Platform.OS === "ios"
      ? compactScreen
        ? 48
        : 58
      : (StatusBar.currentHeight || 24) + 14;

  return (
    <View style={tw`flex-1 bg-black`}>
      <StatusBar
        barStyle="light-content"
        translucent
        backgroundColor="transparent"
      />

      {/* BACKGROUND */}
      <LinearGradient
        colors={["#050B1A", "#000000", "#000000"]}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
        }}
      />

      <Glow
        size={glowA}
        color={glowColor}
        style={{ top: -glowA * 0.37, right: -glowA * 0.37 }}
      />

      <Glow
        size={glowB}
        color={glowColor}
        style={{ bottom: -glowB * 0.47, left: -glowB * 0.42 }}
      />

      {/* TOP BAR */}
      <View
        style={[
          tw`flex-row items-center px-6 pb-2`,
          { paddingTop: topPadding },
        ]}
      >
        <View style={tw`flex-1`} />

        <Logo compact={compactScreen} />

        <View style={tw`flex-1 items-end`}>
          <Pressable
            onPress={handleSkip}
            disabled={isLast}
            hitSlop={12}
            style={({ pressed }) => [
              tw`px-4 py-2 rounded-full border border-white/10 bg-white/5`,
              { opacity: isLast ? 0 : pressed ? 0.6 : 1 },
            ]}
          >
            <Text style={tw`text-gray-300 text-[13px] font-semibold`}>
              Skip
            </Text>
          </Pressable>
        </View>
      </View>

      {/* CAROUSEL */}
      <View
        style={tw`flex-1`}
        onLayout={(e) => setCarouselHeight(e.nativeEvent.layout.height)}
      >
        {carouselHeight > 0 && (
          <Animated.FlatList
            ref={listRef}
            data={SLIDES}
            keyExtractor={(s) => s.key}
            horizontal
            pagingEnabled
            bounces={false}
            decelerationRate="fast"
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
            getItemLayout={(_, i) => ({
              length: width,
              offset: width * i,
              index: i,
            })}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { x: scrollX } } }],
              { useNativeDriver: false }
            )}
            onScrollBeginDrag={() => setPaused(true)}
            onScrollEndDrag={() => setPaused(false)}
            onMomentumScrollEnd={() => setPaused(false)}
            renderItem={({ item, index: i }) => (
              <Slide
                item={item}
                i={i}
                width={width}
                height={carouselHeight}
                scrollX={scrollX}
                float={float}
              />
            )}
          />
        )}
      </View>

      {/* BOTTOM CONTROLS */}
      <View
        style={[
          tw`px-6 items-center`,
          { paddingBottom: compactScreen ? 20 : 36 },
        ]}
      >
        <View style={{ width: "100%", maxWidth: MAX_CONTENT_WIDTH }}>
          {/* PROGRESS DOTS */}
          <View
            style={[
              tw`flex-row items-center justify-center`,
              { marginBottom: compactScreen ? 16 : 28 },
            ]}
          >
            {SLIDES.map((s, i) => {
              const dotWidth = scrollX.interpolate({
                inputRange: [(i - 1) * width, i * width, (i + 1) * width],
                outputRange: [8, 40, 8],
                extrapolate: "clamp",
              });

              return (
                <Pressable key={s.key} onPress={() => goTo(i)} hitSlop={10}>
                  <Animated.View
                    style={[
                      tw`h-2 rounded-full mx-1.5 overflow-hidden bg-white/20`,
                      { width: dotWidth },
                    ]}
                  >
                    {i === index && (
                      <Animated.View
                        style={[
                          tw`h-full rounded-full`,
                          {
                            backgroundColor: "#FFFFFF",
                            width: progress.interpolate({
                              inputRange: [0, 1],
                              outputRange: ["0%", "100%"],
                            }),
                          },
                        ]}
                      />
                    )}
                  </Animated.View>
                </Pressable>
              );
            })}
          </View>

          {/* GRADIENT BUTTON */}
          <Pressable
            onPress={handlePrimary}
            style={({ pressed }) => [
              tw`w-full rounded-full overflow-hidden`,
              {
                height: compactScreen ? 50 : 56,
                transform: [{ scale: pressed ? 0.98 : 1 }],
                shadowColor: "transparent",
                shadowOpacity: 0,
                shadowRadius: 0,
                shadowOffset: { width: 0, height: 0 },
                elevation: 0,
              },
            ]}
          >
            <LinearGradient
              colors={["#167BFF", "#3159F5", "#9338E8"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={tw`flex-1 flex-row items-center justify-center`}
            >
              <Text style={tw`text-white text-lg font-bold mr-2`}>
                {buttonLabel}
              </Text>

              <Ionicons
                name={isLast ? "checkmark" : "arrow-forward"}
                size={20}
                color="#fff"
              />
            </LinearGradient>
          </Pressable>

          <Text style={tw`text-gray-600 text-[11px] text-center mt-4`}>
            By continuing you agree to our Terms & Privacy Policy
          </Text>
        </View>
      </View>
    </View>
  );
}