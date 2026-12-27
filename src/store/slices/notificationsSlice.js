import { createSlice, createAsyncThunk, createEntityAdapter } from "@reduxjs/toolkit";
import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { normType } from "../../components/notifications/notificationUtils";
import { MomentsAPI } from "../../api/moments";

const actAdapter = createEntityAdapter({ selectId: (n) => n.id });

export const fetchNotifications = createAsyncThunk("notifications/fetch", async () => {
  const [r, n, momentResult] = await Promise.all([
    api(EP.connectionRequests),
    api(EP.connectionNotifications),
    MomentsAPI.notifications().catch(() => ({ notifications: [] })),
  ]);
  const pending = r.requests || [];
  const pendingIds = new Set(pending.map((x) => x.request_id));
  const momentActivity = (momentResult.notifications || []).map((x) => ({
    ...x,
    id: `moment-${x.id}`,
    moment_notification_id: x.id,
    type: x.notification_type || "moment_like",
    sender_user_id: x.actor_user_id,
    sender_name: x.actor_name,
    sender_username: x.actor_username,
    sender_profile_photo: x.actor_photo,
    message:
      x.notification_type === "moment_like"
        ? `Your status liked by ${x.actor_name || x.actor_username || "someone"}`
        : x.message || "New status activity",
    is_moment_notification: true,
  }));
  const activity = [...(n.notifications || []), ...momentActivity].filter((x) => {
    const isReq = normType(x) === "connection_request";
    return !(isReq && pendingIds.has(x.request_id));
  });
  return { requests: pending, activity };
});

export const respondToRequest = createAsyncThunk(
  "notifications/respond",
  async ({ request, accept }) => {
    await api(
      accept ? EP.connectionAccept(request.request_id) : EP.connectionReject(request.request_id),
      { method: "POST" },
    );
    return { requestId: request.request_id, accepted: accept };
  },
);

export const markNotificationRead = createAsyncThunk(
  "notifications/markRead",
  async (notification) => {
    const id = typeof notification === "object" ? notification.id : notification;
    if (notification?.is_moment_notification)
      await MomentsAPI.readNotif(notification.moment_notification_id);
    else
      await api(EP.connectionNotificationRead, { method: "POST", body: { notification_id: id } });
    return id;
  },
);

const markAllRead = createAsyncThunk("notifications/markAllRead", async (_, { getState }) => {
  const unread = Object.values(getState().notifications.activity.entities).filter(
    (n) => n && !n.is_read,
  );
  await Promise.all(
    unread.map((n) =>
      (n.is_moment_notification
        ? MomentsAPI.readNotif(n.moment_notification_id)
        : api(EP.connectionNotificationRead, { method: "POST", body: { notification_id: n.id } })
      ).catch(() => {}),
    ),
  );
  return unread.map((n) => n.id);
});

const slice = createSlice({
  name: "notifications",
  initialState: {
    requests: [],
    activity: actAdapter.getInitialState(),
    status: "idle",
    error: null,
    busyIds: {},
    lastFetchedAt: 0,
  },
  reducers: {
    optimisticMarkRead(state, a) {
      const n = state.activity.entities[a.payload];
      if (n) n.is_read = true;
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchNotifications.pending, (s) => {
      s.status = "loading";
    });
    b.addCase(fetchNotifications.fulfilled, (s, a) => {
      s.requests = a.payload.requests;
      actAdapter.setAll(s.activity, a.payload.activity);
      s.status = "idle";
      s.lastFetchedAt = Date.now();
    });
    b.addCase(fetchNotifications.rejected, (s, a) => {
      s.status = "idle";
      s.error = a.error.message;
    });

    b.addCase(respondToRequest.pending, (s, a) => {
      s.busyIds[a.meta.arg.request.request_id] = true;
    });
    b.addCase(respondToRequest.fulfilled, (s, a) => {
      delete s.busyIds[a.payload.requestId];
      s.requests = s.requests.filter((r) => r.request_id !== a.payload.requestId);
    });
    b.addCase(respondToRequest.rejected, (s, a) => {
      delete s.busyIds[a.meta.arg.request.request_id];
    });

    b.addCase(markNotificationRead.fulfilled, (s, a) => {
      const n = s.activity.entities[a.payload];
      if (n) n.is_read = true;
    });
    b.addCase(markAllRead.fulfilled, (s, a) => {
      a.payload.forEach((id) => {
        const n = s.activity.entities[id];
        if (n) n.is_read = true;
      });
    });
  },
});

export const { optimisticMarkRead: markReadOptimistic } = slice.actions;
export const notificationsActivityAdapter = actAdapter;
export default slice.reducer;
