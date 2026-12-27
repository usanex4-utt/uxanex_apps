import { useCallback, useState } from "react";
import { Alert } from "react-native";
import { useDispatch } from "react-redux";
import { api } from "../../../api/client";
import { EP } from "../../../api/endpoints";
import { patchReel } from "../../../store/slices/reelsSlice";

/**
 * Comments sheet state + actions.
 */
export function useReelsComments({ sheet, setSheet }) {
  const dispatch = useDispatch();
  const [comments, setComments] = useState([]);
  const [cLoading, setCLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState(null);

  const openComments = useCallback(
    async (reel) => {
      setSheet({ type: "comments", reel });
      setComments([]);
      setDraft("");
      setCLoading(true);
      try {
        const d = await api(EP.reelComments(reel.id) + "?limit=100");
        setComments(d.comments || []);
      } catch {}
      setCLoading(false);
    },
    [setSheet],
  );

  const likeComment = useCallback(async (c) => {
    if (!c?.id) return;
    try {
      const d = await api(EP.commentLike(c.id), { method: "POST" });
      setComments((list) =>
        list.map((item) =>
          item.id === c.id
            ? {
                ...item,
                liked: !!d.liked,
                likes_count: Number(d.likes_count || 0),
              }
            : item,
        ),
      );
    } catch (e) {
      Alert.alert("Could not update like", e?.message || "Try again");
    }
  }, []);

  const sendComment = useCallback(async () => {
    const reel = sheet?.reel;
    const content = draft.trim();
    if (!reel || !content) return;
    setDraft("");
    try {
      const d = await api(EP.reelComments(reel.id), {
        method: "POST",
        body: {
          content,
          parent_comment_id: replyTo?.id || null,
        },
      });
      setComments((l) => [
        {
          ...d.comment,
          parent_comment_id: replyTo?.id || null,
          likes_count: 0,
          liked: false,
        },
        ...l,
      ]);
      setReplyTo(null);
      dispatch(
        patchReel({
          id: reel.id,
          fields: { comment_count: (reel.comment_count || 0) + 1 },
        }),
      );
      setSheet(
        (s) =>
          s && {
            ...s,
            reel: { ...s.reel, comment_count: (s.reel.comment_count || 0) + 1 },
          },
      );
    } catch (e) {
      Alert.alert("Could not comment", e.message);
      setDraft(content);
    }
  }, [sheet, draft, dispatch, replyTo, setSheet]);

  const deleteComment = useCallback(
    async (c) => {
      const reel = sheet?.reel;
      if (!reel?.id || !c?.id) return;
      try {
        await api(EP.reelCommentDelete(reel.id, c.id), { method: "DELETE" });
        setComments((l) => l.filter((x) => x.id !== c.id));
        dispatch(
          patchReel({
            id: reel.id,
            fields: {
              comment_count: Math.max(0, (reel.comment_count || 1) - 1),
            },
          }),
        );
      } catch (e) {
        Alert.alert("Could not delete", e.message);
      }
    },
    [sheet, dispatch],
  );

  return {
    comments,
    cLoading,
    draft,
    setDraft,
    replyTo,
    setReplyTo,
    openComments,
    likeComment,
    sendComment,
    deleteComment,
  };
}
