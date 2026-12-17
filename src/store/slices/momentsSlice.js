
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { MomentsAPI } from "../../api/moments";
import { writeHomeCache } from "../../services/homeCache";

export const fetchStoryRow = createAsyncThunk(
  "moments/storyRow",
  async (userId, { rejectWithValue }) => {
    try {
      if (!userId) {
        return rejectWithValue("User ID is required");
      }

const d = await MomentsAPI.storyRow(userId);
const groups = d?.groups || [];

writeHomeCache(userId, "moments", {
  groups,
  fetchedAt: Date.now(),
});

return groups;
    } catch (error) {
      return rejectWithValue(
        error?.message || "Failed to fetch moments"
      );
    }
  }
);


export const refreshUnhiddenMomentGroup = createAsyncThunk(
  "moments/refreshUnhiddenGroup",
  async ({ userId, momentId }, { getState, rejectWithValue }) => {
    try {
      const data = await MomentsAPI.storyRow(userId);
      const groups = data?.groups || [];
      const group = groups.find((item) =>
        (item.moments || []).some((moment) => String(moment.id) === String(momentId))
      );
      if (!group) return rejectWithValue("Unhidden status group not found");
      const current = getState()?.moments?.groups || [];
      const next = current.some((item) => String(item.user_id) === String(group.user_id))
        ? current.map((item) => String(item.user_id) === String(group.user_id) ? group : item)
        : [...current, group];
      await writeHomeCache(userId, "moments", { groups: next, fetchedAt: Date.now() });
      return group;
    } catch (error) {
      return rejectWithValue(error?.message || "Unable to refresh unhidden status");
    }
  }
);

const slice = createSlice({
  name: "moments",

  initialState: {
    groups: [],
    status: "idle",
    error: null,
    lastFetchedAt: 0,
  },

  reducers: {
    hydrateMoments(state, action) {
      const { groups, fetchedAt } = action.payload || {};

      if (!Array.isArray(groups)) return;

      state.groups = groups;
      state.lastFetchedAt = Number(fetchedAt) || 0;
      state.status = "idle";
      state.error = null;
    },
    upsertMomentGroup(state, action) {\n      const group = action.payload;\n      if (!group?.user_id) return;\n      const index = state.groups.findIndex((item) => String(item.user_id) === String(group.user_id));\n      if (index >= 0) state.groups[index] = group;\n      else state.groups.push(group);\n      state.lastFetchedAt = Date.now();\n    },\n    clearMoments(state) {
      state.groups = [];
      state.status = "idle";
      state.error = null;
      state.lastFetchedAt = 0;
    },
  },

  extraReducers: (builder) => {
    builder
      .addCase(fetchStoryRow.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })

      .addCase(fetchStoryRow.fulfilled, (state, action) => {
        state.groups = action.payload;
        state.status = "idle";
        state.lastFetchedAt = Date.now();
      })

      .addCase(refreshUnhiddenMomentGroup.fulfilled, (state, action) => {\n        const group = action.payload;\n        const index = state.groups.findIndex((item) => String(item.user_id) === String(group.user_id));\n        if (index >= 0) state.groups[index] = group;\n        else state.groups.push(group);\n        state.lastFetchedAt = Date.now();\n      })\n      .addCase(fetchStoryRow.rejected, (state, action) => {
        state.status = "idle";
        state.error = action.payload || action.error.message;
      });
  },
});

export const { clearMoments, hydrateMoments, upsertMomentGroup } = slice.actions;

export default slice.reducer;
