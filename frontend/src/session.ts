import { useLayoutEffect, useRef, useState } from "react";
import { demo, verifySession } from "./api";

const name = "tumo-session-change";
const bus =
  !demo && typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel(name)
    : null;

function signal(event: "invalidate" | "activity") {
  if (demo) return;
  if (bus) bus.postMessage(event);
  else {
    try {
      localStorage.setItem(name, event + ":" + Date.now());
    } catch {
      /* Visibility checks also work without browser storage. */
    }
  }
}
export function announceSessionChange() {
  signal("invalidate");
}

export function useSessionGuard(
  owner: string | undefined,
  initialDeadline: number | undefined,
  exit: () => void,
) {
  const leave = useRef(exit);
  const resume = useRef(() => {});
  const [seconds, setSeconds] = useState(0);
  const [limitReached, setLimitReached] = useState(false);
  useLayoutEffect(() => {
    leave.current = exit;
  });
  useLayoutEffect(() => {
    if (demo) return;
    const root = document.documentElement;
    let disposed = false;
    let deadline = initialDeadline ?? 0;
    let pending = false;
    let queuedActivity = false;
    let lastSent = 0;
    let expiryTimer: number | undefined, activityTimer: number | undefined;
    const inputs = [
      "pointerdown",
      "keydown",
      "wheel",
      "touchmove",
      "input",
      "click",
    ];
    const hide = () => root.setAttribute("data-verifying", "");
    function invalidate() {
      if (disposed) return;
      disposed = true;
      hide();
      leave.current();
    }
    function schedule() {
      clearTimeout(expiryTimer);
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        hide();
        // A different tab may have renewed the session. Never log it out on a stale timer.
        void verify();
        return;
      }
      const warning = remaining <= 60000;
      setSeconds(warning ? Math.ceil(remaining / 1000) : 0);
      expiryTimer = window.setTimeout(
        schedule,
        warning ? Math.min(remaining, 1000) : remaining - 60000,
      );
    }
    async function verify(activity = false) {
      if (disposed || !owner) return;
      if (pending) {
        queuedActivity ||= activity;
        return;
      }
      pending = true;
      try {
        const current = await verifySession(activity);
        if (disposed) return;
        if (current.owner !== owner) return invalidate();
        deadline = current.deadline;
        if (activity) {
          setLimitReached(deadline - Date.now() <= 60000);
          signal("activity");
        }
        if (!document.hidden && deadline > Date.now())
          root.removeAttribute("data-verifying");
      } catch {
        invalidate();
      } finally {
        pending = false;
        if (!disposed) {
          const again = queuedActivity;
          queuedActivity = false;
          schedule();
          if (again && !document.hidden && deadline > Date.now())
            void verify(true);
        }
      }
    }
    function sendActivity() {
      clearTimeout(activityTimer);
      if (disposed || document.hidden || root.hasAttribute("data-verifying"))
        return;
      if (Date.now() >= deadline) {
        schedule();
        return;
      }
      lastSent = Date.now();
      void verify(true);
    }
    function input(event: Event) {
      if (!event.isTrusted || document.hidden || disposed) return;
      if (deadline <= Date.now()) {
        schedule();
        return;
      }
      if (event instanceof KeyboardEvent && event.repeat) return;
      // Once the warning appears only its explicit continue button renews access.
      if (deadline - Date.now() <= 60000) return;
      clearTimeout(activityTimer);
      if (Date.now() - lastSent > 30000) sendActivity();
      else activityTimer = window.setTimeout(sendActivity, 700);
    }
    function receive(event: string) {
      if (event === "invalidate") invalidate();
      if (event === "activity" && !document.hidden) void verify();
    }
    const message = (e: MessageEvent) => receive(e.data);
    function storage(e: StorageEvent) {
      if (e.key === name && e.newValue) receive(e.newValue.split(":")[0]);
    }
    function conceal() {
      clearTimeout(activityTimer);
      hide();
    }
    function check() {
      if (document.hidden) {
        conceal();
        return;
      }
      if (Date.now() >= deadline) hide();
      void verify();
    }
    function restore(e: PageTransitionEvent) {
      if (e.persisted) check();
    }
    bus?.addEventListener("message", message);
    window.addEventListener("storage", storage);
    if (owner && initialDeadline) {
      if (document.hidden) hide();
      resume.current = sendActivity;
      schedule();
      for (const type of inputs)
        window.addEventListener(type, input, { capture: true, passive: true });
      document.addEventListener("visibilitychange", check);
      window.addEventListener("focus", check);
      window.addEventListener("pagehide", conceal);
      window.addEventListener("pageshow", restore);
    }
    return () => {
      disposed = true;
      clearTimeout(expiryTimer);
      clearTimeout(activityTimer);
      bus?.removeEventListener("message", message);
      window.removeEventListener("storage", storage);
      for (const type of inputs) window.removeEventListener(type, input, true);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
      window.removeEventListener("pagehide", conceal);
      window.removeEventListener("pageshow", restore);
      root.removeAttribute("data-verifying");
    };
  }, [owner, initialDeadline]);
  return seconds
    ? { seconds, limitReached, resume: () => resume.current() }
    : null;
}
