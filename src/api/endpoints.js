export const EP = {
  // =====================================================
  // AUTH
  // =====================================================
  login: "/api/auth/login",
  logout: "/api/auth/logout",
  me: "/api/auth/me",
  twoFactorStatus: "/api/auth/two-factor/status",
  twoFactorSetup: "/api/auth/two-factor/setup",
  twoFactorConfirm: "/api/auth/two-factor/confirm",
  twoFactorDisable: "/api/auth/two-factor/disable",
  twoFactorBackupCodes: "/api/auth/two-factor/backup-codes",
  twoFactorLoginVerify: "/api/auth/two-factor/login/verify",
  twoFactorTestOtp: "/api/auth/two-factor/test-otp",
  registerSendOtp: "/api/auth/register/send-otp",
  registerVerify: "/api/auth/register/verify",
  forgotSendOtp: "/api/auth/forgot-password/send-otp",
  forgotReset: "/api/auth/forgot-password/reset",

  // =====================================================
  // SEARCH
  // =====================================================
  searchPeople: "/api/search/people",
  discoverPeople: "/api/search/discover",

  // =====================================================
  // CONNECTIONS
  // =====================================================
  connections: "/api/connections",
  connectionRequest: "/api/connections/request",
  connectionStatus: (id) => `/api/connections/request/status/${encodeURIComponent(String(id))}`,
  connectionRequests: "/api/connections/requests",
  connectionCancel: "/api/connections/request/cancel",

  connectionAccept: (id) => `/api/connections/request/${id}/accept`,

  connectionReject: (id) => `/api/connections/request/${id}/reject`,

  connectionNotifications: "/api/connections/notifications",
  connectionNotificationRead: "/api/connections/notifications/read",
  connectionCategory: "/api/connections/category",

  connectionCategoryRemove: (id) => `/api/connections/category/${id}`,
  connectionArchive: (id) => `/api/connections/archive/${encodeURIComponent(String(id))}`,

  follow: "/api/connections/follow",
  unfollow: "/api/connections/unfollow",

  followStatus: (id) => `/api/connections/follow-status/${id}`,

  // =====================================================
  // PROFILE
  // =====================================================
  myProfile: "/api/profile/me",
  reelPreferences: "/api/profile/me/reel-preferences",
  myPhoto: "/api/profile/me/photo",
  profilePrivacy: "/api/profile/me/privacy",

  profile: (id) => `/api/profile/${id}`,

  // =====================================================
  // USERS
  // =====================================================
  userFollowers: (id) => `/api/users/${id}/followers`,

  userFollowing: (id) => `/api/users/${id}/following`,

  // =====================================================
  // REELS
  // =====================================================
  reelsFeed: "/api/reels/feed",
  reelsFeedReposts: "/api/reels/feed/reposts",
  reelsMine: "/api/reels/me/list",
  reelsSaved: "/api/reels/me/saved",
  reelsLiked: "/api/reels/me/liked",

  reelsOfUser: (id) => `/api/reels/user/${id}/list`,

  reelsReposts: (id) => `/api/reels/user/${id}/reposts`,

  reelUpload: "/api/reels/upload",

  reelWatch: (id) => `/api/reels/${id}/watch`,

  reelLike: (id) => `/api/reels/${id}/like`,

  reelUnlike: (id) => `/api/reels/${id}/like`,

  reelLiked: (id) => `/api/reels/${id}/liked`,

  reelSave: (id) => `/api/reels/${id}/save`,

  reelUnsave: (id) => `/api/reels/${id}/save`,

  reelSavedStatus: (id) => `/api/reels/${id}/saved`,

  reelShare: (id) => `/api/reels/${id}/share`,

  reelRepost: (id) => `/api/reels/${id}/repost`,

  reelDownload: (id) => `/api/reels/${id}/download`,

  reelDownloadStatus: (downloadId) => `/api/reels/downloads/${downloadId}`,

  reelDownloadPreference: (id) => `/api/reels/${id}/download-preference`,

  reelInterested: (id) => `/api/reels/${id}/interested`,

  reelNotInterested: (id) => `/api/reels/${id}/not-interested`,

  reelComments: (id) => `/api/reels/${id}/comments`,

  reelCommentDelete: (rid, cid) => `/api/reels/${rid}/comments/${cid}`,

  commentLike: (id) => `/api/reels/comments/${id}/like`,

  reelReport: (id) => `/api/reels/${id}/report`,

  reelStatus: (id) => `/api/reels/${id}/status`,

  reelAIStatus: (id) => `/api/reels/${id}/ai-status`,

  reelDelete: (id) => `/api/reels/${id}`,

  reelUpdate: (id) => `/api/reels/${id}`,

  // =====================================================
  // POSTS
  // =====================================================
  postsUpload: "/api/posts/upload",
  postsCreate: "/api/posts",
  postsFeed: "/api/posts/feed",
  postsMine: "/api/posts/mine",
  postsSaved: "/api/posts/me/saved",
  postsLiked: "/api/posts/me/liked",
  postsUser: (id) => `/api/posts/user/${encodeURIComponent(String(id))}`,
  postLike: (id) => `/api/posts/${id}/like`,
  postInteraction: (id, action) =>
    `/api/posts/${id}/interaction/${encodeURIComponent(String(action))}`,
  postRecommendationFeedback: (id) => `/api/posts/${id}/recommendation-feedback`,
  postReport: (id) => `/api/posts/${id}/report`,
  postComments: (id) => `/api/posts/${id}/comments`,
  postDelete: (id) => `/api/posts/${id}`,

  // =====================================================
  // PRIVATE CHAT
  // =====================================================
  chatHistory: (id) => `/api/chat/${id}`,

  chatUpload: "/api/chat/upload",
  chatSend: "/api/chat/send",

  chatRead: (id) => `/api/chat/${id}/read`,

  chatDelete: (id) => `/api/chat/message/${id}/delete`,
  chatEdit: (id) => `/api/chat/message/${id}/edit`,
  chatPin: (id) => `/api/chat/message/${id}/pin`,
  chatUnpin: (id) => `/api/chat/message/${id}/pin`,

  chatWs: (id) => {
    if (!id) {
      throw new Error("Chat partner user ID is missing.");
    }

    return `/api/chat/ws/${encodeURIComponent(String(id))}`;
  },

  // Do not use for partner-specific chat.
  homeChatWs: "/api/chat/home/ws",

  // =====================================================
  // COUPLE CHAT
  // =====================================================

  // WebSocket connection
  coupleWs: (id) => {
    if (!id) {
      throw new Error("Couple partner user ID is missing.");
    }

    return `/ws/couple/${encodeURIComponent(String(id))}`;
  },

  // Upload couple chat media
  coupleUploadMedia: "/api/couple/upload-media",

  // Get couple chat messages
  coupleMessages: (id) => {
    if (!id) {
      throw new Error("Couple partner user ID is missing.");
    }

    return `/api/couple/messages/${encodeURIComponent(String(id))}`;
  },

  // Send couple chat message
  coupleSend: "/api/couple/messages",

  // =====================================================
  // AI SPIRIT
  // =====================================================
  aiSpiritConsent: "/api/ai-spirit/consent",
  aiSpiritEnable: "/api/ai-spirit/enable",
  aiSpiritDisable: "/api/ai-spirit/disable",
  aiSpiritSettings: "/api/ai-spirit/settings",
  aiSpiritProfile: "/api/ai-spirit/profile",
  aiSpiritChat: "/api/ai-spirit/chat",
  aiSpiritConversations: "/api/ai-spirit/conversations",

  // =====================================================
  // NEXA AI
  // =====================================================
  nexaChat: "/api/ai-assistant/chat",
  nexaStatus: "/api/ai-assistant/status",
};

export default EP;
