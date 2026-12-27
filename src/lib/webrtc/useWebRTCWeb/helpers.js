// =========================================================
// HELPERS
// =========================================================
export const isValidUserId = (id) => {
  const value = Number(id);
  return Number.isSafeInteger(value) && value > 0;
};

export const getErrorMessage = (error, fallback) => {
  if (typeof error === "string") return error;
  return error?.message || fallback;
};
