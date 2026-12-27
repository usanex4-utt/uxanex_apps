import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View, Text, Pressable, ScrollView, Modal, Share, Alert, Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect } from "@react-navigation/native";

import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";

import { ProfileHero, ProfileStats } from "../../components/profile/ProfileHero";
import ProfileGrid from "../../components/profile/ProfileGrid";
import ProfileSkeleton from "../../components/profile/ProfileSkeleton";
import EditProfileModal from "../../components/profile/EditProfileModal";
import { MenuItem } from "../../components/profile/ProfileMenu";
import UserListModal from "../../components/profile/UserListModal";
import ConfirmDialog from "../../components/moments/ConfirmDialog";
import CreateSheet from "../../components/CreateSheet";

import { feedApi } from "../../api/feedClient";
import { MomentsAPI } from "../../api/moments";
import MomentViewer from "../../components/moments/MomentViewer";

export default function ProfileScreen({ navigation, route }) {
  const { user: me, signOut, patchUser } = useAuth();
  const [createSheetVisible, setCreateSheetVisible] = useState(false);

  const isMe =
    !!route.params?.me ||
    (!!route.params?.userId && route.params?.userId === me?.user_id);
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
    name: "", bio: "", website: "", instagram: "", social_link: "",
  });
  const [profileOpenKey, setProfileOpenKey] = useState(0);
  const [toast, setToast] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [listModal, setListModal] = useState({
    visible: false, title: "", users: [], loading: false,
  });

  const loadProfileMoments = useCallback(async () => {
    if (!uid) { setProfileMomentGroup(null); return; }
    try {
      const data = await MomentsAPI.storyRow();
      const group = (data?.groups || []).find((item) => String(item.user_id) === String(uid)) || null;
      setProfileMomentGroup(group);
    } catch (error) {
      console.warn("[Profile] Moment ring load failed:", error?.message || error);
      setProfileMomentGroup(null);
    }
  }, [uid]);

  useFocusEffect(useCallback(() => { loadProfileMoments(); return () => {}; }, [loadProfileMoments]));

  /* ── Load profile ── */
  const load = useCallback(async (force = false) => {
    if (!uid) { setLoading(false); return; }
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
          console.warn("[Profile] Could not load connection request status:", statusError?.message);
          backendRequestStatus =
            (d?.request_sent || profileUser?.request_sent) ? "pending_sent" :
            (d?.request_received || profileUser?.request_received) ? "pending_received" : "none";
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
          isInConnectedList = connectedUsers.some((person) =>
            String(person?.user_id ?? person?.id ?? "") === String(uid)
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
        } catch { setFollowing(false); }
      }
    } catch (e) {
      setErr(e.message || "Failed to load profile");
    } finally {
      if (profileRequestKey.current === profileKey) profileRequestKey.current = null;
      setLoading(false);
    }
  }, [uid, isMe]);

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
          : serverReels
      );
    } else if (tab === "saved" && isMe) {
      const d = await api(EP.reelsSaved);               // saved = FastAPI (no C++)
      setSaved(d.reels || []);
    } else if (tab === "reposts") {
      const d = await feedApi.reposts(uid);             // ← CHANGED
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
  }, [load])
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
    useCallback(() => { setProfileOpenKey((prev) => prev + 1); }, [])
  );

  /* ── Edit profile ── */
  const openEdit = useCallback(() => {
    const x = p?.user || me || {};
    setForm({
      name: x.name || "", bio: x.bio || "", website: x.website || "",
      instagram: x.instagram || "", social_link: x.social_link || "",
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
      const d = await api(EP.myProfile, { method: "PUT", body: { ...form, name: form.name.trim() } });
      patchUser?.({ name: d.user.name });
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

  /* ── Privacy toggle ── */
  const togglePrivacy = async () => {
    if (privacyUpdating) return;
    const nextPrivacy = !isPrivate;
    setPrivacyUpdating(true);
    try {
      const d = await api(EP.profilePrivacy, { method: "PUT", body: { is_private: nextPrivacy } });
      const updated =
        typeof d?.is_private === "boolean" ? d.is_private :
        typeof d?.user?.is_private === "boolean" ? d.user.is_private : nextPrivacy;
      setIsPrivate(updated);
      setP((prev) => prev ? {
        ...prev, is_private: updated,
        user: { ...(prev.user || {}), is_private: updated },
      } : prev);
      setMenu(false);
      setToast({ type: "success", msg: updated ? "Profile is now private" : "Profile is now public" });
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
        allowsEditing: true, aspect: [1, 1], quality: 0.85,
      });
      if (r.canceled) return;

      const a = r.assets[0];
      const ext = ((a.uri.split("?")[0].split(".").pop()) || "jpg").toLowerCase();
      const filename = a.fileName && /\.\w+$/.test(a.fileName) ? a.fileName : `photo_${Date.now()}.${ext}`;
      const mimeType = a.mimeType && a.mimeType.startsWith("image/") ? a.mimeType : ext === "png" ? "image/png" : "image/jpeg";

      const fd = new FormData();
      if (Platform.OS === "web") {
        let blob;
        if (a.file) blob = a.file;
        else { const resp = await fetch(a.uri); blob = await resp.blob(); }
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

  /* ── Send connection request ── */
  const sendConnectionRequest = async () => {
    if (!uid || connectionBusy || connectionStatus === "connected" || connectionStatus === "pending_sent") return;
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
      profileName: u?.username ? "@" + u.username : (u?.name || "Profile"),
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
        users: prev.users.map((x) => x.user_id === user.user_id ? { ...x, is_following: true } : x),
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
const openReelInFeed = useCallback((reel) => {
  if (!reel?.id) return;

  const reelSequence = Array.isArray(grid) ? grid : [reel];
  const startReelIndex = Math.max(0, reelSequence.findIndex((item) => String(item?.id) === String(reel.id)));
  navigation.navigate("ReelDetails", { reel, reels: reelSequence, startReelIndex, isOwner: isMe, profileUser: u || {} });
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
}, [navigation, tab, uid, reels, reposts, isMe, u]);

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
    else if (type === "post") navigation.navigate("MomentCreate", { initialType: "image", publishAs: "post" });
    else if (type === "moment") navigation.navigate("MomentCreate", { initialType: "image" });
    else if (type === "edit-profile") openEdit();
  };

  const tabs = isMe
   ? ["reels", "reposts", "saved", "posts"]
   : ["reels", "reposts", "posts"];
  const grid =
   tab === "reels" ? reels :
   tab === "reposts" ? reposts :
   tab === "saved" ? saved :
   tab === "posts" ? posts : [];

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={["top"]}>
      {/* Header */}
      <View className="h-16 flex-row items-center justify-between px-4">
        {isMe ? (
          <Pressable
            onPress={() => setCreateSheetVisible(true)}
            className="w-10 h-10 rounded-full bg-[#1685ff] items-center justify-center active:opacity-80"
          >
            <Ionicons name="add" size={24} color="#fff" />
          </Pressable>
        ) : (
          <Pressable
            onPress={() => navigation.goBack()}
            className="w-10 h-10 rounded-full bg-white/6 border border-white/10 items-center justify-center active:opacity-70"
          >
            <Ionicons name="chevron-back" size={22} color="#fff" />
          </Pressable>
        )}

        <Text className="flex-1 text-center text-white text-[17px] font-extrabold" numberOfLines={1}>
          {u ? (u.username ? `@${u.username}` : u.name) : "Profile"}
        </Text>

        <Pressable
          onPress={() => navigation.navigate("Settings")}
          hitSlop={10}
          className="w-10 h-10 rounded-full bg-white/6 border border-white/10 items-center justify-center active:opacity-70"
        >
          <Ionicons name="ellipsis-vertical" size={20} color="#fff" />
        </Pressable>
      </View>

      {loading ? (
        <ProfileSkeleton />
      ) : err ? (
        <View className="m-6 p-8 rounded-[28px] border border-white/10 bg-[#0a1424] items-center">
          <View className="w-16 h-16 rounded-full bg-danger/10 items-center justify-center mb-4">
            <Ionicons name="lock-closed-outline" size={28} color="#ff6b6b" />
          </View>
          <Text className="text-white text-lg font-extrabold mb-2">Unable to open profile</Text>
          <Text className="text-[#71809a] text-[13px] mb-5 text-center leading-5">{err}</Text>
          <Pressable
            onPress={() => (isMe ? load() : navigation.goBack())}
            className="h-11 px-6 rounded-full bg-[#1685ff] items-center justify-center active:opacity-80"
          >
            <Text className="text-white font-bold text-[14px]">{isMe ? "Retry" : "Go back"}</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerClassName="pb-24" showsVerticalScrollIndicator={false}>
          <ProfileHero
            u={u}
            momentGroup={profileMomentGroup}
            onMomentPress={() => {
              if (!profileMomentGroup?.moments?.length) return;
              const firstUnviewed = profileMomentGroup.moments.findIndex((moment) => !moment.viewed);
              setProfileMomentViewer({
                moments: profileMomentGroup.moments,
                index: Math.max(0, firstUnviewed),
                owner: {
                  user_id: profileMomentGroup.user_id,
                  name: profileMomentGroup.name,
                  username: profileMomentGroup.username,
                  profile_photo: profileMomentGroup.profile_photo,
                },
              });
            }}
            showAiSpirit={isMe || !!p?.ai_spirit_available}
            onOpenAiSpirit={() =>
              navigation.navigate("AiSpirit", {
                ownerId: u?.id ?? u?.user_id,
                ownerName: u?.name || u?.username,
                isOwner: isMe,
              })
            }
            animationKey={profileOpenKey}
            isMe={isMe}
            isFollowedBy={u?.is_followed_by}
            following={following}
            connectionStatus={connectionStatus}
            onConnect={sendConnectionRequest}
            onCancel={cancelConnectionRequest}
            onEdit={openEdit}
            onShare={sharePro}
            onAnalysis={() => navigation.navigate("ReelAnalysis")}
            onFollow={toggleFollow}
            onChangePhoto={changePhoto}
            onMessage={() => {
              if (isMe) return;
              if (!isConnected) {
                const msg = "Connect with this person first to send a message.";
                if (Platform.OS === "web") window.alert(msg);
                else Alert.alert("Not connected", msg);
                return;
              }
              const targetUserId = u?.user_id ?? u?.id;
              if (!targetUserId) return;
              // Pass the complete profile user so ChatScreen has both the
              // public user id and DB id needed for history and realtime chat.
              navigation.navigate("Chat", {
                user: {
                  ...u,
                  user_id: String(targetUserId),
                },
                user_id: String(targetUserId),
              });
            }}
          />

          <ProfileStats
            stats={stats}
            onPressFollowers={() => openList("Followers")}
            onPressFollowing={() => openList("Following")}
            onPressConnected={() => openList("Connected")}
            onPressPosts={() => setTab("posts")}
          />

          <ProfileGrid
            tabs={tabs}
            tab={tab}
            setTab={setTab}
            grid={grid}
            setPlayer={openReelInFeed}
            onPressPost={(post) => navigation.navigate("PostDetails", { post })}
            loading={tabLoading}
          />
        </ScrollView>
      )}

      {/* Three-dot menu */}
      <Modal visible={menu} transparent animationType="slide" onRequestClose={() => setMenu(false)}>
        <Pressable className="flex-1 bg-black/65 justify-end" onPress={() => setMenu(false)}>
          <Pressable className="bg-[#0b1424] rounded-t-3xl p-4 pb-8 border-t border-white/10" onPress={() => {}}>
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-white text-lg font-extrabold">Profile options</Text>
              <Pressable onPress={() => setMenu(false)} className="w-9 h-9 rounded-full bg-white/10 items-center justify-center">
                <Ionicons name="close" size={20} color="#fff" />
              </Pressable>
            </View>

            {isMe && (
              <MenuItem
                icon={isPrivate ? "globe-outline" : "lock-closed-outline"}
                label={privacyUpdating ? "Updating privacy..." : isPrivate ? "Make profile public" : "Make profile private"}
                onPress={togglePrivacy}
              />
            )}

            {isMe && (
              <View className="flex-row items-center px-3 py-2 mb-2">
                <Ionicons name={isPrivate ? "lock-closed" : "globe-outline"} size={15} color={isPrivate ? "#fbbf24" : "#22c55e"} />
                <Text className="text-[#9baac0] text-xs ml-2">Profile is currently {isPrivate ? "Private" : "Public"}</Text>
              </View>
            )}

            {isMe && (
              <MenuItem
                icon="create-outline"
                label="Edit profile"
                onPress={() => { setMenu(false); openEdit(); }}
              />
            )}

            <MenuItem
              icon="share-outline"
              label="Share"
              onPress={() => { setMenu(false); sharePro(); }}
            />


            {isMe && (
              <>
                <View className="h-px bg-white/8 mx-2 my-2" />
                <MenuItem
                  icon="log-out-outline"
                  label="Logout"
                  danger
                  onPress={() => { setMenu(false); signOut?.(); }}
                />
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {profileMomentViewer && (
        <MomentViewer
          visible={!!profileMomentViewer}
          moments={profileMomentViewer.moments}
          startIndex={profileMomentViewer.index}
          owner={profileMomentViewer.owner}
          viewerId={me?.user_id}
          onClose={() => {
            setProfileMomentViewer(null);
            loadProfileMoments();
          }}
          onMutated={loadProfileMoments}
        />
      )}

      <EditProfileModal
        visible={editing}
        onClose={() => setEditing(false)}
        form={form}
        setForm={setForm}
        saving={saving}
        onSave={saveProfile}
        onChangePhoto={changePhoto}
        u={u}
      />

      <UserListModal
        visible={listModal.visible}
        title={listModal.title}
        users={listModal.users}
        loading={listModal.loading}
        onClose={() => setListModal((prev) => ({ ...prev, visible: false }))}
        navigation={navigation}
        onFollow={handleFollowBack}
        onUnfollow={handleUnfollow}
      />

      <CreateSheet
        visible={createSheetVisible}
        onClose={() => setCreateSheetVisible(false)}
        onPick={handleCreatePick}
      />

      <ConfirmDialog
        visible={!!deleteTarget}
        title={deleting ? "Deleting…" : "Delete Reel?"}
        message="This reel will be permanently removed. This cannot be undone."
        confirmText={deleting ? "…" : "Delete"}
        cancelText="Cancel"
        danger
        onCancel={() => { if (!deleting) setDeleteTarget(null); }}
        onConfirm={executeDeleteReel}
      />

      {toast && (
        <View className="absolute bottom-24 self-center px-5 py-3 rounded-2xl bg-[#0b1424] border border-white/15">
          <Text className={`text-[13px] font-semibold ${toast.type === "error" ? "text-[#ff6b6b]" : "text-white"}`}>
            {toast.msg}
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}
