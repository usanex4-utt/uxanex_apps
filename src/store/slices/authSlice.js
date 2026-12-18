
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { api, loadSession, clearSession } from "../../api/client";
import { clearHomeCache } from "../../services/homeCache";
import { EP } from "../../api/endpoints";

// ==========================================
// BOOTSTRAP AUTH
// ==========================================

export const bootstrapAuth = createAsyncThunk(
  "auth/bootstrap",
  async (_, { rejectWithValue }) => {
    try {
      // Load saved session from storage
      await loadSession();

      // Verify existing session
      const d = await api(EP.me, {
        silent401: true,
      });

      return d.user || null;

    } catch (e) {
      // Session genuinely expired or invalid
      if (e?.status === 401 || e?.status === 403) {
        return null;
      }

      // Network error, timeout or server error
      // Do NOT logout the user
      return rejectWithValue(
        e?.message || "Unable to verify session. Please retry."
      );
    }
  }
);

// ==========================================
// SIGN IN
// ==========================================

export const signInThunk = createAsyncThunk(
  "auth/signIn",
  async ({ identifier, password }, { rejectWithValue }) => {
    try {
      const data = await api(EP.login, {
        method: "POST",
        body: { identifier, password },
      });

      if (!data?.user) {
        return rejectWithValue(
          data?.message || "Login response did not include a user."
        );
      }

      // api() automatically saves the session_token returned by the backend.
      return data.user;
    } catch (error) {
      return rejectWithValue(
        error?.message || "Login failed. Please try again."
      );
    }
  }
);

export const signOutThunk = createAsyncThunk(
  "auth/signOut",
  async (_, { getState }) => {
    const userId = getState().auth?.user?.user_id;

    // Begin the authenticated server request, then clear local credentials immediately.
    // A slow/unavailable API must never keep the old account signed in on this device.
    const serverLogout = api(EP.logout, {
      method: "POST",
      silent401: true,
    }).catch(() => null);

    await clearSession();

    if (userId) {
      await clearHomeCache(userId);
    }

    // Do not hold the local logout flow open for a server response.
    serverLogout.catch(() => null);
  }
);

// ==========================================
// SIGN OUT
// ==========================================



// ==========================================
// INITIAL STATE
// ==========================================

const initialState = {
  user: null,

  booting: true,

  // NEW: Network/session verification error
  bootError: false,

  status: "idle",

  justLoggedIn: false,

  error: null,
};

// ==========================================
// AUTH SLICE
// ==========================================

const slice = createSlice({
  name: "auth",

  initialState,

  reducers: {
    setUser(state, action) {
      state.user = action.payload;
    },

    clearUser(state) {
      state.user = null;
    },

    patchUser(state, action) {
      if (state.user) {
        state.user = {
          ...state.user,
          ...action.payload,
        };
      }
    },

    clearJustLoggedIn(state) {
      state.justLoggedIn = false;
    },

    // Optional: clear bootstrap error before retry
    clearBootError(state) {
      state.bootError = false;
    },
  },

  extraReducers: (builder) => {

    // ======================================
    // BOOTSTRAP AUTH
    // ======================================

    builder.addCase(bootstrapAuth.pending, (state) => {
      state.booting = true;
      state.bootError = false;
    });

    builder.addCase(bootstrapAuth.fulfilled, (state, action) => {
      state.user = action.payload;
      state.booting = false;
      state.bootError = false;
    });

    builder.addCase(bootstrapAuth.rejected, (state) => {
      // IMPORTANT:
      // Do not clear existing user on network error
      state.booting = false;
      state.bootError = true;
    });

    // ======================================
    // SIGN IN
    // ======================================

    builder.addCase(signInThunk.pending, (state) => {
      state.status = "loading";
      state.error = null;
    });

    builder.addCase(signInThunk.fulfilled, (state, action) => {
      state.status = "idle";
      state.user = action.payload;
      state.justLoggedIn = true;
      state.bootError = false;
      state.booting = false;
      state.error = null;
    });

    builder.addCase(signInThunk.rejected, (state, action) => {
      state.status = "idle";
      state.error = action.payload || "Login failed.";
    });

    // ======================================
    // SIGN OUT
    // ======================================

    builder.addCase(signOutThunk.fulfilled, (state) => {
      state.user = null;
      state.booting = false;
      state.bootError = false;
      state.status = "idle";
      state.justLoggedIn = false;
      state.error = null;
    });
  },
});

// ==========================================
// EXPORT ACTIONS
// ==========================================

export const {
  setUser,
  clearUser,
  patchUser,
  clearJustLoggedIn,
  clearBootError,
} = slice.actions;

export default slice.reducer;
