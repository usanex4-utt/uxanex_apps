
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
    clearMoments(state) {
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

      .addCase(fetchStoryRow.rejected, (state, action) => {
        state.status = "idle";
        state.error = action.payload || action.error.message;
      });
  },
});

export const { clearMoments, hydrateMoments } = slice.actions;

export default slice.reducer;
