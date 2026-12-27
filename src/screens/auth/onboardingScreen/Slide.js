import { View, Text, Animated } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import tw from "twrnc";
import { MAX_CONTENT_WIDTH } from "./helpers";

/* SLIDE */
export function Slide({ item, i, width, height, scrollX, float }) {
  const compact = height < 480 || width < 340;
  const tablet = width >= 768;

  const heroSize = Math.max(150, Math.min(width * 0.72, height * (compact ? 0.46 : 0.5), 300));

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
      style={[tw`items-center justify-center px-6`, { width, height, paddingTop: compact ? 4 : 8 }]}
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
                backgroundColor: k === 0 ? item.accent + "0D" : "transparent",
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
            <Ionicons name={item.icon} size={heroSize * 0.25} color={item.accent} />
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
          style={[tw`items-center w-full`, { marginTop: compact ? 16 : 28 }, textStyle]}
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
            <Text style={[tw`text-xs font-semibold text-center`, { color: item.accent }]}>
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
