import React from "react";
import { View, Image } from "react-native";

export default function AiOrb({
  size = 44,
  backgroundColor = "#17152d",
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <Image
        source={require("../../../assets/loading.gif")}
        style={{
          width: size,
          height: size,
        }}
        resizeMode="contain"
      />
    </View>
  );
}
