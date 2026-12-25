import { useLayoutEffect, useRef } from "react";
import { activeOwner, demo } from "./api";

const name = "tumo-session-change";
const bus =
  !demo && typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel(name)
    : null;

// Only invalidate other tabs. No account details, links or tokens leave this tab.
export function announceSessionChange() {
  if (demo) return;
  if (bus) bus.postMessage("invalidate");
  else {
    try {
      localStorage.setItem(name, String(Date.now()));
    } catch {
      /* The visibility check also works without browser storage. */
    }
  }
}

export function useSessionGuard(owner: string | undefined, exit: () => void) {
  const leave = useRef(exit);
  useLayoutEffect(() => {
    leave.current = exit;
  });
  useLayoutEffect(() => {
    if (demo) return;
    const root = document.documentElement;
    let revision = 0;
    let checking = false;
    function invalidate() {
      ++revision;
      leave.current();
    }
    function storage(e: StorageEvent) {
      if (e.key === name) invalidate();
    }
    function hide() {
      ++revision;
      checking = false;
      root.setAttribute("data-verifying", "");
    }
    async function verify() {
      if (!owner || checking || document.hidden) return;
      checking = true;
      const version = ++revision;
      try {
        const current = await activeOwner();
        if (version !== revision) return;
        if (current !== owner) return invalidate();
        root.removeAttribute("data-verifying");
      } catch {
        if (version === revision) invalidate();
      } finally {
        if (version === revision) checking = false;
      }
    }
    function visibility() {
      if (document.hidden) hide();
      else void verify();
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) visibility();
    }
    bus?.addEventListener("message", invalidate);
    window.addEventListener("storage", storage);
    if (owner) {
      if (document.hidden) hide();
      document.addEventListener("visibilitychange", visibility);
      window.addEventListener("pagehide", hide);
      window.addEventListener("pageshow", restore);
      window.addEventListener("focus", verify);
    }
    const timer = owner ? window.setInterval(verify, 60000) : undefined;
    return () => {
      ++revision;
      clearInterval(timer);
      bus?.removeEventListener("message", invalidate);
      window.removeEventListener("storage", storage);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("focus", verify);
      root.removeAttribute("data-verifying");
    };
  }, [owner]);
}
