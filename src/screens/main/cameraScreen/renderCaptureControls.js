
import {
  View,
  Text,
  Pressable,
  Image,
  ScrollView,
} from "react-native";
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
  setSelectedMode,
  setMode,
  openPostGallery,
  openGallery,
  selectedMode,
  recentGalleryPhoto,
}) {
  return (
    <>
      {/* Shutter and filter carousel */}
      <View
        className="w-full items-center justify-center"
        style={{
          height: ITEM + 12,
        }}
        onLayout={(e) => {
          setCarouselWidth(e.nativeEvent.layout.width);
        }}
      >
        {/* Filter carousel */}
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
          contentContainerStyle={{
            paddingHorizontal: sidePad,
            alignItems: "center",
          }}
          style={{
            width: "100%",
            height: ITEM + 12,
          }}
        >
          {FILTERS.map((item, index) => {
            const isCenter = index === activeIndex;

            return (
              <Pressable
                key={item.id}
                style={{
                  width: ITEM,
                  height: ITEM,
                }}
                className="items-center justify-center"
                onPress={() =>
                  isCenter
                    ? handleShutter()
                    : scrollToFilter(index)
                }
                disabled={!cameraOn}
                accessibilityLabel={`Filter ${item.name}`}
              >
                <View
                  className={`items-center justify-center rounded-full border-2 border-white/40 ${
                    isCenter ? "opacity-0" : "opacity-100"
                  }`}
                  style={{
                    width: ringSize,
                    height: ringSize,
                  }}
                >
                  <View
                    className={`rounded-full ${item.swatch}`}
                    style={{
                      width: swatchSize,
                      height: swatchSize,
                    }}
                  />
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Fixed central shutter */}
        <Pressable
          onPress={handleShutter}
          disabled={!cameraOn}
          accessibilityLabel={
            recording ? "Stop recording" : "Capture"
          }
          className="absolute items-center justify-center rounded-full bg-transparent"
          style={{
            width: ITEM,
            height: ITEM,
            borderWidth: shutterBorder,
            borderColor: recording ? "#ff4057" : "#fff",
          }}
        >
          <View
            className={
              isVideoShutter
                ? "rounded-xl bg-[#ff4057]"
                : `rounded-full ${activeFilter.inner}`
            }
            style={
              isVideoShutter
                ? {
                    width: stopSize,
                    height: stopSize,
                  }
                : {
                    width: shutterInner,
                    height: shutterInner,
                  }
            }
          />
        </Pressable>
      </View>

      {/* Gallery, modes and camera flip */}
      <View
        className="flex-row items-center justify-between"
        style={{
          marginTop: 14,
          marginBottom: 4,
          paddingHorizontal: 16,
        }}
      >
        {/* Gallery */}
        <AnimatedPressable
          onPress={openGallery}
          accessibilityLabel="Open gallery"
          className="items-center justify-center overflow-hidden rounded-xl border border-white/70 bg-[#191919]"
          style={{
            width: sideBtn + 4,
            height: sideBtn + 4,
          }}
        >
          {recentGalleryPhoto ? (
            <Image
              source={{ uri: recentGalleryPhoto }}
              className="h-full w-full"
              resizeMode="cover"
            />
          ) : (
            <Ionicons
              name="images-outline"
              size={isTablet ? 23 : 21}
              color="#fff"
            />
          )}
        </AnimatedPressable>

        {/* Mode selector */}
        <View
          className="flex-1 flex-row items-center justify-around rounded-full bg-[#191B20]"
          style={{
            marginHorizontal: 10,
            minHeight: sideBtn + 2,
            paddingHorizontal: 3,
          }}
        >
          {["post", "moment", "reel"].map((item) => {
            const selected = selectedMode === item;

            return (
              <Pressable
                key={item}
                disabled={recording}
                onPress={() => {
                  setSelectedMode(item);

                  if (item === "moment") {
                    setMode("photo");
                  }

                  if (item === "reel") {
                    setMode("video");
                  }

                  if (item === "post") {
                    openPostGallery();
                  }
                }}
                className="flex-1 items-center justify-center rounded-full"
                style={{
                  minHeight: sideBtn,
                  backgroundColor: selected
                    ? "#252932"
                    : "transparent",
                }}
              >
                <Text
                  className={`font-extrabold tracking-wider ${
                    selected ? "text-white" : "text-white/45"
                  }`}
                  style={{
                    fontSize: fs(11),
                  }}
                >
                  {item.toUpperCase()}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Flip camera */}
        <AnimatedPressable
          onPress={() => {
            setFlashOn(false);
            setFacing((current) =>
              current === "back" ? "front" : "back"
            );
          }}
          accessibilityLabel="Switch camera"
          className="items-center justify-center rounded-full bg-[#191919]"
          style={{
            width: sideBtn + 4,
            height: sideBtn + 4,
          }}
        >
          <Ionicons
            name="sync-outline"
            size={isTablet ? 27 : 25}
            color="#fff"
          />
        </AnimatedPressable>
      </View>

      {/* Recording instruction */}
      {recording && (
        <Text
          className="mt-2 text-center text-[#c7c7c7]"
          style={{
            fontSize: fs(11),
          }}
        >
          Tap the red button to stop recording
        </Text>
      )}
    </>
  );
}
