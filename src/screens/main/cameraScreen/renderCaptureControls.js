import { View, Text, Pressable, Image, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { FILTERS } from "./helpers";
import { AnimatedPressable } from "./AnimatedPressable";

export function renderCaptureControls({
  ITEM,
  setCarouselWidth,
  filterScrollRef,
  recording,
  cameraOn,
  onFilterScroll,
  snapFilterScroll,
  sidePad,
  activeIndex,
  handleShutter,
  scrollToFilter,
  ringSize,
  swatchSize,
  shutterBorder,
  isVideoShutter,
  activeFilter,
  stopSize,
  shutterInner,
  fs,
  setFlashOn,
  setFacing,
  sideBtn,
  isTablet,
  modeOrder,
  setSelectedMode,
  setMode,
  openPostGallery,
  openGallery,
  selectedMode,
  recentGalleryPhoto,
}) {
  return (
    <>
      {/* Filter carousel + shutter */}
      <View
        className="w-full items-center justify-center"
        style={{ height: ITEM + 6 }}
        onLayout={(e) => setCarouselWidth(e.nativeEvent.layout.width)}
      >
        <ScrollView
          ref={filterScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          scrollEnabled={!recording && cameraOn}
          snapToInterval={ITEM}
          snapToAlignment="start"
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScroll={onFilterScroll}
          onScrollEndDrag={snapFilterScroll}
          onMomentumScrollEnd={snapFilterScroll}
          contentContainerStyle={{ paddingHorizontal: sidePad, alignItems: "center" }}
          style={{ width: "100%", height: ITEM + 6 }}
        >
          {FILTERS.map((item, index) => {
            const isCenter = index === activeIndex;
            return (
              <Pressable
                key={item.id}
                style={{ width: ITEM, height: ITEM }}
                className="items-center justify-center"
                onPress={() => (isCenter ? handleShutter() : scrollToFilter(index))}
                disabled={!cameraOn}
              >
                <View
                  className={`items-center justify-center rounded-full border-2 border-white/30 ${
                    isCenter ? "opacity-0" : "opacity-100"
                  }`}
                  style={{ width: ringSize, height: ringSize }}
                >
                  <View
                    className={`rounded-full ${item.swatch}`}
                    style={{ width: swatchSize, height: swatchSize }}
                  />
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Fixed shutter */}
        <View
          pointerEvents="none"
          className={`absolute items-center justify-center rounded-full ${
            recording ? "border-[#ff4057]" : "border-white"
          }`}
          style={{ width: ITEM, height: ITEM, borderWidth: shutterBorder }}
        >
          <View
            className={
              isVideoShutter ? "rounded-xl bg-[#ff4057]" : `rounded-full ${activeFilter.inner}`
            }
            style={
              isVideoShutter
                ? { width: stopSize, height: stopSize }
                : { width: shutterInner, height: shutterInner }
            }
          />
        </View>
      </View>

      <Text
        className="mb-2 mt-1 text-center font-bold tracking-wide text-white/70"
        style={{ fontSize: fs(11) }}
      >
        {activeFilter.name}
      </Text>

      {/* Bottom row */}
      <View className="mb-2 flex-row items-center justify-between">
        <AnimatedPressable
          onPress={() => {
            setFlashOn(false);
            setFacing((c) => (c === "back" ? "front" : "back"));
          }}
          className="items-center justify-center rounded-full border border-white/30 bg-white/10"
          style={{ width: sideBtn, height: sideBtn }}
          disabled={!cameraOn}
        >
          <Ionicons
            name="camera-reverse-outline"
            size={isTablet ? 22 : 20}
            color={cameraOn ? "#fff" : "#555"}
          />
        </AnimatedPressable>

        <View className="flex-1 flex-row items-center justify-center">
          {modeOrder.map((item) => (
            <AnimatedPressable
              key={item}
              wrapperClassName="flex-1"
              className="items-center justify-center"
              onPress={() => {
                setSelectedMode(item);
                if (item === "moment") setMode("photo");
                if (item === "reel") setMode("video");
                if (item === "post") openPostGallery();
              }}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit // "MOMENT" was cut off on narrow phones
                className={`px-0.5 py-2 font-extrabold tracking-wide ${
                  selectedMode === item ? "text-white" : "text-[#b9b9b9]"
                }`}
                style={{ fontSize: selectedMode === item ? fs(14) : fs(12) }}
              >
                {item.toUpperCase()}
              </Text>
            </AnimatedPressable>
          ))}
        </View>

        <AnimatedPressable
          onPress={openGallery}
          className="items-center justify-center overflow-hidden rounded-xl border border-white/30 bg-white/10"
          style={{ width: sideBtn, height: sideBtn }}
        >
          {recentGalleryPhoto ? (
            <Image
              source={{ uri: recentGalleryPhoto }}
              className="h-full w-full"
              resizeMode="cover"
            />
          ) : (
            <Ionicons name="images-outline" size={isTablet ? 21 : 19} color="#fff" />
          )}
        </AnimatedPressable>
      </View>

      {recording && (
        <Text className="mt-2 text-center text-[#c7c7c7]" style={{ fontSize: fs(11) }}>
          Tap the red button to stop recording
        </Text>
      )}

      {!cameraOn && (
        <Text className="mt-2 text-center text-white/30" style={{ fontSize: fs(11) }}>
          Swipe right: camera on • Swipe left: close
        </Text>
      )}
    </>
  );
}
