import { View, Text } from "react-native";

// ============================================================
// Section Title
// ============================================================
export const SectionTitle = ({ title, count }) => (
  <View className="flex-row items-center mb-3 px-1">
    <Text className="text-white text-[17px] font-extrabold tracking-tight">{title}</Text>

    <View className="ml-2.5 min-w-[22px] h-[22px] px-1.5 rounded-full bg-brand/15 border border-brand/30 items-center justify-center">
      <Text className="text-brand text-[11px] font-bold">{count}</Text>
    </View>
  </View>
);
