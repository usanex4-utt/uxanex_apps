import { useRef, useCallback, useEffect } from "react";
import { Alert, Platform } from "react-native";
import * as FileSystem from "expo-file-system";
import * as MediaLibrary from "expo-media-library";
import { api } from "../../../api/client";
import { EP } from "../../../api/endpoints";

export function useUpdateReelPreference({
  isOwner,
  setReelPreferences,
  setReels,
  setSheet,
  downloadingId,
  setDownloadingId,
  route,
  navigation,
  setActiveIndex,
  setPaused,
  reels,
  activeIndex,
  videoRefs,
  paused,
  currentReel,
}) {
  // Load reel preferences
  useEffect(() => {
    if (!isOwner) return;

    let active = true;

    const loadReelPreferences = async () => {
      try {
        const data = await api(EP.reelPreferences);

        if (active && data?.success) {
          setReelPreferences({
            hide_reel_counts: !!data.hide_reel_counts,
            disable_reel_downloads: !!data.disable_reel_downloads,
          });
        }
      } catch (error) {}
    };

    loadReelPreferences();

    return () => {
      active = false;
    };
  }, [isOwner]);

  // Update reel preferences
  const updateReelPreference = useCallback(async (key, value) => {
    let previousValue;

    setReelPreferences((prev) => {
      previousValue = prev[key];

      return {
        ...prev,
        [key]: value,
      };
    });

    try {
      const data = await api(EP.reelPreferences, {
        method: "PATCH",
        body: {
          [key]: value,
        },
      });

      if (!data?.success) {
        throw new Error("Preference could not be saved");
      }
    } catch (error) {
      setReelPreferences((prev) => ({
        ...prev,
        [key]: previousValue,
      }));

      Alert.alert("Settings", error.message || "Please try again.");
    }
  }, []);

  // Update individual reel download preference
  const updateReelDownloadPreference = useCallback(async (reel, value) => {
    if (!reel?.id) return;

    const previous = !!reel.disable_download;

    const updateLocalReel = (nextValue) => {
      setReels((items) =>
        items.map((item) =>
          String(item.id) === String(reel.id)
            ? {
                ...item,
                disable_download: nextValue,
              }
            : item,
        ),
      );

      setSheet((current) =>
        current?.reel && String(current.reel.id) === String(reel.id)
          ? {
              ...current,
              reel: {
                ...current.reel,
                disable_download: nextValue,
              },
            }
          : current,
      );
    };

    updateLocalReel(value);

    try {
      const data = await api(EP.reelDownloadPreference(reel.id), {
        method: "PATCH",
        body: {
          disable_download: value,
        },
      });

      if (!data?.success) {
        throw new Error("Download setting could not be saved");
      }

      updateLocalReel(!!data.disable_download);
    } catch (error) {
      updateLocalReel(previous);

      Alert.alert("Download Settings", error.message || "Please try again.");
    }
  }, []);

  // Download reel
  const handleDownload = useCallback(
    async (reel) => {
      if (!reel?.id) return;

      const reelId = String(reel.id);

      if (String(downloadingId) === reelId) return;

      setDownloadingId(reel.id);

      try {
        // Start download request
        const data = await api(EP.reelDownload(reel.id), { method: "POST" });

        if (!data?.success) {
          throw new Error(data?.detail || "Download failed");
        }

        let downloadUrl = data.download_url;

        // UploadThing: wait until worker finishes watermarking
        if (data.status === "pending") {
          if (!data.download_id) {
            throw new Error("Download ID not received.");
          }

          let completed = false;

          for (let attempt = 0; attempt < 60; attempt++) {
            await new Promise((resolve) => setTimeout(resolve, 2000));

            const statusData = await api(EP.reelDownloadStatus(data.download_id));

            if (statusData?.status === "completed" && statusData?.download_url) {
              downloadUrl = statusData.download_url;
              completed = true;
              break;
            }

            if (statusData?.status === "failed") {
              throw new Error(statusData?.error || "Watermark processing failed.");
            }
          }

          if (!completed) {
            throw new Error("Download is taking too long. Please try again.");
          }
        }

        if (!downloadUrl) {
          throw new Error("Download URL not received.");
        }

        const fileName = data.filename || `utanexa-reel-${reel.id}.mp4`;

        // Web download
        if (Platform.OS === "web") {
          const response = await fetch(downloadUrl);

          if (!response.ok) {
            throw new Error("Unable to download video.");
          }

          const blob = await response.blob();

          if (!blob.size) {
            throw new Error("Downloaded video is empty.");
          }

          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");

          link.href = url;
          link.download = fileName;

          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);

          setTimeout(() => {
            URL.revokeObjectURL(url);
          }, 3000);
        } else {
          // Native download
          const permission = await MediaLibrary.requestPermissionsAsync();

          if (!permission.granted) {
            throw new Error("Gallery permission is required.");
          }

          const directory = FileSystem.cacheDirectory || FileSystem.documentDirectory;

          const fileUri = `${directory}${fileName}`;

          const result = await FileSystem.downloadAsync(downloadUrl, fileUri);

          if (result.status !== 200) {
            throw new Error("Unable to download video.");
          }

          const asset = await MediaLibrary.createAssetAsync(result.uri);

          try {
            let album = await MediaLibrary.getAlbumAsync("UtaNexa");

            if (!album) {
              await MediaLibrary.createAlbumAsync("UtaNexa", asset, false);
            } else {
              await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
            }
          } catch (albumError) {}
        }

        Alert.alert("Download", "Reel saved successfully.");
      } catch (error) {
        console.error("Reel download failed:", error);

        Alert.alert("Download Failed", error.message || "Please try again.");
      } finally {
        setDownloadingId(null);
      }
    },
    [downloadingId],
  );

  // Handle updated reel from editor
  useEffect(() => {
    const updatedReel = route.params?.updatedReel;

    if (!updatedReel?.id) return;

    setReels((previous) =>
      previous.map((item) =>
        String(item.id) === String(updatedReel.id)
          ? {
              ...item,
              ...updatedReel,
            }
          : item,
      ),
    );

    navigation.setParams({
      updatedReel: undefined,
    });
  }, [route.params?.updatedReel, navigation]);

  // Viewability
  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems?.length) {
      setActiveIndex(viewableItems[0].index ?? 0);

      setPaused(false);
    }
  }).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 80,
  }).current;

  // Play active video and pause inactive videos
  useEffect(() => {
    const activeId = String(reels[activeIndex]?.id || "");

    Object.entries(videoRefs.current).forEach(([id, ref]) => {
      if (!ref) return;

      if (String(id) === activeId && !paused) {
        ref.playAsync().catch(() => {});
      } else {
        ref.pauseAsync().catch(() => {});
      }
    });
  }, [activeIndex, paused, reels]);

  // Pause all videos when leaving this screen
  useEffect(() => {
    const unsubscribe = navigation.addListener("blur", () => {
      Object.values(videoRefs.current).forEach((ref) => {
        if (ref) {
          ref.pauseAsync().catch(() => {});
        }
      });
    });

    return unsubscribe;
  }, [navigation]);

  // Toggle pause
  const togglePause = useCallback(() => {
    const next = !paused;

    setPaused(next);

    const id = currentReel?.id;

    const ref = id ? videoRefs.current[id] : null;

    if (ref) {
      if (next) {
        ref.pauseAsync().catch(() => {});
      } else {
        ref.playAsync().catch(() => {});
      }
    }
  }, [paused, currentReel]);

  return {
    togglePause,
    onViewableItemsChanged,
    viewabilityConfig,
    updateReelPreference,
    handleDownload,
    updateReelDownloadPreference,
  };
}
