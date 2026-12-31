import { useEffect, useState } from "react";
import { api } from "./client";

const BASE = "/api/content-music";

export const searchTracks = (q = "") => api(`${BASE}/tracks?q=${encodeURIComponent(q)}`);

const cache = new Map(); // "kind:id" -> track or null
const waiting = new Map(); // "kind:id" -> Set of listeners
let timer = null;

function publish(key, track) {
  cache.set(key, track);
  waiting.get(key)?.forEach((listener) => listener(track));
  waiting.delete(key);
}

// Badges that mount together are fetched in one request per content type.
async function flush() {
  timer = null;
  const byKind = {};
  for (const key of waiting.keys()) {
    const [kind, id] = key.split(":");
    (byKind[kind] ||= []).push(id);
  }
  for (const [kind, ids] of Object.entries(byKind)) {
    for (let i = 0; i < ids.length; i += 100) {
      const batch = ids.slice(i, i + 100);
      try {
        const data = await api(`${BASE}/${kind}?ids=${batch.join(",")}`);
        batch.forEach((id) => publish(`${kind}:${id}`, data.items?.[id] || null));
      } catch (error) {
        console.warn("[Music] Could not load:", error?.message);
        batch.forEach((id) => waiting.delete(`${kind}:${id}`));
      }
    }
  }
}

export function useContentMusic(kind, id) {
  const key = id == null ? null : `${kind}:${id}`;
  const [track, setTrack] = useState(() => cache.get(key) || null);

  useEffect(() => {
    if (!key) return undefined;
    setTrack(cache.get(key) || null);
    if (cache.has(key)) return undefined;
    const listeners = waiting.get(key) || new Set();
    listeners.add(setTrack);
    waiting.set(key, listeners);
    timer ||= setTimeout(flush, 80);
    return () => listeners.delete(setTrack);
  }, [key]);

  return track;
}

// Never throws: the content is already published when this runs.
export async function attachMusic(kind, id, track) {
  if (!track || id == null) return true;
  try {
    await api(`${BASE}/${kind}/${id}`, { method: "PUT", body: { track_id: track.id, start_seconds: track.start_seconds || 0 } });
    publish(`${kind}:${id}`, track);
    return true;
  } catch (error) {
    console.warn("[Music] Could not attach:", error?.message);
    return false;
  }
}
