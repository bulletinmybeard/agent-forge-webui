// CLI sessions carry the folder af was started in (`workdir`, `workdir_host`).

export const UNKNOWN_DIR = "Unknown directory";

/** `/Users/<name>/x` or `/home/<name>/x` → `~/x`. The client's home isn't known, so guess by prefix. */
export const homeRelative = (path) => (path || "").replace(/^\/(?:Users|home)\/[^/]+(?=\/|$)/, "~");

const lastActivity = (s) => Date.parse(s.updated_at || s.created_at || "") || 0;

/**
 * Groups sessions by folder (and host), newest activity first; sessions without a folder
 * (made before the server stored one) go last. The host shows only when there is more than one.
 */
export const groupByWorkdir = (sessions) => {
  const hosts = new Set(sessions.filter((s) => s.workdir).map((s) => s.workdir_host || ""));
  const showHost = hosts.size > 1;
  const groups = new Map();
  for (const s of sessions) {
    const key = s.workdir ? `${s.workdir_host || ""}\u0000${s.workdir}` : "";
    if (!groups.has(key)) {
      const path = s.workdir ? homeRelative(s.workdir) : UNKNOWN_DIR;
      const host = s.workdir_host || "";
      groups.set(key, {
        key,
        label: s.workdir && showHost && host ? `${host} · ${path}` : path,
        title: s.workdir ? [s.workdir, host].filter(Boolean).join(" on ") : "",
        items: [],
        latest: 0,
      });
    }
    const g = groups.get(key);
    g.items.push(s);
    g.latest = Math.max(g.latest, lastActivity(s));
  }
  return [...groups.values()].sort((a, b) => {
    if (!a.key !== !b.key) return a.key ? -1 : 1;
    return b.latest - a.latest;
  });
};
