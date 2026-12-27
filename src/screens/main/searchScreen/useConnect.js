import { useCallback, useEffect } from "react";
import { api } from "../../../api/client";
import { EP } from "../../../api/endpoints";
import { status } from "./helpers";

export function useConnect({ setUsers, setInfo, setLoading, setSearching, searchIdRef, timer, q }) {
  /* =====================================================
     PATCH USER STATUS
  ===================================================== */

  const patch = useCallback((userId, nextStatus, extra = {}) => {
    setUsers((list) =>
      list.map((u) => {
        if (String(u.user_id || u.id) !== String(userId)) {
          return u;
        }

        return {
          ...u,
          ...extra,
          connection_status: nextStatus,
          is_connected: nextStatus === "connected",
          request_sent: nextStatus === "pending_sent",
          request_received: nextStatus === "pending_received",
        };
      }),
    );
  }, []);

  /* =====================================================
     SEARCH PEOPLE
  ===================================================== */

  const search = useCallback(async (text) => {
    const query = String(text || "").trim();

    if (!query) {
      setUsers([]);
      setInfo("");
      setLoading(false);
      setSearching(false);
      return;
    }

    const currentSearchId = ++searchIdRef.current;

    setLoading(true);
    setInfo("");

    try {
      // Correct authenticated People Search API
      const d = await api(`${EP.searchPeople}?q=${encodeURIComponent(query)}&limit=20`);

      // Ignore outdated search responses
      if (searchIdRef.current !== currentSearchId) {
        return;
      }

      const list = Array.isArray(d) ? d : d?.users || d?.results || [];

      const validUsers = Array.isArray(list) ? list : [];

      setUsers(validUsers);

      if (!validUsers.length) {
        setInfo("No users found");
      }
    } catch (e) {
      if (searchIdRef.current !== currentSearchId) {
        return;
      }

      setUsers([]);
      setInfo(e?.message || "Search failed");
    } finally {
      if (searchIdRef.current === currentSearchId) {
        setLoading(false);
        setSearching(false);
      }
    }
  }, []);

  /* =====================================================
     DEBOUNCE SEARCH
  ===================================================== */

  useEffect(() => {
    if (timer.current) {
      clearTimeout(timer.current);
    }

    if (!q.trim()) {
      searchIdRef.current++;

      setUsers([]);
      setInfo("");
      setSearching(false);
      setLoading(false);

      return;
    }

    setSearching(true);

    timer.current = setTimeout(() => {
      search(q);
    }, 350);

    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    };
  }, [q, search]);

  /* =====================================================
     CONNECT USER
  ===================================================== */

  const connect = async (u) => {
    const userId = u.user_id || u.id;
    const prev = status(u);

    if (!userId) return;

    patch(userId, "pending_sent");

    try {
      const d = await api(EP.connectionRequest, {
        method: "POST",
        body: {
          user_id: userId,
        },
      });

      patch(userId, d?.status || "pending_sent", {
        request_id: d?.request_id,
      });
    } catch (e) {
      patch(userId, prev);

      setInfo(e?.message || "Could not send request");
    }
  };

  /* =====================================================
     CANCEL REQUEST
  ===================================================== */

  const cancel = async (u) => {
    const userId = u.user_id || u.id;
    const prev = status(u);

    if (!userId) return;

    patch(userId, "none");

    try {
      await api(EP.connectionCancel, {
        method: "POST",
        body: {
          user_id: userId,
        },
      });
    } catch (e) {
      patch(userId, prev);

      setInfo(e?.message || "Could not cancel request");
    }
  };

  /* =====================================================
     ACCEPT REQUEST
  ===================================================== */

  const accept = async (u) => {
    const userId = u.user_id || u.id;

    if (!userId) return;

    try {
      const r = await api(EP.connectionRequests);

      const requests = Array.isArray(r?.requests) ? r.requests : [];

      const req = requests.find((x) => String(x.sender_user_id || x.sender_id) === String(userId));

      if (!req) {
        setInfo("Request not found. Pull to refresh in Alerts.");

        return;
      }

      await api(EP.connectionAccept(req.request_id || req.id), {
        method: "POST",
      });

      patch(userId, "connected");
    } catch (e) {
      setInfo(e?.message || "Could not accept request");
    }
  };

  return { connect, accept, cancel };
}
