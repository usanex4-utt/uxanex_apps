import {
  View,
  Text,
  Pressable,
  FlatList,
  ScrollView,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AUDIENCES } from "./helpers";

export function renderPressable({
  showPeople,
  setAudience,
  setShowPeople,
  audience,
  save,
  selected,
  setTab,
  tab,
  selectAll,
  loading,
  users,
  clearAll,
  renderUser,
}) {
  return (
    <Pressable
      className="bg-[#0b1220] rounded-t-[28px] border-t border-white/10 px-4 pt-2 pb-8"
      style={{ maxHeight: "88%" }}
      onPress={() => {}}
    >
      {/* Drag Handle */}

      <View className="self-center w-9 h-1 rounded-full bg-white/20 my-3" />

      {/* ========================================= */}
      {/* AUDIENCE OPTIONS */}
      {/* ========================================= */}

      {!showPeople ? (
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text className="text-white text-[18px] font-extrabold mb-1">Who can see this?</Text>

          <Text className="text-[#8493ab] text-[12px] mb-4">
            Choose who this moment is shared with.
          </Text>

          {AUDIENCES.map(([key, label, icon]) => (
            <Pressable
              key={key}
              onPress={() => {
                setAudience(key);

                if (key === "selected_people") {
                  setShowPeople(true);
                }
              }}
              className={`flex-row items-center p-3.5 rounded-2xl mb-2 active:opacity-80 ${
                audience === key
                  ? "bg-[#102f4b] border border-[#247cff]"
                  : "bg-white/4 border border-white/6"
              }`}
            >
              <Ionicons name={icon} size={20} color={audience === key ? "#6aa8ff" : "#8f9bb0"} />

              <Text
                className={`flex-1 ml-3 text-[15px] font-medium ${
                  audience === key ? "text-white" : "text-[#d9e1eb]"
                }`}
              >
                {label}
              </Text>

              {audience === key && <Ionicons name="checkmark-circle" size={20} color="#247cff" />}
            </Pressable>
          ))}

          {/* Done Button */}

          <Pressable
            onPress={save}
            className="mt-4 h-12 rounded-2xl bg-[#247cff] items-center justify-center active:opacity-80"
          >
            <Text className="text-white font-bold text-[14px]">Done</Text>
          </Pressable>
        </ScrollView>
      ) : (
        <>
          {/* ===================================== */}
          {/* SELECT PEOPLE HEADER */}
          {/* ===================================== */}

          <View className="flex-row items-center mb-3">
            <Pressable onPress={() => setShowPeople(false)} hitSlop={8}>
              <Ionicons name="chevron-back" size={22} color="#fff" />
            </Pressable>

            <Text className="ml-2 text-white text-[17px] font-extrabold">Select people</Text>

            <View className="flex-1" />

            <Text className="text-[#8fb4ff] text-[12px] font-bold">{selected.length} selected</Text>
          </View>

          {/* ===================================== */}
          {/* CONNECTION TABS */}
          {/* ===================================== */}

          <View
            style={{
              flexDirection: "row",
              marginBottom: 12,
              padding: 5,
              borderRadius: 15,
              backgroundColor: "rgba(255,255,255,0.075)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.18)",
              shadowColor: "#7aa7ff",
              shadowOpacity: 0.12,
              shadowRadius: 10,
              elevation: 4,
            }}
          >
            {["connections", "following", "followers"].map((value) => (
              <Pressable
                key={value}
                onPress={() => setTab(value)}
                style={{
                  flex: 1,
                  paddingVertical: 9,
                  borderRadius: 11,
                  alignItems: "center",
                  backgroundColor:
                    tab === value ? "rgba(36,124,255,0.48)" : "rgba(255,255,255,0.035)",
                  borderWidth: tab === value ? 1 : 0,
                  borderColor: "rgba(143,190,255,0.55)",
                }}
              >
                <Text
                  style={{
                    color: tab === value ? "#fff" : "#aebbd0",
                    fontSize: 12,
                    fontWeight: "700",
                    textTransform: "capitalize",
                  }}
                >
                  {value}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* ===================================== */}
          {/* SELECT ALL / CLEAR ALL */}
          {/* ===================================== */}

          <View className="flex-row gap-2 mb-2">
            <Pressable
              onPress={selectAll}
              disabled={loading || users.length === 0}
              className="px-3 h-8 rounded-full bg-[#247cff]/20 border border-[#247cff]/40 items-center justify-center"
            >
              <Text className="text-[#8fb4ff] text-[11px] font-bold">Select All</Text>
            </Pressable>

            <Pressable
              onPress={clearAll}
              className="px-3 h-8 rounded-full bg-white/8 border border-white/12 items-center justify-center"
            >
              <Text className="text-[#d9e1eb] text-[11px] font-bold">Clear All</Text>
            </Pressable>
          </View>

          {/* ===================================== */}
          {/* USERS LIST */}
          {/* ===================================== */}

          {loading ? (
            <ActivityIndicator color="#247cff" className="mt-8" />
          ) : (
            <FlatList
              data={users}
              keyExtractor={(user) => String(user.user_id)}

              // IMPORTANT FIX:
              // Re-render list when selected changes.
              extraData={selected}

              style={{ maxHeight: 340 }}

              keyboardShouldPersistTaps="handled"

              ListEmptyComponent={
                <Text className="text-[#71809a] text-center mt-8 text-[12px]">
                  No users in this list.
                </Text>
              }

              renderItem={renderUser}
            />
          )}

          {/* ===================================== */}
          {/* SAVE SELECTION */}
          {/* ===================================== */}

          <Pressable
            onPress={() => {
              if (selected.length === 0) {
                Alert.alert("Select people", "Please select at least one person.");

                return;
              }

              setAudience("selected_people");

              save();
            }}
            className="mt-3 h-12 rounded-2xl bg-[#247cff] items-center justify-center active:opacity-80"
          >
            <Text className="text-white font-bold">Save selection</Text>
          </Pressable>
        </>
      )}
    </Pressable>
  );
}
