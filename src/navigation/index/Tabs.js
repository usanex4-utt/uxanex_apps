import { useEffect, useState } from "react";
import { View, Text, Pressable, Keyboard, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useDispatch } from "react-redux";
import { fetchNotifications } from "../../store/slices/notificationsSlice";
import HomeScreen from "../../screens/main/HomeScreen";
import ReelsScreen from "../../screens/main/ReelsScreen";
import SearchScreen from "../../screens/main/SearchScreen";
import PostsScreen from "../../screens/main/PostsScreen";
import ProfileScreen from "../../screens/main/ProfileScreen";
import { Tab, ICONS } from "./helpers";
import { REELS_TAB_BAR_HEIGHT } from "../../screens/main/reelsScreen/helpers";

// =====================================================
// BOTTOM TABS + FINGER-FOLLOWING SWIPE PAGER
// =====================================================
export function Tabs() {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    dispatch(fetchNotifications());

    const intervalId = setInterval(() => {
      dispatch(fetchNotifications());
    }, 60000);

    return () => clearInterval(intervalId);
  }, [dispatch]);

  useEffect(() => {
    const showSubscription = Keyboard.addListener("keyboardDidShow", () => {
      setKeyboardVisible(true);
    });
    const hideSubscription = Keyboard.addListener("keyboardDidHide", () => {
      setKeyboardVisible(false);
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  return (
    <Tab.Navigator
      tabBarPosition="bottom"
      tabBar={({ state, descriptors, navigation }) => {
        if (keyboardVisible) return null;

        const activeRoute = state.routes[state.index];
        if (activeRoute?.name === "Home" && activeRoute?.params?.cameraOpen) return null;
        const isReelsScreen = activeRoute?.name === "Reels";
        const selectedCount = activeRoute?.name === "Home"
          ? Number(activeRoute?.params?.homeSelectedCount || 0)
          : 0;

        return (
          <View
            style={{
              position: "absolute",
              left: isReelsScreen ? 0 : 10,
              right: isReelsScreen ? 0 : 10,
              bottom: isReelsScreen ? 0 : 20,
              height: isReelsScreen ? REELS_TAB_BAR_HEIGHT + insets.bottom : 48,
              flexDirection: "row",
              alignItems: "stretch",
              backgroundColor: isReelsScreen ? "#171A1F" : "#171a1f",
              borderTopWidth: isReelsScreen ? 1 : 0,
              borderTopColor: "#121923",
              borderRadius: isReelsScreen ? 0 : 48,
              paddingTop: isReelsScreen ? 6 : 2,
              paddingBottom: isReelsScreen ? Math.max(insets.bottom, 6) : 2,
              boxShadow: isReelsScreen ? undefined : "0px 5px 10px rgba(0,0,0,0.3)",
              zIndex: 20,
              elevation: 12,
            }}
          >
            {selectedCount > 0 && activeRoute?.name === "Home" ? (
              <>
                <View style={{ flex: 1, justifyContent: "center", paddingLeft: 18 }}>
                  <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "800" }}>
                    {selectedCount} selected
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Delete selected conversations from Home"
                  onPress={() => navigation.emit({ type: "homeSelectionDelete", target: activeRoute.key })}
                  style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
                >
                  <Ionicons name="trash-outline" size={21} color="#FFFFFF" />
                  <Text style={{ color: "#FFFFFF", fontSize: 10, marginTop: 1 }}>Delete</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Block selected users"
                  onPress={() => Alert.alert("Block", "Block option is coming soon.")}
                  style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
                >
                  <Ionicons name="ban-outline" size={21} color="#FFFFFF" />
                  <Text style={{ color: "#FFFFFF", fontSize: 10, marginTop: 1 }}>Block</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Cancel selection"
                  onPress={() => navigation.emit({ type: "homeSelectionClear", target: activeRoute.key })}
                  style={{ width: 48, alignItems: "center", justifyContent: "center" }}
                >
                  <Ionicons name="close" size={23} color="#FFFFFF" />
                </Pressable>
              </>
            ) : state.routes.map((route, index) => {
              const focused = state.index === index;
              const icons = ICONS[route.name] || ICONS.Home;
              const iconName = icons[focused ? 0 : 1];
              const color = focused ? "#ffffff" : "#f1f3f5";

              const onPress = () => {
                const event = navigation.emit({
                  type: "tabPress",
                  target: route.key,
                  canPreventDefault: true,
                });

                if (!focused && !event.defaultPrevented) {
                  navigation.navigate(route.name, route.params);
                }
              };

              return (
                <Pressable
                  key={route.key}
                  onPress={onPress}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                  accessibilityLabel={descriptors[route.key]?.options?.tabBarAccessibilityLabel}
                  style={
                    route.name !== "Reels"
                      ? {
                          flex: 1,
                          marginHorizontal: 4,
                          marginVertical: 3,
                          borderRadius: 40,
                          justifyContent: "center",
                          alignItems: "center",
                          backgroundColor: focused ? "#252a32" : "transparent",
                        }
                      : {
                          flex: 1,
                          justifyContent: "center",
                          alignItems: "center",
                        }
                  }
                >
                  <View>
                    <Ionicons name={iconName} size={20} color={color} />
                  </View>
                </Pressable>
              );
            })}
          </View>
        );
      }}
      screenOptions={{
        headerShown: false,
        lazy: true,
        lazyPreloadDistance: 0,
        swipeEnabled: true,
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Reels" component={ReelsScreen} />
      <Tab.Screen name="Search" component={SearchScreen} />
      <Tab.Screen name="Posts" component={PostsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} initialParams={{ me: true }} />
    </Tab.Navigator>
  );
}
