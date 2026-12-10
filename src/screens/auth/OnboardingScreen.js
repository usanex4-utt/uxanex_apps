import React, { useState } from "react";
import {
  View,
  ImageBackground,
  Pressable,
  StatusBar,
  useWindowDimensions,
} from "react-native";

const PAGES = [
  {
    image: require("../../../assets/IMG-20261210-WA9111.jpg"),
    button: "Get Started",
  },
  {
    image: require("../../../assets/IMG-20261210-WA0434.jpg"),
    button: "Get Started",
  },
  {
    image: require("../../../assets/IMG-20261210-WA5266.jpg"),
    button: "Next",
  },
];

export default function OnboardingScreen({ onComplete }) {
  const [page, setPage] = useState(0);
  const { width, height } = useWindowDimensions();

  const goNext = () => {
    if (page === PAGES.length - 1) {
      onComplete?.();
    } else {
      setPage((value) => Math.min(PAGES.length - 1, value + 1));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#000000" }}>
      <StatusBar hidden />
      <ImageBackground
        source={PAGES[page].image}
        resizeMode="stretch"
        style={{ width, height, backgroundColor: "#000000" }}
      >
        <Pressable
          onPress={goNext}
          accessibilityRole="button"
          accessibilityLabel={PAGES[page].button}
          style={{
            position: "absolute",
            left: "9%",
            width: "82%",
            bottom: "20.5%",
            height: "6.5%",
          }}
        />
      </ImageBackground>
    </View>
  );
}
