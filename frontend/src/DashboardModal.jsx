import { useEffect, useRef } from "react";

export function DashboardModal({
  title,
  close,
  busy = false,
  className = "",
  children,
}) {
  const panel = useRef(null),
    closeAction = useRef(close);
  closeAction.current = close;
  useEffect(() => {
    const trigger = document.activeElement,
      previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focus = requestAnimationFrame(() =>
      (
        panel.current?.querySelector(
          "input:not([disabled]), select:not([disabled]), textarea:not([disabled])",
        ) || panel.current
      )?.focus(),
    );
    function keyboard(event) {
      const dialogs = document.querySelectorAll('.modal-backdrop .modal[role="dialog"]');
      if (dialogs[dialogs.length - 1] !== panel.current) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeAction.current();
      }
      if (event.key !== "Tab" || !panel.current) return;
      const items = [
        ...panel.current.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex="0"]',
        ),
      ].filter(
        (item) => !item.matches(":disabled") && item.getClientRects().length,
      );
      const first = items[0],
        last = items.at(-1);
      if (!first) {
        event.preventDefault();
        panel.current.focus();
      } else if (
        event.shiftKey &&
        (document.activeElement === first ||
          document.activeElement === panel.current)
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", keyboard);
    return () => {
      cancelAnimationFrame(focus);
      document.removeEventListener("keydown", keyboard);
      document.body.style.overflow = previousOverflow;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div className="modal-backdrop">
      <section
        ref={panel}
        className={`modal card ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <button
          type="button"
          className="modal-close"
          onClick={close}
          aria-label="Đóng"
          disabled={busy}
        >
          ×
        </button>
        <h2>{title}</h2>
        <fieldset className="dashboard-modal-content" disabled={busy}>
          {children}
        </fieldset>
      </section>
    </div>
  );
}
