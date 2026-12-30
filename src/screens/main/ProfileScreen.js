import { useCallback, useRef, useState } from "react";
import { Share, Alert } from "react-native";
import { useFocusEffect } from "@react-navigation/native";

import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";

import { MomentsAPI } from "../../api/moments";
import { renderProfile } from "./profileScreen/renderProfile";
import { useLoad } from "./profileScreen/useLoad";

export default function ProfileScreen({ navigation, route }) {
  const { user: me, signOut, patchUser } = useAuth();
  const [createSheetVisible, setCreateSheetVisible] = useState(false);

  const isMe =
    !!route.params?.me || (!!route.params?.userId && route.params?.userId === me?.user_id);
  const uid = isMe ? me?.user_id : route.params?.userId;

  const [p, setP] = useState(null);
  const [profileMomentGroup, setProfileMomentGroup] = useState(null);
  const [profileMomentViewer, setProfileMomentViewer] = useState(null);
  const [tab, setTab] = useState("reels");
  const [reels, setReels] = useState([]);
  const [saved, setSaved] = useState([]);
  const [reposts, setReposts] = useState([]);
  const [postItems, setPostItems] = useState([]);
  const thumbnailBackfillRequested = useRef(false);
  const loadedProfileKey = useRef(null);
  const profileRequestKey = useRef(null);

  const [err, setErr] = useState("");
  const [menu, setMenu] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tabLoading, setTabLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [following, setFollowing] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState("none");
  const [connectionBusy, setConnectionBusy] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [privacyUpdating, setPrivacyUpdating] = useState(false);

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    name: "",
    bio: "",
    website: "",
    instagram: "",
    social_link: "",
  });
  const [profileOpenKey, setProfileOpenKey] = useState(0);
  const [toast, setToast] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [listModal, setListModal] = useState({
    visible: false,
    title: "",
    users: [],
    loading: false,
  });

  const loadProfileMoments = useCallback(async () => {
    if (!uid) {
      setProfileMomentGroup(null);
      return;
    }
    try {
      const data = await MomentsAPI.storyRow();
      const group =
        (data?.groups || []).find((item) => String(item.user_id) === String(uid)) || null;
      setProfileMomentGroup(group);
    } catch (error) {
      console.warn("[Profile] Moment ring load failed:", error?.message || error);
      setProfileMomentGroup(null);
    }
  }, [uid]);

  useFocusEffect(
    useCallback(() => {
      loadProfileMoments();
      return () => {};
    }, [loadProfileMoments]),
  );

  const { load, u, stats, openEdit, posts, changePhoto, takePhoto, uploadCapturedPhoto, deletePhoto, togglePrivacy, saveProfile } = useLoad({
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
  });

  /* ── Send connection request ── */
  const sendConnectionRequest = async () => {
    if (
      !uid ||
      connectionBusy ||
      connectionStatus === "connected" ||
      connectionStatus === "pending_sent"
    )
      return;
    setConnectionBusy(true);
    setConnectionStatus("pending_sent");
    try {
      const d = await api(EP.connectionRequest, {
        method: "POST",
        body: { user_id: uid },
      });
      const nextStatus = d?.status || "pending_sent";
      setConnectionStatus(nextStatus);
      setIsConnected(nextStatus === "connected");
    } catch (e) {
      setConnectionStatus("none");
      Alert.alert("Request failed", e?.message || "Could not send connection request.");
    } finally {
      setConnectionBusy(false);
    }
  };

  /* ── Cancel outgoing connection request ── */
  const cancelConnectionRequest = async () => {
    if (!uid || connectionBusy || connectionStatus !== "pending_sent") return;
    setConnectionBusy(true);
    try {
      const result = await api(EP.connectionCancel, {
        method: "POST",
        body: { user_id: uid },
      });
      if (result?.status === "none") {
        setConnectionStatus("none");
        setIsConnected(false);
      }
    } catch (e) {
      Alert.alert("Cancel failed", e?.message || "Could not cancel connection request.");
    } finally {
      setConnectionBusy(false);
    }
  };

  /* ── Follow toggle ── */
  const toggleFollow = async () => {
    const next = !following;
    setFollowing(next);
    try {
      await api(next ? EP.follow : EP.unfollow, { method: "POST", body: { user_id: uid } });
      load(true);
    } catch (e) {
      setFollowing(!next);
      Alert.alert("Failed", e.message);
    }
  };

  const sharePro = () =>
    Share.share({ message: `Connect with ${u?.username || "me"} on UtaNexa (${u?.user_id})` });

  /* ── Open full-page follower / following / connected list ── */
  const openList = (type) => {
    navigation.navigate("Followers", {
      userId: uid,
      profileName: u?.username ? "@" + u.username : u?.name || "Profile",
      followerCount: stats.followers,
      followingCount: stats.following,
      connectedCount: stats.connected,
      initialTab: type,
    });
  };

  const handleFollowBack = async (user) => {
    try {
      await api(EP.follow, { method: "POST", body: { user_id: user.user_id } });
      setListModal((prev) => ({
        ...prev,
        users: prev.users.map((x) =>
          x.user_id === user.user_id ? { ...x, is_following: true } : x,
        ),
      }));
      load(true);
    } catch (e) {
      Alert.alert("Failed", e.message || "Could not follow");
    }
  };

  const handleUnfollow = async (user) => {
    try {
      await api(EP.unfollow, { method: "POST", body: { user_id: user.user_id } });
      setListModal((prev) => ({
        ...prev,
        users: prev.users.filter((x) => x.user_id !== user.user_id),
      }));
      load(true);
    } catch (e) {
      Alert.alert("Failed", e.message || "Could not unfollow");
    }
  };

  /* ── Reel tap → Profile Reels Viewer ── */
  const openReelInFeed = useCallback(
    (reel) => {
      if (!reel?.id) return;

      navigation.navigate("ReelDetails", { reel, isOwner: isMe, profileUser: u || {} });
      return;

      navigation.navigate("Tabs", {
        screen: "Reels",
        params: {
          reelId: reel.id,
          reel,
          _t: Date.now(),
        },
        merge: true,
      });
    },
    [navigation, tab, uid, reels, reposts, isMe, u],
  );

  /* ── Long-press → delete own reel ── */
  const askDeleteReel = (reel) => {
    if (reel?.user_id !== me?.id) return;
    setDeleteTarget(reel);
  };

  const executeDeleteReel = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api(EP.reelDelete(deleteTarget.id), { method: "DELETE" });
      setReels((l) => l.filter((r) => r.id !== deleteTarget.id));
      setSaved((l) => l.filter((r) => r.id !== deleteTarget.id));
      setDeleteTarget(null);
      setToast({ type: "success", msg: "Reel deleted!" });
      setTimeout(() => setToast(null), 1500);
      load(true);
    } catch (e) {
      setToast({ type: "error", msg: e.message || "Delete failed" });
      setTimeout(() => setToast(null), 3000);
    } finally {
      setDeleting(false);
    }
  };

  const handleCreatePick = (type) => {
    setCreateSheetVisible(false);
    if (type === "reel") navigation.navigate("ReelUpload");
    else if (type === "post")
      navigation.navigate("MomentCreate", { initialType: "image", publishAs: "post" });
    else if (type === "moment") navigation.navigate("MomentCreate", { initialType: "image" });
    else if (type === "edit-profile") openEdit();
  };

  const tabs = isMe ? ["reels", "reposts", "saved", "posts"] : ["reels", "reposts", "posts"];
  const grid =
    tab === "reels"
      ? reels
      : tab === "reposts"
        ? reposts
        : tab === "saved"
          ? saved
          : tab === "posts"
            ? posts
            : [];

  return renderProfile({
    isMe,
    setCreateSheetVisible,
    navigation,
    u,
    loading,
    err,
    load,
    profileMomentGroup,
    setProfileMomentViewer,
    p,
    profileOpenKey,
    following,
    connectionStatus,
    sendConnectionRequest,
    cancelConnectionRequest,
    openEdit,
    sharePro,
    toggleFollow,
    changePhoto,
    takePhoto,
    uploadCapturedPhoto,
    deletePhoto,
    isConnected,
    stats,
    openList,
    setTab,
    tabs,
    tab,
    grid,
    openReelInFeed,
    tabLoading,
    menu,
    setMenu,
    isPrivate,
    privacyUpdating,
    togglePrivacy,
    signOut,
    profileMomentViewer,
    me,
    loadProfileMoments,
    editing,
    setEditing,
    form,
    setForm,
    saving,
    saveProfile,
    listModal,
    setListModal,
    handleFollowBack,
    handleUnfollow,
    createSheetVisible,
    handleCreatePick,
    deleteTarget,
    deleting,
    setDeleteTarget,
    executeDeleteReel,
    toast,
  });
}
