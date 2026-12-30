import { useCallback, useEffect } from "react";
import { Alert, Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../../api/client";
import { EP } from "../../../api/endpoints";
import { feedApi } from "../../../api/feedClient";

export function useLoad({
  uid,
  setLoading,
  isMe,
  loadedProfileKey,
  profileRequestKey,
  setP,
  setErr,
  setIsPrivate,
  setIsConnected,
  setConnectionStatus,
  setFollowing,
  setTabLoading,
  tab,
  route,
  setPostItems,
  setReels,
  setSaved,
  setReposts,
  setTab,
  navigation,
  thumbnailBackfillRequested,
  setProfileOpenKey,
  p,
  me,
  setForm,
  setEditing,
  postItems,
  form,
  setSaving,
  patchUser,
  setToast,
  privacyUpdating,
  isPrivate,
  setPrivacyUpdating,
  setMenu,
}) {
  /* ── Load profile ── */
  const load = useCallback(
    async (force = false) => {
      if (!uid) {
        setLoading(false);
        return;
      }
      const profileKey = `${isMe ? "me" : "user"}:${uid}`;
      if (!force && loadedProfileKey.current === profileKey) return;
      if (profileRequestKey.current === profileKey) return;
      profileRequestKey.current = profileKey;
      // Keep the existing profile visible during background refreshes.
      setLoading(loadedProfileKey.current !== profileKey);
      try {
        const d = await api(isMe ? EP.myProfile : EP.profile(uid));
        const profileUser = d?.user || d;
        const normalizedProfile = {
          ...d,
          user: profileUser,
          stats: d?.stats || {
            followers: d?.followers_count ?? profileUser?.followers_count ?? 0,
            following: d?.following_count ?? profileUser?.following_count ?? 0,
            connected: d?.connected_count ?? profileUser?.connected_count ?? 0,
            posts: d?.posts_count ?? profileUser?.posts_count ?? 0,
          },
          content: Array.isArray(d?.content) ? d.content : [],
        };
        setP(normalizedProfile);
        loadedProfileKey.current = profileKey;
        setErr("");
        setIsPrivate(!!profileUser?.is_private);

        // Read request state from backend so it survives leaving and reopening this profile.
        let backendRequestStatus = "none";
        if (!isMe) {
          try {
            const statusData = await api(EP.connectionStatus(uid));
            backendRequestStatus = statusData?.status || "none";
          } catch (statusError) {
            console.warn(
              "[Profile] Could not load connection request status:",
              statusError?.message,
            );
            backendRequestStatus =
              d?.request_sent || profileUser?.request_sent
                ? "pending_sent"
                : d?.request_received || profileUser?.request_received
                  ? "pending_received"
                  : "none";
          }
        }

        // Accepted Connections list remains the source of truth for Message access.
        let isInConnectedList = false;
        if (!isMe) {
          try {
            const connectionsData = await api(EP.connections);
            const connectedUsers = Array.isArray(connectionsData?.users)
              ? connectionsData.users
              : Array.isArray(connectionsData?.connections)
                ? connectionsData.connections
                : [];
            isInConnectedList = connectedUsers.some(
              (person) => String(person?.user_id ?? person?.id ?? "") === String(uid),
            );
          } catch (connectionError) {
            console.warn("[Profile] Could not verify connected list:", connectionError?.message);
          }
        }

        const profileStatus = isInConnectedList ? "connected" : backendRequestStatus;
        setIsConnected(isMe ? true : isInConnectedList);
        setConnectionStatus(isMe ? "self" : profileStatus);

        if (!isMe) {
          try {
            const f = await api(EP.followStatus(uid));
            setFollowing(!!f.is_following);
          } catch {
            setFollowing(false);
          }
        }
      } catch (e) {
        setErr(e.message || "Failed to load profile");
      } finally {
        if (profileRequestKey.current === profileKey) profileRequestKey.current = null;
        setLoading(false);
      }
    },
    [uid, isMe],
  );

  const loadTab = useCallback(async () => {
    if (!uid) return;

    setTabLoading(true);
    const uploadedReel = tab === "reels" && isMe ? route.params?.uploadedReel : null;

    try {
      if (tab === "posts") {
        const d = await api(isMe ? EP.postsMine : EP.postsUser(uid));
        setPostItems(d.posts || []);
      } else if (tab === "reels") {
        if (uploadedReel?.id) {
          setReels((current) => [
            uploadedReel,
            ...current.filter((item) => item?.id !== uploadedReel.id),
          ]);
        }
        const d = await feedApi.profile(uid, { isMe, fresh: !!route.params?.reelUploadedAt });
        const serverReels = d.reels || [];
        setReels(
          uploadedReel?.id && !serverReels.some((item) => item?.id === uploadedReel.id)
            ? [uploadedReel, ...serverReels]
            : serverReels,
        );
      } else if (tab === "saved" && isMe) {
        const d = await api(EP.reelsSaved); // saved = FastAPI (no C++)
        setSaved(d.reels || []);
      } else if (tab === "reposts") {
        const d = await feedApi.reposts(uid); // ← CHANGED
        setReposts(d.reposts || []);
      }
    } catch {
      if (tab === "reels") setReels(uploadedReel?.id ? [uploadedReel] : []);
      else if (tab === "saved") setSaved([]);
      else if (tab === "reposts") setReposts([]);
      else if (tab === "posts") setPostItems([]);
    } finally {
      setTabLoading(false);
    }
  }, [uid, tab, isMe, route.params?.reelUploadedAt, route.params?.uploadedReel]);

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {};
    }, [load]),
  );

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  useEffect(() => {
    if (route.params?.openPostsTab) {
      setTab("posts");
      navigation.setParams({ openPostsTab: undefined });
    }
  }, [route.params?.openPostsTab, navigation]);

  useEffect(() => {
    if (!isMe || thumbnailBackfillRequested.current) return;
    thumbnailBackfillRequested.current = true;
    api("/api/reels/me/thumbnails/backfill", { method: "POST" }).catch((error) => {
      console.warn("[Profile] Thumbnail backfill request failed:", error?.message || error);
    });
  }, [isMe]);

  useFocusEffect(
    useCallback(() => {
      setProfileOpenKey((prev) => prev + 1);
    }, []),
  );

  /* ── Edit profile ── */
  const openEdit = useCallback(() => {
    const x = p?.user || me || {};
    setForm({
      name: x.name || "",
      bio: x.bio || "",
      website: x.website || "",
      instagram: x.instagram || "",
      social_link: x.social_link || "",
      gender: x.gender || "",
      account_type: x.account_type || "Personal",
      district: x.district || "",
      state: x.state || "",
      country: x.country || "India",
      phone_number: x.phone_number || "",
      contact_email: x.contact_email || x.email || "",
      whatsapp_number: x.whatsapp_number || "",
      business_address: x.business_address || "",
    });
    setEditing(true);
  }, [p, me]);

  useEffect(() => {
    if (isMe && route.params?.edit && p) {
      openEdit();
      navigation.setParams({ edit: undefined });
    }
  }, [route.params?.edit, p, isMe, openEdit, navigation]);

  const u = p?.user;
  const stats = {
    followers: p?.stats?.followers ?? 0,
    following: p?.stats?.following ?? 0,
    connected: p?.stats?.connected ?? 0,
    posts: p?.stats?.posts ?? 0,
  };
  const posts = postItems.length ? postItems : (p?.content || []).filter((x) => x.media_url);

  /* ── Save profile ── */
  const saveProfile = async () => {
    if (!form.name.trim()) {
      const msg = "Please enter your name.";
      if (Platform.OS === "web") window.alert(msg);
      else Alert.alert("Name required", msg);
      return;
    }
    setSaving(true);
    try {
      const d = await api(EP.myProfile, {
        method: "PUT",
        body: { ...form, name: form.name.trim() },
      });
      patchUser?.({
        name: d.user.name,
        gender: d?.user?.gender ?? form.gender,
        account_type: d?.user?.account_type ?? form.account_type ?? "Personal",
      });
      setEditing(false);
      setToast({ type: "success", msg: "Profile updated!" });
      setTimeout(() => setToast(null), 1500);
      await load(true);
    } catch (e) {
      const msg = e.message || "Could not save";
      if (Platform.OS === "web") window.alert(msg);
      else Alert.alert("Could not save", msg);
    } finally {
      setSaving(false);
    }
  };

  /* ── Delete profile photo ── */
  const deletePhoto = async () => {
    if (!isMe) throw new Error("You can only delete your own profile picture.");
    if (!p?.user?.profile_photo && !u?.profile_photo) return;
    const d = await api(EP.myPhoto, { method: "DELETE" });
    patchUser?.({ profile_photo: null });
    setP((prev) =>
      prev
        ? { ...prev, user: { ...(prev.user || {}), profile_photo: null } }
        : prev,
    );
    setToast({ type: "success", msg: "Profile picture removed." });
    setTimeout(() => setToast(null), 1800);
    await load(true);
    return d;
  };

  /* ── Upload a photo captured by the custom square camera ── */
  const uploadCapturedPhoto = async (a) => {
    if (!a?.uri) return;
    try {
      const filename = a.name || "profile-photo.jpg";
      const mimeType = a.mimeType || a.type || "image/jpeg";
      const fd = new FormData();
      if (Platform.OS === "web") {
        const resp = await fetch(a.uri);
        const blob = await resp.blob();
        fd.append("photo", new File([blob], filename, { type: mimeType }), filename);
      } else {
        fd.append("photo", { uri: a.uri, name: filename, type: mimeType });
      }
      const d = await api(EP.myPhoto, { method: "POST", form: fd });
      patchUser?.({ profile_photo: d.profile_photo });
      await load(true);
      setToast({ type: "success", msg: "Photo updated!" });
      setTimeout(() => setToast(null), 1500);
    } catch (e) {
      Alert.alert("Upload failed", e.message || "Please try again.");
    }
  };

  /* ── Take profile photo ── */
  const takePhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Permission needed", "Allow camera access to take a profile picture.");
        return;
      }

      const r = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (r.canceled) return;

      const a = r.assets[0];
      const ext = (a.uri.split("?")[0].split(".").pop() || "jpg").toLowerCase();
      const filename =
        a.fileName && /\\.\\w+$/.test(a.fileName) ? a.fileName : `photo_${Date.now()}.${ext}`;
      const mimeType =
        a.mimeType && a.mimeType.startsWith("image/")
          ? a.mimeType
          : ext === "png"
            ? "image/png"
            : "image/jpeg";

      const fd = new FormData();
      if (Platform.OS === "web") {
        let blob;
        if (a.file) blob = a.file;
        else {
          const resp = await fetch(a.uri);
          blob = await resp.blob();
        }
        fd.append("photo", new File([blob], filename, { type: mimeType }), filename);
      } else {
        fd.append("photo", { uri: a.uri, name: filename, type: mimeType });
      }

      const d = await api(EP.myPhoto, { method: "POST", form: fd });
      patchUser?.({ profile_photo: d.profile_photo });
      await load(true);
      setToast({ type: "success", msg: "Photo updated!" });
      setTimeout(() => setToast(null), 1500);
    } catch (e) {
      Alert.alert("Camera upload failed", e.message || "Please try again.");
    }
  };

  /* ── Privacy toggle ── */
  const togglePrivacy = async () => {
    if (privacyUpdating) return;
    const nextPrivacy = !isPrivate;
    setPrivacyUpdating(true);
    try {
      const d = await api(EP.profilePrivacy, { method: "PUT", body: { is_private: nextPrivacy } });
      const updated =
        typeof d?.is_private === "boolean"
          ? d.is_private
          : typeof d?.user?.is_private === "boolean"
            ? d.user.is_private
            : nextPrivacy;
      setIsPrivate(updated);
      setP((prev) =>
        prev
          ? {
              ...prev,
              is_private: updated,
              user: { ...(prev.user || {}), is_private: updated },
            }
          : prev,
      );
      setMenu(false);
      setToast({
        type: "success",
        msg: updated ? "Profile is now private" : "Profile is now public",
      });
      setTimeout(() => setToast(null), 2000);
    } catch (e) {
      const msg = e.message || "Could not update privacy";
      if (Platform.OS === "web") window.alert(msg);
      else Alert.alert("Privacy update failed", msg);
    } finally {
      setPrivacyUpdating(false);
    }
  };

  /* ── Change photo ── */
  const changePhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return Alert.alert("Permission needed", "Allow photo library access.");

      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (r.canceled) return;

      const a = r.assets[0];
      const ext = (a.uri.split("?")[0].split(".").pop() || "jpg").toLowerCase();
      const filename =
        a.fileName && /\.\w+$/.test(a.fileName) ? a.fileName : `photo_${Date.now()}.${ext}`;
      const mimeType =
        a.mimeType && a.mimeType.startsWith("image/")
          ? a.mimeType
          : ext === "png"
            ? "image/png"
            : "image/jpeg";

      const fd = new FormData();
      if (Platform.OS === "web") {
        let blob;
        if (a.file) blob = a.file;
        else {
          const resp = await fetch(a.uri);
          blob = await resp.blob();
        }
        fd.append("photo", new File([blob], filename, { type: mimeType }), filename);
      } else {
        fd.append("photo", { uri: a.uri, name: filename, type: mimeType });
      }

      const d = await api(EP.myPhoto, { method: "POST", form: fd });
      patchUser?.({ profile_photo: d.profile_photo });
      await load(true);
      setToast({ type: "success", msg: "Photo updated!" });
      setTimeout(() => setToast(null), 1500);
    } catch (e) {
      Alert.alert("Upload failed", e.message || "Please try again.");
    }
  };

  return { load, u, stats, openEdit, posts, changePhoto, takePhoto, uploadCapturedPhoto, deletePhoto, togglePrivacy, saveProfile };
}
