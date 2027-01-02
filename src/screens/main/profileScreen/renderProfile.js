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
          onPress={() => navigation.navigate("Settings")}
          hitSlop={10}
          className="w-10 h-10 rounded-full bg-white/6 border border-white/10 items-center justify-center active:opacity-70"
        >
          <View className="items-start justify-center gap-[3px]">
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

      {/* Three-dot menu */}
      <Modal visible={menu} transparent animationType="slide" onRequestClose={() => setMenu(false)}>
        <Pressable className="flex-1 bg-black/65 justify-end" onPress={() => setMenu(false)}>
          <Pressable
            className="bg-[#0b1424] rounded-t-3xl p-4 pb-8 border-t border-white/10"
            onPress={() => {}}
          >
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-white text-lg font-extrabold">Profile options</Text>
              <Pressable
                onPress={() => setMenu(false)}
                className="w-9 h-9 rounded-full bg-white/10 items-center justify-center"
              >
                <Ionicons name="close" size={20} color="#fff" />
              </Pressable>
            </View>

            {isMe && (
              <MenuItem
                icon={isPrivate ? "globe-outline" : "lock-closed-outline"}
                label={
                  privacyUpdating
                    ? "Updating privacy..."
                    : isPrivate
                      ? "Make profile public"
                      : "Make profile private"
                }
                onPress={togglePrivacy}
              />
            )}

            {isMe && (
              <View className="flex-row items-center px-3 py-2 mb-2">
                <Ionicons
                  name={isPrivate ? "lock-closed" : "globe-outline"}
                  size={15}
                  color={isPrivate ? "#fbbf24" : "#22c55e"}
                />
                <Text className="text-[#9baac0] text-xs ml-2">
                  Profile is currently {isPrivate ? "Private" : "Public"}
                </Text>
              </View>
            )}

            {isMe && (
              <MenuItem
                icon="create-outline"
                label="Edit profile"
                onPress={() => {
                  setMenu(false);
                  openEdit();
                }}
              />
            )}

            <MenuItem
              icon="share-outline"
              label="Share"
              onPress={() => {
                setMenu(false);
                sharePro();
              }}
            />

            {isMe && (
              <>
                <View className="h-px bg-white/8 mx-2 my-2" />
                <MenuItem
                  icon="log-out-outline"
                  label="Logout"
                  danger
                  onPress={() => {
                    setMenu(false);
                    signOut?.();
                  }}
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
