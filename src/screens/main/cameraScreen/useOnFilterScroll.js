import { useEffect } from "react";
import { Alert, Platform, AppState } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as MediaLibrary from "expo-media-library";
import { FILTERS } from "./helpers";

export function useOnFilterScroll({
  ITEM,
  setFilterId,
  scrollToFilter,
  activeIndex,
  carouselWidth,
  captured,
  isLandscape,
  setRecentGalleryPhoto,
  webStreamRef,
  flashOn,
  facing,
  cameraPermission,
  setWebCameraPermission,
  setWebCameraError,
  cameraOn,
  webVideoRef,
  setSelectedPostAsset,
  setSelectedPostAssets,
  setMultiSelect,
  setPostGalleryOpen,
  setGalleryLoading,
  setGalleryAssets,
  setGalleryHasNextPage,
  setGalleryEndCursor,
  galleryHasNextPage,
  galleryEndCursor,
  galleryLoadingMore,
  setGalleryLoadingMore,
  multiSelect,
  activeFilter,
  setCaptured,
  setCapturedType,
  cameraRef,
  webChunksRef,
  webRecorderRef,
  setRecording,
  micPermission,
  requestMicPermission,
  mode,
  recording,
}) {
  const onFilterScroll = (event) => {
    const x = event.nativeEvent.contentOffset.x;
    const index = Math.min(FILTERS.length - 1, Math.max(0, Math.round(x / ITEM)));
    const next = FILTERS[index].id;
    setFilterId((current) => (current === next ? current : next));
  };

  const snapFilterScroll = (event) => {
    const x = event.nativeEvent.contentOffset.x;
    const index = Math.min(FILTERS.length - 1, Math.max(0, Math.round(x / ITEM)));
    if (Math.abs(x - index * ITEM) > 1) scrollToFilter(index);
  };

  // Re-centre the carousel when size / orientation changes
  useEffect(() => {
    const id = setTimeout(() => scrollToFilter(activeIndex, false), 0);
    return () => clearTimeout(id);
  }, [carouselWidth, captured, ITEM, isLandscape]);

  // Recent gallery photo
  useEffect(() => {
    if (Platform.OS === "web") {
      try {
        const savedPhoto = window.localStorage.getItem("utanexa_camera_recent_photo");
        if (savedPhoto) setRecentGalleryPhoto(savedPhoto);
      } catch (_) {}
      return;
    }
    let active = true;
    const loadRecentGalleryPhoto = async () => {
      try {
        const permission = await MediaLibrary.getPermissionsAsync();
        if (!permission.granted || !active) return;
        const result = await MediaLibrary.getAssetsAsync({
          first: 1,
          mediaType: MediaLibrary.MediaType.photo,
          sortBy: [[MediaLibrary.SortBy.creationTime, false]],
        });
        if (active) setRecentGalleryPhoto(result.assets?.[0]?.uri || null);
      } catch (_) {}
    };
    loadRecentGalleryPhoto();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") loadRecentGalleryPhoto();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  // Torch on web
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const track = webStreamRef.current?.getVideoTracks?.()[0];
    if (!track?.applyConstraints) return;
    track.applyConstraints({ advanced: [{ torch: flashOn && facing === "back" }] }).catch(() => {});
  }, [flashOn, facing]);

  // Browser camera stream – supports front/back switching
  useEffect(() => {
    if (
      Platform.OS !== "web" ||
      !cameraPermission?.granted ||
      captured ||
      !cameraOn
    ) {
      if (Platform.OS === "web" && webStreamRef.current) {
        webStreamRef.current.getTracks().forEach((track) => track.stop());
        webStreamRef.current = null;

        if (webVideoRef.current) {
          webVideoRef.current.srcObject = null;
        }
      }
      return;
    }

    let cancelled = false;

    const startBrowserCamera = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("This browser does not support camera access.");
        }

        // Stop previous camera before switching
        if (webStreamRef.current) {
          webStreamRef.current.getTracks().forEach((track) => track.stop());
          webStreamRef.current = null;
        }

        if (webVideoRef.current) {
          webVideoRef.current.srcObject = null;
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        const cameras = devices.filter(
          (device) => device.kind === "videoinput"
        );

        const wanted =
          facing === "front"
            ? /(front|user|selfie|facetime)/i
            : /(back|rear|environment|world)/i;

        const matchingCamera = cameras.find(
          (device) => device.label && wanted.test(device.label)
        );

        // Prefer matching physical camera, otherwise use ideal facing mode.
        const videoConstraints = matchingCamera
          ? { deviceId: { exact: matchingCamera.deviceId } }
          : {
              facingMode: {
                ideal: facing === "front" ? "user" : "environment",
              },
            };

        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        webStreamRef.current = stream;

        if (webVideoRef.current) {
          webVideoRef.current.srcObject = stream;
          await webVideoRef.current.play();
        }
      } catch (error) {
        if (!cancelled) {
          console.error("[UtaNexa Camera] Browser camera initialization failed:", error);
          setWebCameraError?.(error?.message || "Could not start the camera.");
          setWebCameraPermission?.({ granted: false, canAskAgain: true });
        }
      }
    };

    startBrowserCamera();

    return () => {
      cancelled = true;

      if (webStreamRef.current) {
        webStreamRef.current.getTracks().forEach((track) => track.stop());
        webStreamRef.current = null;
      }
    };
  }, [facing, cameraPermission?.granted, captured, cameraOn]);


  // ─── Gallery helpers ───────────────────────────────────────────────
  const openPostGallery = async () => {
    setSelectedPostAsset(null);
    setSelectedPostAssets([]);
    setMultiSelect(false);
    setPostGalleryOpen(true);

    if (Platform.OS === "web") {
      setGalleryLoading(true);
      try {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsMultipleSelection: true,
          quality: 0.9,
        });
        if (!result.canceled && result.assets?.length) {
          setGalleryAssets(result.assets);
          setSelectedPostAsset(result.assets[0]);
          setSelectedPostAssets([result.assets[0]]);
        } else {
          setPostGalleryOpen(false);
        }
      } catch (error) {
        Alert.alert("Gallery unavailable", error?.message || "Please try again.");
        setPostGalleryOpen(false);
      } finally {
        setGalleryLoading(false);
      }
      return;
    }

    setGalleryLoading(true);
    try {
      const permission = await MediaLibrary.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Gallery permission", "Allow photo access to choose a post.");
        setPostGalleryOpen(false);
        return;
      }
      const result = await MediaLibrary.getAssetsAsync({
        first: 100,
        mediaType: MediaLibrary.MediaType.photo,
        sortBy: [[MediaLibrary.SortBy.creationTime, false]],
      });
      setGalleryAssets(result.assets || []);
      setGalleryHasNextPage(!!result.hasNextPage);
      setGalleryEndCursor(result.endCursor || null);
      if (result.assets?.[0]) {
        setSelectedPostAsset(result.assets[0]);
        setSelectedPostAssets([result.assets[0]]);
      }
    } catch (error) {
      Alert.alert("Gallery unavailable", error?.message || "Please try again.");
      setPostGalleryOpen(false);
    } finally {
      setGalleryLoading(false);
    }
  };

  const loadMorePostGalleryAssets = async () => {
    if (Platform.OS === "web" || !galleryHasNextPage || !galleryEndCursor || galleryLoadingMore)
      return;
    setGalleryLoadingMore(true);
    try {
      const result = await MediaLibrary.getAssetsAsync({
        first: 100,
        after: galleryEndCursor,
        mediaType: MediaLibrary.MediaType.photo,
        sortBy: [[MediaLibrary.SortBy.creationTime, false]],
      });
      setGalleryAssets((current) => {
        const known = new Set(current.map((item) => item.id || item.uri));
        return [
          ...current,
          ...(result.assets || []).filter((item) => !known.has(item.id || item.uri)),
        ];
      });
      setGalleryHasNextPage(!!result.hasNextPage);
      setGalleryEndCursor(result.endCursor || null);
    } catch (error) {
      Alert.alert("Gallery", error?.message || "Could not load more photos.");
    } finally {
      setGalleryLoadingMore(false);
    }
  };

  const togglePostAsset = (asset) => {
    setSelectedPostAsset(asset);
    if (multiSelect) {
      setSelectedPostAssets((current) => {
        const exists = current.some((item) => item.id === asset.id || item.uri === asset.uri);
        return exists
          ? current.filter((item) => item.id !== asset.id && item.uri !== asset.uri)
          : [...current, asset];
      });
    } else {
      setSelectedPostAssets([asset]);
    }
  };

  // ─── Capture helpers ───────────────────────────────────────────────
  const takePhoto = async () => {
    try {
      if (Platform.OS === "web") {
        const video = webVideoRef.current;
        if (!video || !video.videoWidth) throw new Error("Camera is not ready yet.");
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        ctx.filter = activeFilter.css;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const photoUri = canvas.toDataURL("image/jpeg", 0.9);
        setCaptured({ uri: photoUri });
        setCapturedType("image");
        return;
      }
      const photo = await cameraRef.current?.takePictureAsync({ quality: 0.9 });
      if (photo?.uri) {
        setCaptured(photo);
        setCapturedType("image");
      }
    } catch (error) {
      Alert.alert("Camera error", error?.message || "Could not take photo.");
    }
  };

  const startVideo = async () => {
    try {
      if (Platform.OS === "web") {
        const stream = webStreamRef.current;
        if (!stream) throw new Error("Camera is not ready yet.");
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recordingStream = new MediaStream([
          ...stream.getVideoTracks(),
          ...audioStream.getAudioTracks(),
        ]);
        const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
          ? "video/webm;codecs=vp8,opus"
          : "video/webm";
        const recorder = new MediaRecorder(recordingStream, { mimeType });
        webChunksRef.current = [];
        recorder.ondataavailable = (event) => {
          if (event.data?.size) webChunksRef.current.push(event.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(webChunksRef.current, { type: mimeType });
          setCaptured({
            uri: URL.createObjectURL(blob),
            mimeType,
            fileName: "utanexa-camera-video.webm",
          });
          setCapturedType("video");
          audioStream.getTracks().forEach((t) => t.stop());
        };
        webRecorderRef.current = recorder;
        recorder.start();
        setRecording(true);
        return;
      }

      if (!micPermission?.granted) {
        const permission = await requestMicPermission();
        if (!permission.granted) {
          Alert.alert(
            "Microphone permission",
            "Allow microphone access to record video with sound.",
          );
          return;
        }
      }
      setRecording(true);
      const video = await cameraRef.current?.recordAsync({ maxDuration: 300 });
      if (video?.uri) {
        setCaptured({ ...video, type: "video", duration: 0 });
        setCapturedType("video");
      }
    } catch (error) {
      Alert.alert("Video error", error?.message || "Could not record video.");
    } finally {
      // On web the recorder keeps running after startVideo returns,
      // so only reset here for native (web is reset in stopVideo)
      if (Platform.OS !== "web") setRecording(false);
    }
  };

  const stopVideo = () => {
    if (Platform.OS === "web") {
      if (webRecorderRef.current?.state === "recording") webRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    cameraRef.current?.stopRecording();
  };

  const handleShutter = () => {
    if (mode === "photo") takePhoto();
    else if (recording) stopVideo();
    else startVideo();
  };

  return {
    loadMorePostGalleryAssets,
    togglePostAsset,
    onFilterScroll,
    snapFilterScroll,
    handleShutter,
    openPostGallery,
  };
}
