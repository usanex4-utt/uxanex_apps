import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  AppState,
} from "react-native";

import heartFusionApi from "./heartFusionApi";
import { subscribeHeartFusion } from "./heartFusionEvents";
import HeartSelectionScreen from "./HeartSelectionScreen";
import TwoHeartsOneLoveScreen from "./TwoHeartsOneLoveScreen";

const normalizeId = (value) => {
  if (value === null || value === undefined) return null;
  const id = String(value).trim();
  return id.length ? id : null;
};

const getUserId = (value) => {
  if (value && typeof value === "object") {
    return normalizeId(value.user_id ?? value.id ?? value._id);
  }
  return normalizeId(value);
};

const getSessionRole = (currentUserId, session) => {
  const myId = getUserId(currentUserId);
  const userOneId = normalizeId(session?.user_one_id);
  const userTwoId = normalizeId(session?.user_two_id);
  if (!myId) return null;
  if (userOneId && myId === userOneId) return "user_one";
  if (userTwoId && myId === userTwoId) return "user_two";
  return null;
};

// ── Poll interval per phase (ms) ─────────────────────────────
const POLL_MS = {
  countdown: 2000,
  fusing: 2000,
  rating: 4000,
  waiting: 3000,
};

export default function HeartFusionController({
  partner,
  currentUserId,
  onClose,
}) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now());
  const [serverOffset, setServerOffset] = useState(0);
  const [appActive, setAppActive] = useState(
    AppState.currentState === "active"
  );

  const fuseRequested = useRef(false);
  const completeRequested = useRef(false);
  const mounted = useRef(true);

  const partnerId = getUserId(partner);
  const myId = getUserId(currentUserId);

  const sessionRole = getSessionRole(myId, session);
  const isUserOne = sessionRole === "user_one";
  const isUserTwo = sessionRole === "user_two";
  const isSessionMember = isUserOne || isUserTwo;

  useEffect(() => {
    completeRequested.current = false;
  }, [session?.id]);

  // ── AppState subscription ────────────────────────────────
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      setAppActive(state === "active");
    });
    return () => sub.remove();
  }, []);

  const refreshSession = useCallback(async (sessionId) => {
    const requestStartedAt = Date.now();
    const response = await heartFusionApi.getSession(sessionId);
    const requestFinishedAt = Date.now();
    const serverNow = new Date(response?.server_now).getTime();

    if (Number.isFinite(serverNow) && mounted.current) {
      const clientMidpoint = (requestStartedAt + requestFinishedAt) / 2;
      setServerOffset(serverNow - clientMidpoint);
    }

    if (mounted.current && response?.session) {
      setSession(response.session);
      setError("");
    }
    return response?.session || null;
  }, []);

  const loadActiveSession = useCallback(async () => {
    if (!partnerId || !myId) {
      setError("Partner या user ID नहीं मिली।");
      setLoading(false);
      return;
    }
    try {
      setError("");
      const active = await heartFusionApi.active(partnerId);
      if (active?.session_id) {
        await refreshSession(active.session_id);
      } else if (mounted.current) {
        setSession(null);
      }
    } catch (e) {
      if (mounted.current) {
        setError(e.message || "Session load नहीं हुआ।");
      }
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [partnerId, myId, refreshSession]);

  useEffect(() => {
    mounted.current = true;
    loadActiveSession();
    return () => {
      mounted.current = false;
    };
  }, [loadActiveSession]);

  // ── Polling — pauses when app is backgrounded ────────────
  useEffect(() => {
    if (!session?.id || session.status === "completed") return;
    if (!appActive) return;

    const delay = POLL_MS[session.status] ?? 3000;
    let cancelled = false;

    const timer = setInterval(() => {
      if (cancelled) return;
      refreshSession(session.id).catch(() => {});
    }, delay);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [session?.id, session?.status, appActive, refreshSession]);

  // ── React to events from couple chat ─────────────────────
  useEffect(() => {
    const unsubscribe = subscribeHeartFusion((event) => {
      if (event?.session_id) {
        refreshSession(event.session_id).catch(() => {});
      } else {
        loadActiveSession().catch(() => {});
      }
    });
    return unsubscribe;
  }, [refreshSession, loadActiveSession]);

  // ── Countdown ticker ─────────────────────────────────────
  useEffect(() => {
    if (session?.status !== "countdown") {
      fuseRequested.current = false;
      return;
    }
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [session?.status]);

  const countdownStartedAt = session?.countdown_started_at
    ? new Date(session.countdown_started_at).getTime()
    : null;

  const elapsedSeconds = countdownStartedAt
    ? Math.max(0, (now + serverOffset - countdownStartedAt) / 1000)
    : 0;

  const countdown = Math.max(0, 3 - Math.floor(elapsedSeconds));

  // ── Fuse request ─────────────────────────────────────────
  useEffect(() => {
    if (
      !session?.id ||
      !isSessionMember ||
      session.status !== "countdown" ||
      !countdownStartedAt ||
      elapsedSeconds < 3.5 ||
      fuseRequested.current
    ) {
      return;
    }

    fuseRequested.current = true;

    heartFusionApi
      .fuse(session.id)
      .then(() => refreshSession(session.id))
      .catch((e) => {
        if (e.status === 409) {
          fuseRequested.current = false;
          return;
        }
        if (mounted.current) {
          setError(e.message || "Heart fusion नहीं हो पाया।");
        }
        fuseRequested.current = false;
      });
  }, [
    session?.id,
    session?.status,
    isSessionMember,
    countdownStartedAt,
    elapsedSeconds,
    refreshSession,
  ]);

  const handleCreate = async (firstHeart) => {
    if (!partnerId || !myId || busy) return;
    try {
      setBusy(true);
      setError("");
      const response = await heartFusionApi.create(partnerId, firstHeart);
      const sessionId = response?.session?.id;
      if (!sessionId) throw new Error("Session ID नहीं मिली।");
      await refreshSession(sessionId);
    } catch (e) {
      setError(e.message || "Heart भेजने में समस्या हुई।");
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const handleSubmitSecondHeart = async (secondHeart) => {
    if (!session?.id || !isSessionMember || busy) return;
    try {
      setBusy(true);
      setError("");
      await heartFusionApi.submitHeart(session.id, secondHeart);
      await refreshSession(session.id);
    } catch (e) {
      setError(e.message || "Partner को Heart नहीं भेज पाया।");
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const handleStart = async () => {
    if (!session?.id || !isSessionMember || busy) return;
    try {
      setBusy(true);
      setError("");
      await heartFusionApi.start(session.id);
      await refreshSession(session.id);
    } catch (e) {
      setError(e.message || "Start नहीं हो पाया।");
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const handleFusionComplete = useCallback(async () => {
    if (completeRequested.current || !session?.id || !isSessionMember) return;
    completeRequested.current = true;
    try {
      await heartFusionApi.complete(session.id);
      await refreshSession(session.id);
    } catch (e) {
      completeRequested.current = false;
      if (mounted.current) {
        setError(e.message || "Fusion completion save नहीं हुआ।");
      }
    }
  }, [session?.id, isSessionMember, refreshSession]);

  const handleRating = async (rating) => {
    if (!session?.id || !isSessionMember || busy) return;
    try {
      setBusy(true);
      setError("");
      await heartFusionApi.submitRating(session.id, rating);
      await refreshSession(session.id);
    } catch (e) {
      setError(e.message || "Rating submit नहीं हुई।");
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#ff69b4" />
        <Text style={styles.text}>Love session loading...</Text>
      </View>
    );
  }

  if (error && !session) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
        <Text style={styles.text} onPress={loadActiveSession}>
          Tap to Retry
        </Text>
      </View>
    );
  }

  if (!session) {
    return (
      <View style={{ flex: 1 }}>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <HeartSelectionScreen
          title="Choose Your First Crystal Heart ❤️"
          onSelect={handleCreate}
        />
        {busy ? <ActivityIndicator color="#ff69b4" /> : null}
      </View>
    );
  }

  if (!isSessionMember) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Session Access Error</Text>
        <Text style={styles.error}>
          आपका User ID इस Heart Fusion Session के user_one_id या user_two_id से match नहीं करता।
        </Text>
        <Text style={styles.close} onPress={loadActiveSession}>
          Retry
        </Text>
      </View>
    );
  }

  const myStarted = isUserOne
    ? session.user_one_started
    : session.user_two_started;
  const partnerStarted = isUserOne
    ? session.user_two_started
    : session.user_one_started;
  const myFusionCompleted = isUserOne
    ? session.user_one_fusion_completed
    : session.user_two_fusion_completed;
  const myRating = isUserOne
    ? session.user_one_rating
    : session.user_two_rating;

  const createdById = normalizeId(session.created_by_user_id);
  const isCreator =
    myId !== null && createdById !== null && myId === createdById;

  if (!session.second_heart) {
    if (!isCreator) {
      return (
        <View style={{ flex: 1 }}>
          <HeartSelectionScreen
            title="Choose Your Crystal Heart ❤️"
            onSelect={handleSubmitSecondHeart}
          />
          {busy ? <ActivityIndicator color="#ff69b4" /> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      );
    }
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Two Hearts, One Love ❤️</Text>
        <Text style={styles.text}>आपका Heart भेज दिया गया है।</Text>
        <Text style={styles.text}>
          अब Partner के Heart का इंतज़ार करें...
        </Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
    );
  }

  if (session.status === "fusing" && myFusionCompleted) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Two Hearts, One Love ❤️</Text>
        <Text style={styles.text}>
          आपका Surprise Crystal Heart तैयार है।
        </Text>
        <Text style={styles.text}>
          Partner की animation पूरी होने का इंतज़ार करें...
        </Text>
      </View>
    );
  }

  if (
    session.status === "rating" &&
    myRating !== null &&
    myRating !== undefined
  ) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Rating Submitted ⭐</Text>
        <Text style={styles.text}>आपकी Rating save हो गई है।</Text>
        <Text style={styles.text}>
          Partner की Rating का इंतज़ार करें...
        </Text>
      </View>
    );
  }

  const phase =
    session.status === "countdown"
      ? "countdown"
      : session.status === "fusing"
      ? "fusion"
      : session.status === "rating"
      ? "rating"
      : session.status === "completed"
      ? "completed"
      : "waiting";

  return (
    <View style={{ flex: 1 }}>
      <TwoHeartsOneLoveScreen
        phase={phase}
        myStarted={myStarted}
        partnerStarted={partnerStarted}
        countdown={countdown}
        onStart={handleStart}
        onRatingSubmit={handleRating}
        heartData={session.surprise_heart}
        fusionSeed={session.fusion_seed}
        backgroundSeed={session.background_seed}
        firstHeart={session.first_heart}
        secondHeart={session.second_heart}
        onFusionComplete={handleFusionComplete}
        fusionStartedAt={session.fusion_started_at}
        serverOffset={serverOffset}
      />
      {busy ? (
        <ActivityIndicator style={styles.loader} color="#ff69b4" />
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {session.status === "completed" && onClose ? (
        <Text style={styles.close} onPress={onClose}>
          वापस Couple Chat में जाएँ
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: "#090d1b",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  title: {
    color: "#fff",
    fontSize: 23,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 16,
  },
  text: {
    color: "#d9dff0",
    fontSize: 16,
    textAlign: "center",
    marginTop: 12,
  },
  error: { color: "#ff6b6b", textAlign: "center", padding: 10 },
  loader: {
    position: "absolute",
    bottom: 20,
    alignSelf: "center",
  },
  close: {
    color: "#ff8db5",
    textAlign: "center",
    padding: 14,
    fontWeight: "bold",
  },
});