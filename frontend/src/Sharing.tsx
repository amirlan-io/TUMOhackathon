import { trackColor } from "./trackColors";
import { useEffect, useState } from "react";
import { api, demo, message } from "./api";
import { Failure } from "./failure";
import type { ParentLink, Parent } from "./model";
import { Button } from "./components/ui/button";
import {
  Copy,
  ShieldCheck,
  Link2,
  Trash2,
  Medal,
  ArrowUpRight,
} from "lucide-react";
import { date, Empty } from "./learning";
// The record ID is separate from the secret URL token. Position changes after revocation.
function linkCode(id: string) {
  return id.slice(-8).toUpperCase();
}

export function Share({
  links,
  update,
  expired,
}: {
  links: ParentLink[];
  update: (links: ParentLink[]) => void;
  expired: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [note, setNote] = useState(""),
    [confirm, setConfirm] = useState("");
  const ordered = [...links].sort(
    (a, b) =>
      b.expiresAt.localeCompare(a.expiresAt) || a.id.localeCompare(b.id),
  );
  async function change(id?: string) {
    setBusy(true);
    setNote("");
    try {
      if (id) {
        await api.revoke(id);
        update(links.filter((l) => l.id !== id));
        setNote("Доступ отозван");
      } else {
        const link = await api.create();
        update([link, ...links]);
        setNote("Ссылка " + linkCode(link.id) + " создана");
      }
      setConfirm("");
    } catch (e) {
      if (e instanceof Failure && e.status === 401) expired();
      else if (id && e instanceof Failure && e.status === 404) {
        update(links.filter((l) => l.id !== id));
        setConfirm("");
        setNote("Эта ссылка уже недействительна.");
      } else setNote(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="card share">
      <h2>
        <ShieldCheck />
        Доступ для родителей
      </h2>
      <p>
        По ссылке видны только имя, посещаемость, прогресс и завершённые
        воркшопы. Друзья, попытки и комментарии остаются личными.
      </p>
      <p>
        Отправляйте ссылку только тем, кому доверяете. Любой, кто её получит,
        сможет открыть сводку до окончания срока или отзыва доступа.
      </p>
      {!demo && ["127.0.0.1", "localhost"].includes(location.hostname) && (
        <p className="notice">
          Локальная версия. Ссылка откроется только на этом компьютере.
        </p>
      )}
      {demo && (
        <p className="notice">Демо · Ссылки работают только в этом браузере.</p>
      )}
      <Button onClick={() => change()} disabled={busy}>
        <Link2 />
        {busy ? "Подождите…" : "Создать ссылку"}
      </Button>
      <p role="status">{note}</p>
      {!links.length && <Empty>Активных ссылок нет.</Empty>}
      {ordered.map((l) => {
        const url = l.url ? new URL(l.url, location.origin) : null;
        const safe =
          url &&
          url.origin === location.origin &&
          url.protocol === location.protocol &&
          ((url.pathname === "/parent" && url.hash.length > 1) ||
            (demo && url.hash.startsWith("#parent/")))
            ? url.href
            : "";
        return (
          <article key={l.id}>
            <h3>Ссылка · {linkCode(l.id)}</h3>
            <small>
              До{" "}
              {new Date(l.expiresAt).toLocaleString("ru-RU", {
                timeZone: "Asia/Almaty",
              })}{" "}
              · Астана
            </small>
            {confirm === l.id && (
              <p role="status">Отозвать доступ по ссылке {linkCode(l.id)}?</p>
            )}
            <div className="flex flex-wrap gap-2 mt-3">
              {safe ? (
                <>
                  <Button
                    variant="outline"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(safe);
                        setNote("Ссылка скопирована");
                      } catch {
                        setNote(
                          "Не удалось скопировать. Скопируйте адрес кнопки «Открыть».",
                        );
                      }
                    }}
                  >
                    <Copy />
                    Скопировать
                  </Button>
                  <Button variant="outline" asChild>
                    <a href={safe} target="_blank" rel="noreferrer">
                      Открыть
                      <ArrowUpRight />
                    </a>
                  </Button>
                </>
              ) : (
                <small>Для повторной отправки создайте новую ссылку.</small>
              )}
              {confirm === l.id ? (
                <>
                  <Button
                    variant="destructive"
                    disabled={busy}
                    onClick={() => change(l.id)}
                  >
                    Подтвердить отзыв
                  </Button>
                  <Button variant="outline" onClick={() => setConfirm("")}>
                    Отмена
                  </Button>
                </>
              ) : (
                <Button variant="ghost" onClick={() => setConfirm(l.id)}>
                  <Trash2 />
                  Отозвать
                </Button>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
}
export function Family({ token }: { token: string }) {
  const [data, set] = useState<Parent>(),
    [error, fail] = useState(""),
    [retry, reload] = useState(0);
  useEffect(() => {
    let active = true,
      pending = false;
    async function refresh() {
      if (pending) return;
      pending = true;
      try {
        if (!token) throw new Failure(410);
        const x = await api.parent(token);
        if (active) {
          set(x);
          fail("");
        }
      } catch (e) {
        if (active) {
          set(undefined);
          fail(
            e instanceof Failure && [401, 403, 404, 410].includes(e.status)
              ? "Ссылка недействительна, истекла или отозвана. Попросите ученика создать новую."
              : message(e),
          );
        }
      } finally {
        pending = false;
      }
    }
    refresh();
    const timer = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [retry, token]);
  return (
    <main className="family">
      <small className="eyebrow">
        Для родителей · Только просмотр {demo && "· Демо"}
      </small>
      {error ? (
        <div className="card mt-6">
          <p role="alert">{error}</p>
          <Button
            onClick={() => {
              fail("");
              reload(retry + 1);
            }}
          >
            Повторить
          </Button>
        </div>
      ) : data ? (
        <>
          <div className="title">
            <h1>{data.name} в TUMO</h1>
            <span>{date(data.today, true)}</span>
          </div>
          <div className="gridMain">
            <section className="card">
              <h2>Подготовка к воркшопам</h2>
              {[data.currentWorkshop, data.nextWorkshop].map((w, i) => (
                <article className="work" key={i}>
                  <small>{i ? "Следующий" : "Текущий"}</small>
                  {w ? (
                    <>
                      <h3>{w.title}</h3>
                      <p>
                        Принято обязательных заданий: {w.passed} из {w.total}
                      </p>
                      {w.total > 0 && (
                        <progress
                          style={{
                            color: trackColor(w.title),
                            accentColor: trackColor(w.title),
                          }}
                          className="w-full"
                          aria-label={w.title}
                          value={w.passed}
                          max={w.total}
                        />
                      )}
                    </>
                  ) : (
                    <Empty>Нет записи на воркшоп.</Empty>
                  )}
                </article>
              ))}
            </section>
            <div className="stack">
              <section className="card">
                <h2>Посещаемость</h2>
                <strong className="block text-4xl mt-3">
                  {data.attendancePercentage === null
                    ? "Нет данных"
                    : data.attendancePercentage + "%"}
                </strong>
              </section>
              <section className="card">
                <h2>Завершённые воркшопы</h2>
                <p className="achievement text-3xl">
                  <Medal />
                  {data.completedWorkshops}
                </p>
              </section>
            </div>
          </div>
        </>
      ) : (
        <p role="status">Загружаем сводку…</p>
      )}
    </main>
  );
}
