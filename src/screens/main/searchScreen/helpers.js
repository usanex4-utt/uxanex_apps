export const HINT = "Search people";

export const TILE_RATIO = 1.33;

export const GRID_COLS = 3;

export const TILE_GAP = 2;

/* =====================================================
   HELPERS
===================================================== */
export function status(u) {
  if (u.is_self || u.connection_status === "self") {
    return "self";
  }

  if (u.is_connected || u.connection_status === "connected") {
    return "connected";
  }

  if (u.request_sent || u.connection_status === "pending_sent") {
    return "pending_sent";
  }

  if (u.request_received || u.connection_status === "pending_received") {
    return "pending_received";
  }

  return "none";
}

export const fmt = (n) => {
  n = Number(n) || 0;

  if (n >= 1e6) {
    return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, "")}M`;
  }

  if (n >= 1e3) {
    return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, "")}K`;
  }

  return String(n);
};
