import { createSlice, createAsyncThunk, createEntityAdapter } from "@reduxjs/toolkit";
import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { writeHomeCache } from "../../services/homeCache";

const PAGE = 20;

const adapter = createEntityAdapter({
  selectId: (c) => c.user_id,

  sortComparer: (a, b) => {
    const getActivityTime = (person) => {
      const messageTime = person.last_message_at ? new Date(person.last_message_at).getTime() : 0;

      const connectionTime = person.connection_created_at
        ? new Date(person.connection_created_at).getTime()
        : 0;

      const safeMessageTime = Number.isFinite(messageTime) ? messageTime : 0;

      const safeConnectionTime = Number.isFinite(connectionTime) ? connectionTime : 0;

      return Math.max(safeMessageTime, safeConnectionTime);
    };

    const timeA = getActivityTime(a);
    const timeB = getActivityTime(b);

    if (timeA !== timeB) {
      return timeB - timeA;
    }

    return (a.name || a.username || "").localeCompare(b.name || b.username || "");
  },
});

/**
 * fetchConnections — supports pagination.
 * fetchConnections()                  → first page
 * fetchConnections({ cursor: "..." }) → next page
 * fetchConnections({ reset: true })   → force reload
 */
export const fetchConnections = createAsyncThunk(
  "connections/fetch",
  async ({ cursor, reset = false } = {}, { getState }) => {
    const state = getState().connections;

    if (!reset && !cursor && state.lastFetchedAt && Date.now() - state.lastFetchedAt < 30_000) {
      return {
        list: [],
        cursor: state.cursor,
        reset,
        skipped: true,
      };
    }

    const params = new URLSearchParams();
    params.set("limit", String(PAGE));

    if (!reset && cursor) {
      params.set("cursor", cursor);
    }

    const d = await api(`${EP.connections}?${params.toString()}`);
    const serverList = d.connections || d.users || [];
    const hiddenIds = getState().connections.hiddenFromHomeIds || [];
    const list = serverList.map((person) => ({
      ...person,
      hidden_from_home: hiddenIds.includes(String(person.user_id)),
    }));
    if (!cursor) {
      const userId = getState().auth?.user?.user_id;

      if (userId) {
        writeHomeCache(userId, "connections", {
          list,
          fetchedAt: Date.now(),
        });
      }
    }

    return {
      list,
      cursor: d.next_cursor ?? null,
      hasMore: d.has_more ?? (list.length >= PAGE && !!d.next_cursor),
      reset,
      skipped: false,
    };
  },
);

export const setConnectionArchived = createAsyncThunk(
  "connections/setArchived",
  async ({ person, archived }, { dispatch, getState }) => {
    const userId = person.user_id;
    dispatch(optimisticArchived({ userId, archived }));
    try {
      await api(EP.connectionArchive(userId), { method: archived ? "POST" : "DELETE" });
      const state = getState();
      const currentUserId = state.auth?.user?.user_id;
      if (currentUserId) {
        writeHomeCache(currentUserId, "connections", {
          list: Object.values(state.connections.entities || {}),
          fetchedAt: Date.now(),
        });
      }
      return { userId, archived };
    } catch (error) {
      dispatch(optimisticArchived({ userId, archived: !archived }));
      throw error;
    }
  },
);

export const setConnectionCategory = createAsyncThunk(
  "connections/setCategory",
  async ({ person, category }, { dispatch, getState }) => {
    dispatch(
      optimisticCategory({
        userId: person.user_id,
        category,
      }),
    );

    try {
      if (category) {
        await api(EP.connectionCategory, {
          method: "POST",
          body: {
            connected_user_id: person.user_id,
            category,
          },
        });
      } else {
        await api(EP.connectionCategoryRemove(person.user_id), {
          method: "DELETE",
        });
      }

      const state = getState();
      const currentUserId = state.auth?.user?.user_id;
      if (currentUserId) {
        writeHomeCache(currentUserId, "connections", {
          list: Object.values(state.connections.entities || {}),
          fetchedAt: Date.now(),
        });
      }

      return {
        userId: person.user_id,
        category,
      };
    } catch (e) {
      dispatch(
        optimisticCategory({
          userId: person.user_id,
          category: person.category ?? null,
        }),
      );

      throw e;
    }
  },
);

const slice = createSlice({
  name: "connections",

  initialState: adapter.getInitialState({
    status: "idle",
    error: null,
    lastFetchedAt: 0,
    cursor: null,
    hasMore: true,
    loadingMore: false,
    hiddenFromHomeIds: [],
  }),

  reducers: {
    hydrateConnections(state, action) {
      const { list, fetchedAt } = action.payload || {};

      if (!Array.isArray(list)) return;

      const hiddenIds = list
        .filter((person) => person?.hidden_from_home)
        .map((person) => String(person.user_id));
      state.hiddenFromHomeIds = Array.from(new Set([
        ...(state.hiddenFromHomeIds || []),
        ...hiddenIds,
      ]));
      adapter.setAll(state, list);
      state.lastFetchedAt = Number(fetchedAt) || 0;
      state.cursor = null;
      state.hasMore = true;
      state.status = "idle";
      state.error = null;
    },
    bumpConnectionActivity(state, action) {
      const userId = String(action.payload?.userId ?? "");
      const { lastMessageAt, unhide = false } = action.payload || {};

      if (!userId) return;

      // Chat sockets use the numeric database ID, while this adapter is
      // keyed by the public user_id. Resolve either ID safely.
      const person = Object.values(state.entities).find(
        (item) => String(item.id ?? "") === userId || String(item.user_id ?? "") === userId,
      );
      if (!person) return;

      adapter.updateOne(state, {
        id: person.user_id,
        changes: {
          last_message_at: lastMessageAt,
          ...(unhide ? { hidden_from_home: false } : {}),
        },
      });
      if (unhide) {
        state.hiddenFromHomeIds = (state.hiddenFromHomeIds || []).filter(
          (id) => String(id) !== String(person.user_id),
        );
      }
    },

    incrementUnreadCount(state, action) {
      const userId = String(action.payload?.userId ?? "");
      if (!userId) return;

      const person = Object.values(state.entities).find(
        (item) => String(item.id ?? "") === userId || String(item.user_id ?? "") === userId,
      );
      if (!person) return;

      person.unread_count = (Number(person.unread_count) || 0) + 1;
    },

    clearUnreadCount(state, action) {
      const userId = String(action.payload?.userId ?? "");
      if (!userId) return;

      const person = Object.values(state.entities).find(
        (item) => String(item.id ?? "") === userId || String(item.user_id ?? "") === userId,
      );
      if (!person) return;

      person.unread_count = 0;
    },

    hideConnectionFromHome(state, action) {
      const userId = String(action.payload?.userId ?? "");
      if (!userId || !state.entities[userId]) return;
      adapter.updateOne(state, { id: userId, changes: { hidden_from_home: true } });
      if (!state.hiddenFromHomeIds.includes(userId)) state.hiddenFromHomeIds.push(userId);
    },

    optimisticArchived(state, action) {
      adapter.updateOne(state, {
        id: action.payload.userId,
        changes: { is_archived: action.payload.archived },
      });
    },

    optimisticCategory(state, action) {
      adapter.updateOne(state, {
        id: action.payload.userId,
        changes: {
          category: action.payload.category,
        },
      });
    },

    invalidateConnections(state) {
      state.lastFetchedAt = 0;
      state.cursor = null;
      state.hasMore = true;
    },

    resetConnections(state) {
      adapter.removeAll(state);
      state.cursor = null;
      state.hasMore = true;
      state.lastFetchedAt = 0;
      state.status = "idle";
      state.error = null;
      state.hiddenFromHomeIds = [];
    },
  },

  extraReducers: (builder) => {
    builder.addCase(fetchConnections.pending, (state, action) => {
      const { cursor, reset } = action.meta.arg || {};

      if (cursor && !reset) {
        state.loadingMore = true;
      } else {
        state.status = "loading";
        state.error = null;
      }
    });

    builder.addCase(fetchConnections.fulfilled, (state, action) => {
      const { list, cursor, hasMore, reset, skipped } = action.payload;

      if (skipped) {
        state.status = "idle";
        return;
      }

      const visibleList = list.map((person) => ({
        ...person,
        hidden_from_home: (state.hiddenFromHomeIds || []).includes(String(person.user_id)),
      }));
      if (reset) {
        adapter.setAll(state, visibleList);
      } else if (visibleList.length) {
        adapter.upsertMany(state, visibleList);
      }

      state.cursor = cursor;
      state.hasMore = hasMore;
      state.status = "idle";
      state.loadingMore = false;

      if (!cursor) {
        state.lastFetchedAt = Date.now();
      }
    });

    builder.addCase(fetchConnections.rejected, (state, action) => {
      state.status = "idle";
      state.loadingMore = false;
      state.error = action.error.message;
    });
  },
});

export const {
  hydrateConnections,
  bumpConnectionActivity,
  incrementUnreadCount,
  clearUnreadCount,
  optimisticCategory,
  hideConnectionFromHome,
  invalidateConnections,
} = slice.actions;

export const connectionsAdapter = adapter;

export default slice.reducer;
