import { View, Text, Pressable, ScrollView, Modal, Alert, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { ProfileHero, ProfileStats } from "../../../components/profile/ProfileHero";
import ProfileGrid from "../../../components/profile/ProfileGrid";
import ProfileSkeleton from "../../../components/profile/ProfileSkeleton";
import EditProfileModal from "../../../components/profile/EditProfileModal";
import { MenuItem } from "../../../components/profile/ProfileMenu";
import UserListModal from "../../../components/profile/UserListModal";
import ConfirmDialog from "../../../components/moments/ConfirmDialog";
import CreateSheet from "../../../components/CreateSheet";
import MomentViewer from "../../../components/moments/MomentViewer";

// Header name: show 14 characters, then "..."
const shortTitle = (text = "") => {
  const chars = Array.from(String(text));
  return chars.length > 14 ? `${chars.slice(0, 14).join("")}...` : String(text);
};

export function renderProfile({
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
}) {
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
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </Pressable>
        )}

        <Text
          className="flex-1 text-center text-white text-[17px] font-extrabold"
          numberOfLines={1}
        >
          {shortTitle(u ? (u.username ? `@${u.username}` : u.name) : "Profile")}
        </Text>

        <View className="flex-row items-center gap-1">
        <Pressable
          onPress={() => setMenu(true)}
          hitSlop={10}
          className="w-10 h-10 items-center justify-center active:opacity-70"
        >
          <View className="items-end justify-center gap-[3px]">
            <View className="h-[2.5px] w-[18px] rounded-full bg-white" />
            <View className="h-[2.5px] w-[12px] rounded-full bg-white" />
            <View className="h-[2.5px] w-[6px] rounded-full bg-white" />
          </View>
        </Pressable>
        </View>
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
              const firstUnviewed = profileMomentGroup.moments.findIndex(
                (moment) => !moment.viewed,
              );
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
            onTakePhoto={takePhoto}
            onDeletePhoto={deletePhoto}
            onDiscoverPeople={() => navigation.navigate("DiscoverPeople")}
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

      {/* Profile options popup */}
      <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)}>
        <Pressable className="flex-1 flex-row justify-end" onPress={() => setMenu(false)}>
          <Pressable
            className="w-[66%] max-w-[320px] max-h-[72%] self-start mt-[58px] mr-3 bg-[#1f1f1f]/[0.97] rounded-[18px] border border-white/10 px-[13px] pt-[6px] pb-[6px]"
            onPress={() => {}}
          >
            {(isMe ? [
              { icon: "bookmark-outline", label: "Saved", action: () => { setMenu(false); navigation.navigate("Saved"); } },
              { icon: "heart-outline", label: "Like", action: () => { setMenu(false); navigation.navigate("Liked"); } },
              { icon: "chatbubble-outline", label: "Comment", action: () => setMenu(false) },
              { icon: "repeat-outline", label: "Repost", action: () => setMenu(false) },
              { icon: "pricetag-outline", label: "Tags", action: () => setMenu(false) },
              { icon: "star-outline", label: "Reviews", action: () => setMenu(false) },
              { icon: "time-outline", label: "Watch history", action: () => setMenu(false) },
            ] : [
              { icon: "information-circle-outline", label: "About this profile", action: () => {
                setMenu(false);
                Alert.alert("About this profile", u?.username ? `@${u.username}` : (u?.name || "UtaNexa profile"));
              }},
              { icon: "eye-off-outline", label: "Hide your story", action: () => setMenu(false) },
              { icon: "copy-outline", label: "Copy profile URL", action: () => setMenu(false) },
              { icon: "share-social-outline", label: "Share this profile", action: () => {
                setMenu(false);
                sharePro();
              }},
              { icon: "qr-code-outline", label: "QR code", action: () => setMenu(false) },
              { icon: "ban-outline", label: "Block", danger: true, action: () => {
                setMenu(false);
                Alert.alert("Block", "Block action will be connected to the account controls.");
              }},
              { icon: "flag-outline", label: "Report", danger: true, action: () => {
                setMenu(false);
                Alert.alert("Report", "Report action will be connected to the reporting flow.");
              }},
            ]).map((item, index, items) => (
              <View key={item.label}>
                <Pressable
                  onPress={item.action}
                  className="min-h-[52px] flex-row items-center px-0.5 active:opacity-60"
                >
                  <Ionicons name={item.icon} size={23} color={item.danger ? "#ef777d" : "#f5f5f5"} />
                  <Text className={`ml-[11px] flex-1 text-[15px] font-medium ${item.danger ? "text-[#ef777d]" : "text-white"}`}>
                    {item.label}
                  </Text>
                </Pressable>
                {index < items.length - 1 && <View className="h-px bg-white/10 mx-0.5" />}
              </View>
            ))}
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
        onTakePhoto={takePhoto}
        onCapturePhoto={uploadCapturedPhoto}
        onDeletePhoto={deletePhoto}
        u={u}
        navigation={navigation}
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
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={executeDeleteReel}
      />

      {toast && (
        <View className="absolute bottom-24 self-center px-5 py-3 rounded-2xl bg-[#0b1424] border border-white/15">
          <Text
            className={`text-[13px] font-semibold ${toast.type === "error" ? "text-[#ff6b6b]" : "text-white"}`}
          >
            {toast.msg}
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}
