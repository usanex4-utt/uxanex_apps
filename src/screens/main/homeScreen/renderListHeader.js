
import { View, Text, Pressable, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import MomentStrip from "../../../components/moments/MomentStrip";
import { FILTERS } from "./helpers";
import { HorizontalScrollGuard } from "./SwipeGuards";

export function renderListHeader({
  refreshing,
  setMomentCreateOpen,
  filter,
  setFilter,
  countOf,
  title,
  shown,
  picked,
  setPicked,
  setCategory,
  setArchived,
}) {
  return (
    <View className="pt-1">

      {/* MOMENTS */}

      <MomentStrip
        refreshKey={refreshing}
        onCreate={() => setMomentCreateOpen(true)}
      />

      {/* CATEGORY FILTERS */}

      <HorizontalScrollGuard>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="px-4 gap-2.5 py-2 mt-1"
        >
          {FILTERS.map((item) => {
            const active = filter === item.key;

            return (
              <Pressable
                key={item.key}
                onPress={async () => {
                  if (picked.length > 0) {
                    if (item.key === "archived") {
                      // Switch immediately; archive requests run without blocking the tab UI.
                      setFilter("archived");
                      void setArchived([...picked], true);
                      return;
                    }
                    if (item.key === "all" && filter === "archived") {
                      setFilter("all");
                      void setArchived([...picked], false);
                      return;
                    }
                    if (["all", "family", "friend"].includes(item.key)) {
                      setCategory(picked, item.key === "all" ? null : item.key);
                    }
                  }
                  setFilter(item.key);
                }}
                className={`flex-row items-center h-10 pl-3.5 pr-3 rounded-full border active:opacity-80 ${
                  active
                    ? "bg-brand border-brand"
                    : "bg-white/5 border-white/10"
                }`}
              >
                <Ionicons
                  name={item.icon}
                  size={16}
                  color={active ? "#fff" : "#8f9bb0"}
                />

                <Text
                  className={`ml-2 text-[13px] ${
                    active
                      ? "text-white font-bold"
                      : "text-[#9aa7bb] font-medium"
                  }`}
                >
                  {item.chip}
                </Text>

                <View
                  className={`ml-2 min-w-[20px] h-5 px-1.5 rounded-full items-center justify-center ${
                    active ? "bg-white/25" : "bg-white/10"
                  }`}
                >
                  <Text
                    className={`text-[11px] font-bold ${
                      active ? "text-white" : "text-[#9aa7bb]"
                    }`}
                  >
                    {countOf(item.key)}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </HorizontalScrollGuard>

      {/* CONNECTION SECTION HEADER */}

      <View className="flex-row justify-between items-end px-5 mt-5 mb-3">

        <View className="flex-1 mr-3">

          <Text className="text-ink text-[20px] font-extrabold tracking-tight">
            {title}
          </Text>

          <Text className="text-muted text-[12px] mt-0.5">
            {picked.length > 0 ? `${picked.length} selected — tap All, Family or Friends to move` : "Press and hold a person to select"}
          </Text>

        </View>

        {/* CONNECTION COUNT */}

        <View className="px-3 h-7 rounded-full bg-brand/15 border border-brand/30 items-center justify-center">

          <Text className="text-brand text-xs font-bold">
            {shown.length}
          </Text>

        </View>

      </View>

    </View>
  );
}
