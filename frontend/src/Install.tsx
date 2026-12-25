import { useState, useEffect } from "react";
import { Smartphone } from "lucide-react";
import { Button } from "./components/ui/button";
import { Dialog } from "./learning";

type InstallEvent = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
let pending: InstallEvent | undefined;
let installed = false;
if (
  import.meta.env.PROD &&
  "serviceWorker" in navigator &&
  location.pathname === "/"
) {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    pending = event as InstallEvent;
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    pending = undefined;
  });
  void navigator.serviceWorker.register("/sw.js").catch(() => {
    console.warn("Не удалось подготовить страницу для работы без сети.");
  });
}

export function Install() {
  const [help, setHelp] = useState(false);
  const [hidden, hide] = useState(installed);
  useEffect(() => {
    const done = () => {
      hide(true);
      setHelp(false);
    };
    window.addEventListener("appinstalled", done);
    return () => window.removeEventListener("appinstalled", done);
  }, []);
  if (
    hidden ||
    matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone
  )
    return null;
  async function install() {
    const event = pending;
    if (event) {
      pending = undefined;
      try {
        await event.prompt();
        if ((await event.userChoice).outcome === "accepted") hide(true);
        return;
      } catch {
        /* Browser menu is also available. */
      }
    }
    setHelp(true);
  }
  return (
    <>
      <Button variant="outline" onClick={install}>
        <Smartphone />
        На главный экран
      </Button>
      {help && (
        <Dialog title="На главный экран" close={() => setHelp(false)}>
          <div className="installGuide">
            <p>
              <b>iPhone</b>Откройте кабинет в Safari. Нажмите «Поделиться» → «На
              экран Домой», затем «Добавить».
            </p>
            <p>
              <b>Android</b>Откройте меню Chrome ⋮ и выберите «Добавить на
              главный экран» или «Установить приложение».
            </p>
            <p className="muted">
              Для входа и просмотра данных нужен интернет. На общем устройстве
              выходите из аккаунта после занятия.
            </p>
          </div>
        </Dialog>
      )}
    </>
  );
}
