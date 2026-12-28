import { useCallback, useRef, useState } from "react";
import { Alert, Share, Platform } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as FileSystem from "expo-file-system";
import * as MediaLibrary from "expo-media-library";
import { useDispatch } from "react-redux";
import { api, absUrl, getSessionToken } from "../../../api/client";
import { CPP_API } from "../reelDetailsScreen/helpers";
import { EP } from "../../../api/endpoints";
import { toggleReelLike, toggleReelSave } from "../../../store/slices/reelsThunks";
import { setFollowState, patchReel } from "../../../store/slices/reelsSlice";

/**
 * All user interactions that touch the server:
 * like, save, follow, share, repost, download, tap-to-like, open profile.
 */
export function useReelsInteractions({
  liked,
  saved,
  followStates,
  user,
  navigation,
  playHeartAnim,
  togglePauseRef,
}) {
  const dispatch = useDispatch();
  const [downloadingId, setDownloadingId] = useState(null);

  const lastTapRef = useRef(0);
  const singleTapTimer = useRef(null);
  const followRequestVersion = useRef({});
  const followPending = useRef({});
  const sharePending = useRef({});

  const setLike = useCallback(
    (reel, on) => {
      dispatch(toggleReelLike({ reel, on }))
        .unwrap()
        .catch((e) => {
          Alert.alert("Could not update like", e?.message || "Try again");
        });
    },
    [dispatch],
  );

  const handleVideoTap = useCallback(
    (event, reel) => {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        // Double tap → like + heart animation
        if (singleTapTimer.current) {
          clearTimeout(singleTapTimer.current);
          singleTapTimer.current = null;
        }
        lastTapRef.current = 0;
        playHeartAnim();
        if (!liked[reel.id]) setLike(reel, true);
      } else {
        // Single tap → pause/play (delayed to see if it's a double)
        lastTapRef.current = now;
        if (singleTapTimer.current) clearTimeout(singleTapTimer.current);
        singleTapTimer.current = setTimeout(() => {
          singleTapTimer.current = null;
          lastTapRef.current = 0;
          togglePauseRef.current();
        }, 280);
      }
    },
    [liked, playHeartAnim, setLike, togglePauseRef],
  );

  const toggleFollow = useCallback(
    async (publicId) => {
      if (!publicId || followPending.current[publicId]) return;

      followPending.current[publicId] = true;
      followRequestVersion.current[publicId] = (followRequestVersion.current[publicId] || 0) + 1;

      const following = followStates[publicId] === "following";
      const next = following ? "not_following" : "following";

      dispatch(setFollowState({ userId: publicId, state: next }));

      try {
        await api(following ? EP.unfollow : EP.follow, {
          method: "POST",
          body: { user_id: publicId },
        });
      } catch (e) {
        dispatch(
          setFollowState({
            userId: publicId,
            state: following ? "following" : "not_following",
          }),
        );
        Alert.alert("Could not follow", e.message);
      } finally {
        followPending.current[publicId] = false;
      }
    },
    [followStates, dispatch],
  );

  const toggleSave = useCallback(
    (reel) => {
      dispatch(toggleReelSave({ reel, save: !saved[reel.id] }))
        .unwrap()
        .catch((e) => {
          Alert.alert("Failed", e?.message || "Try again");
        });
    },
    [saved, dispatch],
  );

  const handleShare = useCallback(
    async (reel, type = "direct") => {
      if (!reel?.id || sharePending.current[reel.id]) return;

      sharePending.current[reel.id] = true;
      try {
        // Open the share target first. A cancelled share must not increase
        // the database counter.
        if (type === "direct") {
          const url = absUrl(reel.video_url);
          const msg = `Check out this reel on UtaNexa: ${url}`;

          if (Platform.OS === "web") {
            if (typeof navigator !== "undefined" && navigator.share) {
              try {
                await navigator.share({ title: "UtaNexa", text: msg });
              } catch (error) {
                if (error?.name === "AbortError") return;
                throw error;
              }
            } else {
              await Clipboard.setStringAsync(msg);
              Alert.alert("Link copied", "Reel link copied to clipboard.");
            }
          } else {
            const result = await Share.share({ message: msg });
            if (result?.action === Share.dismissedAction) return;
          }
        }

        // Record one share only after the share action has completed.
        const d = await api(EP.reelShare(reel.id), {
          method: "POST",
          body: { share_type: type },
        });

        if (typeof d?.share_count === "number") {
          dispatch(
            patchReel({
              id: reel.id,
              fields: { share_count: d.share_count },
            }),
          );
        }

        if (type !== "direct") {
          Alert.alert("Reshared", "This reel has been reshared to your feed.");
        }
      } catch (e) {
        Alert.alert("Share failed", e?.message || "Please try again.");
      } finally {
        sharePending.current[reel.id] = false;
      }
    },
    [dispatch],
  );

  const handleRepost = useCallback(
    async (reel) => {
      if (!reel?.id) return;
      try {
        const d = await api(EP.reelRepost(reel.id), { method: "POST" });
        dispatch(
          patchReel({
            id: reel.id,
            fields: {
              is_reposted: !!d.is_reposted,
              repost_count: Number(d.repost_count || 0),
            },
          }),
        );
        Alert.alert(
          d.is_reposted ? "Reposted" : "Repost removed",
          d.message || "Your Repost status has been updated.",
        );
      } catch (e) {
        Alert.alert("Repost failed", e?.message || "Please try again.");
      }
    },
    [dispatch],
  );

  const handleDownload = useCallback(
    async (reel) => {
      if (!reel?.id || downloadingId !== null) return;

      setDownloadingId(reel.id);

      try {
        // 1. Start download
        const d = await api(EP.reelDownload(reel.id), {
          method: "POST",
        });

        if (!d?.success) {
          throw new Error(d?.detail || "Download request failed.");
        }

        dispatch(
          patchReel({
            id: reel.id,
            fields: {
              download_count: d.download_count ?? (reel.download_count || 0) + 1,
            },
          }),
        );

        let downloadUrl = d.download_url;
        let filename = d.filename || `utanexa-reel-${reel.id}.mp4`;

        // 2. Poll if watermark processing is pending
        if (d.status === "pending") {
          if (!d.download_id) {
            throw new Error("Download ID missing from server.");
          }

          Alert.alert(
            "Preparing download",
            "Your watermarked Reel is being prepared. Please wait.",
          );

          const maxAttempts = 60;
          let completed = false;

          for (let attempt = 0; attempt < maxAttempts; attempt++) {
            await new Promise((resolve) => setTimeout(resolve, 2000));

            const status = await api(EP.reelDownloadStatus(d.download_id));

            if (status.status === "completed" && status.download_url) {
              downloadUrl = status.download_url;
              filename = status.filename || filename;
              completed = true;
              break;
            }

            if (status.status === "failed") {
              throw new Error(status.error || "Watermark processing failed.");
            }
          }

          if (!completed) {
            throw new Error("Download is taking longer than expected. Please try again.");
          }
        }

        if (!downloadUrl) {
          throw new Error("Download URL not received from server.");
        }

        // 3. Web download
        if (Platform.OS === "web") {
          try {
            const response = await fetch(downloadUrl, {
              method: "GET",
              mode: "cors",
            });

            if (!response.ok) {
              throw new Error(`Video download failed: HTTP ${response.status}`);
            }

            const blob = await response.blob();

            if (!blob.size) {
              throw new Error("Downloaded video is empty.");
            }

            const blobUrl = window.URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = blobUrl;
            link.download = filename;

            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            setTimeout(() => {
              window.URL.revokeObjectURL(blobUrl);
            }, 3000);

            Alert.alert("Success", "Reel downloaded successfully!");
          } catch (error) {
            console.error("Web download error:", error);
            window.open(downloadUrl, "_blank", "noopener,noreferrer");

            Alert.alert(
              "Opening video",
              "Video opened in a new tab. Use the browser download option to save it.",
            );
          }

          return;
        }

        // 4. Native gallery download
        const permission = await MediaLibrary.requestPermissionsAsync();

        if (!permission.granted) {
          throw new Error("Please allow media library access to save the Reel.");
        }

        const directory = FileSystem.cacheDirectory || FileSystem.documentDirectory;

        const fileUri = `${directory}${filename}`;

        const result = await FileSystem.downloadAsync(downloadUrl, fileUri);

        if (result.status !== 200) {
          throw new Error(`Video download failed: HTTP ${result.status}`);
        }

        const asset = await MediaLibrary.createAssetAsync(result.uri);

        try {
          const album = await MediaLibrary.getAlbumAsync("UtaNexa");

          if (!album) {
            await MediaLibrary.createAlbumAsync("UtaNexa", asset, false);
          } else {
            await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
          }
        } catch (albumError) {}

        Alert.alert("Download successful", "Your Reel has been saved to your gallery.");
      } catch (error) {
        console.error("Reel download failed:", error);

        Alert.alert(
          "Download failed",
          error?.message || "Unable to download Reel. Please try again.",
        );
      } finally {
        setDownloadingId(null);
      }
    },
    [dispatch, downloadingId],
  );

  const openUser = useCallback(
    async (publicId, reel) => {
      if (!publicId) return;

      // Attribute a profile visit only when the viewer taps this Reel's creator.
      if (reel?.id && String(reel?.creator?.user_id) === String(publicId)) {
        (async () => {
          try {
            const token = await getSessionToken();
            await fetch(
              `${CPP_API}/api/reels/${encodeURIComponent(String(reel.id))}/profile-visit`,
              {
                method: "POST",
                headers: {
                  Accept: "application/json",
                  ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
              },
            );
          } catch (_) {
            // Analytics must never block profile navigation.
          }
        })();
      }

      if (String(publicId) === String(user?.user_id)) {
        navigation.navigate("Tabs", { screen: "Profile" });
      } else {
        navigation.navigate("UserProfile", { userId: publicId });
      }
    },
    [navigation, user?.user_id],
  );

  return {
    setLike,
    handleVideoTap,
    toggleFollow,
    toggleSave,
    handleShare,
    handleRepost,
    handleDownload,
    openUser,
    downloadingId,
    followRequestVersion,
    followPending,
  };
}
