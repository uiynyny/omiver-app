/** Formats API errors from POST /api/change-password, including DRF `detail` responses (e.g. 429/401). */
export const formatChangePasswordError = (err: unknown): string => {
  const e = err as { message?: string; detail?: string; password?: string[] } | null;
  if (Array.isArray(e?.password) && e.password.length > 0) {
    return e.password.join(' ');
  }
  return e?.message || e?.detail || 'Failed to change password. Please try again.';
};
