import { useCallback } from "react";
import { Alert } from "react-native";
import { api } from "../../../api/client";
import { EP } from "../../../api/endpoints";

export function useToggleSave({
  saved,
  setSaved,
  setSheet,
  setComments,
  setDraft,
  setReplyTo,
  setCLoading,
  sheet,
  draft,
  replyTo,
  setReels,
}) {
  // Save reel
  const toggleSave = useCallback(
    async (reel) => {
      if (!reel?.id) return;

      const id = String(reel.id);
      const next = !saved[id];

      const previousCount = Number(reel.save_count || 0);
      const nextCount = Math.max(0, previousCount + (next ? 1 : -1));

      setSaved((previous) => ({
        ...previous,
        [id]: next,
      }));
      setReels((previous) =>
        previous.map((item) =>
          String(item.id) === id
            ? { ...item, is_saved: next, save_count: nextCount }
            : item,
        ),
      );

      try {
        const result = await api(next ? EP.reelSave(reel.id) : EP.reelUnsave(reel.id), {
          method: next ? "POST" : "DELETE",
        });
        setReels((previous) =>
          previous.map((item) =>
            String(item.id) === id
              ? {
                  ...item,
                  is_saved: next,
                  save_count: Number.isFinite(Number(result?.save_count))
                    ? Number(result.save_count)
                    : nextCount,
                }
              : item,
          ),
        );
      } catch (error) {
        setSaved((previous) => ({
          ...previous,
          [id]: !next,
        }));
        setReels((previous) =>
          previous.map((item) =>
            String(item.id) === id
              ? { ...item, is_saved: !next, save_count: previousCount }
              : item,
          ),
        );
        Alert.alert("Save update failed", error.message || "Try again.");
      }
    },
    [saved],
  );

  // Open comments
  const openComments = useCallback(async (reel) => {
    if (!reel?.id) return;

    setSheet({
      type: "comments",
      reel,
    });

    setComments([]);
    setDraft("");
    setReplyTo(null);
    setCLoading(true);

    try {
      const data = await api(EP.reelComments(reel.id) + "?limit=100");

      setComments(data.comments || []);
    } catch (error) {
      Alert.alert("Comments", error.message || "Could not load comments.");
    } finally {
      setCLoading(false);
    }
  }, []);

  // Send comment
  const sendComment = useCallback(async () => {
    const reel = sheet?.reel;
    const content = draft.trim();

    if (!reel?.id || !content) return;

    setDraft("");

    try {
      const data = await api(EP.reelComments(reel.id), {
        method: "POST",
        body: {
          content,
          parent_comment_id: replyTo?.id || null,
        },
      });

      if (data?.comment) {
        setComments((previous) => [
          {
            ...data.comment,
            parent_comment_id: replyTo?.id || null,
          },
          ...previous,
        ]);
      }

      setReels((previous) =>
        previous.map((r) =>
          String(r.id) === String(reel.id)
            ? {
                ...r,
                comment_count: Number(r.comment_count || 0) + 1,
              }
            : r,
        ),
      );

      setReplyTo(null);
    } catch (error) {
      setDraft(content);

      Alert.alert("Comment failed", error.message || "Try again.");
    }
  }, [sheet, draft, replyTo]);

  // Like comment
  const likeComment = useCallback(async (comment) => {
    if (!comment?.id) return;

    try {
      const data = await api(EP.commentLike(comment.id), {
        method: "POST",
      });

      setComments((previous) =>
        previous.map((c) =>
          c.id === comment.id
            ? {
                ...c,
                liked: !!data.liked,
                likes_count: Number(data.likes_count || 0),
              }
            : c,
        ),
      );
    } catch (error) {
      Alert.alert("Comment like failed", error.message || "Try again.");
    }
  }, []);

  // Delete comment
  const deleteComment = useCallback(
    async (comment) => {
      const reel = sheet?.reel;

      if (!reel?.id || !comment?.id) return;

      try {
        await api(EP.reelCommentDelete(reel.id, comment.id), {
          method: "DELETE",
        });

        setComments((previous) => previous.filter((c) => c.id !== comment.id));
      } catch (error) {
        Alert.alert("Delete failed", error.message || "Try again.");
      }
    },
    [sheet],
  );

  // Repost
  const handleRepost = useCallback(async (reel) => {
    if (!reel?.id) return;

    try {
      const data = await api(EP.reelRepost(reel.id), {
        method: "POST",
      });

      setReels((previous) =>
        previous.map((r) =>
          String(r.id) === String(reel.id)
            ? {
                ...r,
                is_reposted: !!data.is_reposted,
                repost_count: Number(data.repost_count || 0),
              }
            : r,
        ),
      );

      Alert.alert(
        data.is_reposted ? "Reposted" : "Repost removed",
        data.message || "Your Repost status has been updated.",
      );
    } catch (error) {
      Alert.alert("Repost failed", error.message || "Try again.");
    }
  }, []);

  return {
    openComments,
    handleRepost,
    toggleSave,
    sendComment,
    likeComment,
    deleteComment,
  };
}
