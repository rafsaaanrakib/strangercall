/** Generate or retrieve an ephemeral session ID (stored in sessionStorage only) */
export function getSessionId(): string {
  if (typeof window === "undefined") return "";
  let id = sessionStorage.getItem("sc_session_id");
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem("sc_session_id", id);
  }
  return id;
}

/** Friendly display name derived from session ID */
export function getDisplayName(sessionId: string): string {
  const hash = sessionId.replace(/-/g, "").slice(0, 4).toUpperCase();
  return `Stranger #${hash}`;
}
