import { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  Animated,
  Easing,
  useWindowDimensions,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import tw from "twrnc";
import { SLIDES, AUTO_SLIDE_MS, MAX_CONTENT_WIDTH, Logo, Glow } from "./onboardingScreen/helpers";
import { Slide } from "./onboardingScreen/Slide";

/* SCREEN */
export default function OnboardingScreen({ onComplete }) {
  const insets = useSafeAreaInsets();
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
      ]),
    );

    loop.start();
    return () => loop.stop();
  }, [float]);

  /* TRACK CURRENT PAGE */
  useEffect(() => {
    const id = scrollX.addListener(({ value }) => {
      const i = Math.min(SLIDES.length - 1, Math.max(0, Math.round(value / width)));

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
    [width],
  );

  /* AUTO SLIDE */
  useEffect(() => {
    if (paused) return undefined;

    // Last slide par ruk jao, taaki "Get Started" button badle nahi.
    if (index === SLIDES.length - 1) {
      progress.setValue(1);
      return undefined;
    }

    progress.setValue(0);

    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: AUTO_SLIDE_MS,
      easing: Easing.linear,
      useNativeDriver: false,
    });

    anim.start(({ finished }) => {
      if (finished) {
        goTo(indexRef.current + 1);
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

  const topPadding = Platform.OS === "web" ? 20 : insets.top + 14;

  return (
    <View
      style={{
        flex: 1,
        width: "100%",
        minWidth: "100%",
        minHeight: "100%",
        backgroundColor: "#000000",
        overflow: "hidden",
      }}
    >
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

      <Glow size={glowA} color={glowColor} style={{ top: -glowA * 0.37, right: -glowA * 0.37 }} />

      <Glow size={glowB} color={glowColor} style={{ bottom: -glowB * 0.47, left: -glowB * 0.42 }} />

      {/* TOP BAR */}
      <View style={[tw`flex-row items-center px-6 pb-2`, { paddingTop: topPadding }]}>
        <View style={tw`flex-1`} />

        <Logo compact={compactScreen} />

        <View style={tw`flex-1 items-end`}>
          <Pressable
            onPress={handleSkip}
            disabled={isLast}
            hitSlop={12}
            style={[
              tw`px-4 py-2 rounded-full border border-white/10 bg-white/5`,
              { opacity: isLast ? 0 : 1 },
            ]}
          >
            <Text style={tw`text-gray-300 text-[13px] font-semibold`}>Skip</Text>
          </Pressable>
        </View>
      </View>

      {/* CAROUSEL */}
      <View
        style={{
          flex: 1,
          width: "100%",
          alignSelf: "stretch",
          overflow: "hidden",
        }}
        onLayout={(e) => setCarouselHeight(e.nativeEvent.layout.height)}
      >
        {carouselHeight > 0 && (
          <Animated.FlatList
            style={{
              width: "100%",
              flex: 1,
            }}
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
            onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
              useNativeDriver: false,
            })}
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
      <View style={[tw`px-6 items-center`, { paddingBottom: compactScreen ? 20 : 36 }]}>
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
            style={[
              tw`w-full rounded-full overflow-hidden`,
              {
                height: compactScreen ? 50 : 56,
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
              <Text style={tw`text-white text-lg font-bold mr-2`}>{buttonLabel}</Text>

              <Ionicons name={isLast ? "checkmark" : "arrow-forward"} size={20} color="#fff" />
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
