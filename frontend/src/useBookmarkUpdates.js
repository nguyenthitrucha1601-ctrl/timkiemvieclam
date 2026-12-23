import { useEffect } from "react";

const EVENT = "jobportal:bookmark-update";

export function publishBookmarkUpdate(id, saved) {
  window.dispatchEvent(
    new CustomEvent(EVENT, { detail: { id: Number(id), saved } }),
  );
}

export function useBookmarkUpdates(user, setSaved) {
  useEffect(() => {
    if (user?.role !== "CANDIDATE") return;
    function update({ detail }) {
      setSaved((current) => {
        const next = new Set(current);
        detail.saved ? next.add(detail.id) : next.delete(detail.id);
        return next;
      });
    }
    window.addEventListener(EVENT, update);
    return () => window.removeEventListener(EVENT, update);
  }, [user, setSaved]);
}
