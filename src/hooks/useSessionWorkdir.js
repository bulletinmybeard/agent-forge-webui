import { useEffect, useState } from "react";

/** Folder and host a CLI session was started in; null for web sessions and servers that don't store it. */
export default function useSessionWorkdir(sessionId) {
  const [info, setInfo] = useState(null);

  useEffect(() => {
    setInfo(null);
    if (!sessionId) return;
    let cancelled = false;
    fetch(`/api/sessions/${sessionId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (!cancelled && s?.workdir) setInfo({ workdir: s.workdir, host: s.workdir_host || "" });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  return info;
}
