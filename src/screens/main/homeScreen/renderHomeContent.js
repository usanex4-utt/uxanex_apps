import {
  View,
  Text,
  Image,
  Pressable,
  FlatList,
  RefreshControl,
  ScrollView,
  Modal,
  Animated,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import CreateSheet from "../../../components/CreateSheet";
import { Avatar } from "../../../components/ui";
import HomeDrawer from "../../../components/home/HomeDrawer";
import ConnectionRow from "../../../components/home/ConnectionRow";
import CameraScreen from "../CameraScreen";
import { FILTERS, CATEGORY_OPTIONS, PAGE_FETCH_THRESHOLD, shortName } from "./helpers";
import { renderMomentCreateOpenModal } from "./renderMomentCreateOpenModal";
import { renderHomeHeader } from "./renderHomeHeader";

export function renderHomeContent({
  homeSwipeX,
  cameraSwipe,
  isNarrow,
  setMenu,
  navigation,
  unreadCount,
  setCreate,
  loading,
  all,
  HeaderComponent,
  InitialSkeleton,
  shown,
  loadMore,
  FooterSkeleton,
  refreshing,
  onRefresh,
  user,
  selectedConnectionIds,
  selectionMode,
  toggleConnectionSelection,
  EmptyComponent,
  momentCreateOpen,
  momentSheetY,
  closeMomentSheet,
  sheetMaxHeight,
  sheetPadH,
  sheetBottomPad,
  momentSheetPan,
  sheetTitleSize,
  openMomentVideoPicker,
  cardWidth,
  cardMinHeight,
  gridGap,
  create,
  pick,
  picked,
  setPicked,
  setCategory,
  logoutConfirmOpen,
  setLogoutConfirmOpen,
  signOut,
  menu,
  filter,
  setFilter,
  cameraVisible,
  cameraSwipeX,
  closeCamera,
  handleCameraBackMove,
  handleCameraBackEnd,
}) {
  return (
    <View style={{ flex: 1, overflow: "hidden", backgroundColor: "#05070b" }}>
      <Animated.View
        style={{ flex: 1, transform: [{ translateX: homeSwipeX }] }}
        {...cameraSwipe.panHandlers}
      >
        <SafeAreaView className="flex-1 bg-bg" edges={["top"]}>
          {/* TOP NAVIGATION */}

          {renderHomeHeader({ isNarrow, setMenu, navigation, unreadCount, setCreate })}

          {/* CONNECTION LIST */}

          {loading && all.length === 0 ? (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="pb-28">
              {HeaderComponent}
              {InitialSkeleton}
            </ScrollView>
          ) : (
            <FlatList
              data={shown}
              keyExtractor={(item, index) => String(item.user_id ?? item.id ?? index)}
              showsVerticalScrollIndicator={false}
              contentContainerClassName="pb-28"
              initialNumToRender={12}
              maxToRenderPerBatch={10}
              updateCellsBatchingPeriod={50}
              windowSize={9}
              removeClippedSubviews={true}
              onEndReached={loadMore}
              onEndReachedThreshold={PAGE_FETCH_THRESHOLD}
              ListFooterComponent={FooterSkeleton}
              refreshControl={
                <RefreshControl refreshing={refreshing} tintColor="#247cff" onRefresh={onRefresh} />
              }
              ListHeaderComponent={HeaderComponent}
              renderItem={({ item }) => (
                <ConnectionRow
                  item={item}
                  user={user}
                  navigation={navigation}
                  isSelected={selectedConnectionIds.includes(String(item.user_id ?? item.id ?? ""))}
                  selectionMode={selectionMode}
                  onLongPress={() => toggleConnectionSelection(item)}
                  onPressSelect={() => toggleConnectionSelection(item)}
                />
              )}
              ListEmptyComponent={EmptyComponent}
            />
          )}

          {/* NEXA AI BUTTON */}

          <View className="absolute right-4" style={{ bottom: 35, zIndex: 50 }}>
            {/* Subtle outer glow */}
            <View
              className="absolute rounded-full"
              style={{
                top: -3,
                bottom: -3,
                left: -3,
                right: -3,
                backgroundColor: "rgba(139,92,246,0.16)",
              }}
            />

            <Pressable
              onPress={() => navigation.navigate("Nexa")}
              className="flex-row items-center justify-center rounded-full"
              style={{
                height: 44,
                paddingLeft: 8,
                paddingRight: 14,
                backgroundColor: "#09090B",
                borderWidth: 1,
                borderColor: "rgba(167,139,250,0.65)",
                elevation: 8,
                shadowColor: "#8B5CF6",
                shadowOpacity: 0.35,
                shadowRadius: 9,
                shadowOffset: { width: 0, height: 3 },
              }}
            >
              <Image
                source={require("../../../../assets/loading.gif")}
                style={{ width: 29, height: 29, marginRight: 6 }}
                resizeMode="contain"
              />

              <Text
                maxFontSizeMultiplier={1.2}
                style={{
                  color: "#EDE9FE",
                  fontSize: 12,
                  fontWeight: "800",
                  letterSpacing: 0.3,
                }}
              >
                AI Assist
              </Text>

              <View
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: "#A78BFA",
                  marginLeft: 7,
                }}
              />
            </Pressable>
          </View>

          {/* MOMENT CREATE OPTIONS (responsive bottom sheet) */}

          {renderMomentCreateOpenModal({
            momentCreateOpen,
            momentSheetY,
            closeMomentSheet,
            sheetMaxHeight,
            sheetPadH,
            sheetBottomPad,
            momentSheetPan,
            sheetTitleSize,
            openMomentVideoPicker,
            navigation,
            cardWidth,
            cardMinHeight,
            isNarrow,
            gridGap,
          })}

          {/* CREATE SHEET */}

          <CreateSheet visible={create} onClose={() => setCreate(false)} onPick={pick} />

          {/* CATEGORY MODAL */}

          <Modal
            visible={!!picked}
            transparent
            animationType="fade"
            onRequestClose={() => setPicked(null)}
          >
            <Pressable
              className="flex-1 bg-black/65 justify-center px-7"
              onPress={() => setPicked(null)}
            >
              <Pressable
                className="bg-[#0b1424] border border-white/10 rounded-[28px] p-5"
                onPress={() => {}}
              >
                <View className="items-center mb-4">
                  <Avatar
                    uri={picked?.profile_photo}
                    name={picked?.name || picked?.username}
                    size={56}
                  />

                  <Text
                    className="text-white text-[17px] font-bold mt-2"
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.3}
                  >
                    {shortName(picked?.name || picked?.username)}
                  </Text>

                  <Text className="text-muted text-[12px] mt-0.5">Organize this connection</Text>
                </View>

                {CATEGORY_OPTIONS.map(([key, label, icon]) => {
                  const active = picked?.category === key;
                  const remove = key === null;

                  return (
                    <Pressable
                      key={String(key)}
                      onPress={() => setCategory(picked, key)}
                      className={`py-3 flex-row items-center px-3 rounded-2xl mb-1.5 active:opacity-70 ${
                        active ? "bg-[#102f4b] border border-brand/40" : "bg-white/4"
                      }`}
                    >
                      <Ionicons
                        name={icon}
                        size={19}
                        color={remove ? "#ff6b6b" : active ? "#6aa8ff" : "#bec8d5"}
                      />

                      <Text
                        className={`flex-1 ml-3 text-[14px] font-medium ${
                          remove ? "text-danger" : "text-ink"
                        }`}
                      >
                        {label}
                      </Text>

                      {active ? (
                        <Ionicons name="checkmark-circle" size={18} color="#4d94ff" />
                      ) : null}
                    </Pressable>
                  );
                })}
              </Pressable>
            </Pressable>
          </Modal>

          {/* LOGOUT CONFIRM */}

          <Modal
            visible={logoutConfirmOpen}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={() => setLogoutConfirmOpen(false)}
          >
            <Pressable
              className="flex-1 items-center justify-center px-7"
              style={{ backgroundColor: "rgba(0,0,0,0.78)" }}
              onPress={() => setLogoutConfirmOpen(false)}
            >
              <Pressable
                onPress={() => {}}
                className="w-full rounded-[26px] p-5"
                style={{
                  backgroundColor: "#1A1E21",
                  borderWidth: 1,
                  borderColor: "#596168",
                }}
              >
                <Text className="text-white text-[20px] font-bold">Logout Account?</Text>
                <Text className="text-[#C5CDD2] text-[14px] mt-3 leading-5">
                  Are you sure you want to logout from UtaNexa?
                </Text>
                <View className="flex-row mt-6" style={{ gap: 10 }}>
                  <Pressable
                    onPress={() => setLogoutConfirmOpen(false)}
                    className="flex-1 items-center justify-center rounded-xl py-3.5"
                    style={{ backgroundColor: "#343D42" }}
                  >
                    <Text className="text-white font-semibold">Cancel</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setLogoutConfirmOpen(false);
                      signOut();
                    }}
                    className="flex-1 items-center justify-center rounded-xl py-3.5"
                    style={{ backgroundColor: "#FFFFFF" }}
                  >
                    <Text className="text-[#111619] font-bold">Logout</Text>
                  </Pressable>
                </View>
              </Pressable>
            </Pressable>
          </Modal>

          {/* HOME DRAWER */}

          <HomeDrawer
            visible={menu}
            onClose={() => setMenu(false)}
            user={user}
            filter={filter}
            setFilter={setFilter}
            FILTERS={FILTERS}
            navigation={navigation}
            onSignOut={signOut}
            onRequestLogoutConfirm={() => setLogoutConfirmOpen(true)}
          />
        </SafeAreaView>
      </Animated.View>

      {/* CAMERA — hamesha mounted, sirf translateX se chhupa/dikhta hai.
          Isse swipe pe camera init ka lag nahi aata. */}
      <Animated.View
        pointerEvents={cameraVisible ? "auto" : "none"}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 1000,
          elevation: 1000,
          transform: [{ translateX: cameraSwipeX }],
        }}
      >
        <CameraScreen
          navigation={navigation}
          isActive={cameraVisible}
          onClose={closeCamera}
          onBackSwipeMove={handleCameraBackMove}
          onBackSwipeEnd={handleCameraBackEnd}
        />
      </Animated.View>
    </View>
  );
}
