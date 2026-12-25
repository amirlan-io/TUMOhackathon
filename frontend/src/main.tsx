import {
  Component,
  useState,
  useEffect,
  type ReactNode,
  type FormEvent,
} from "react";
import { createRoot } from "react-dom/client";
import {
  CalendarDays,
  Share2,
  ArrowRight,
  LogOut,
  LoaderCircle,
  UserRound,
  ArrowUpRight,
  Search,
} from "lucide-react";
import { LazyMotion, domAnimation, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { api, demo, message, session, sessionEvents } from "./api";
import { Failure } from "./failure";
import type { Student } from "./model";
import {
  date,
  Dialog,
  Hero,
  Attendance,
  Directions,
  Journal,
  Tasks,
  Workshops,
  Risk,
  Schedule,
  Empty,
} from "./learning";
import { Button } from "./components/ui/button";
import { Family, Share } from "./Sharing";
import { Brand, Learning } from "./programs";
import { Floor } from "./Floor";

import "@fontsource-variable/manrope/index.css";

import "./style.css";

import {
  Campus,
  Exercises,
  Labs,
  pageNames,
  Portfolio,
  Skills,
  Timetable,
} from "./Campus";
import "./campus.css";
function Login({ done }: { done: () => void }) {
  const [busy, setBusy] = useState(false),
    [error, fail] = useState("");
  async function enter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    fail("");
    try {
      await api.login(
        String(form.get("username") || "").trim(),
        String(form.get("password") || ""),
      );
      done();
    } catch (e) {
      fail(
        e instanceof Failure && e.status === 401
          ? "Проверьте логин и пароль."
          : message(e),
      );
      setBusy(false);
    }
  }
  return (
    <div className="login">
      <Brand interactive />
      <div className="signin">
        <form onSubmit={enter} autoComplete={demo ? "off" : "on"}>
          <h1>Вход для ученика</h1>
          {demo && <p>Демоверсия · Вход без ввода личных данных</p>}
          <label>
            Логин
            <input
              name="username"
              autoComplete={demo ? "off" : "username"}
              readOnly={demo}
              required={!demo}
              pattern=".*\S.*"
            />
          </label>
          <label>
            Пароль
            <input
              type="password"
              name="password"
              autoComplete={demo ? "off" : "current-password"}
              readOnly={demo}
              required={!demo}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <Button type="submit" disabled={busy}>
            {busy ? "Входим…" : "Войти"}
            <ArrowRight />
          </Button>
        </form>
      </div>
    </div>
  );
}
function Friends({ data }: { data: Student }) {
  const [q, set] = useState("");
  const list = data.friends.filter((f) =>
    f.name.toLocaleLowerCase().includes(q.toLocaleLowerCase().trim()),
  );
  return (
    <section className="card">
      <label className="search">
        <Search />
        <input
          type="search"
          value={q}
          onChange={(e) => set(e.target.value)}
          placeholder="Найти друга"
          aria-label="Найти друга"
        />
      </label>
      <div className="friendList">
        {list.map((f, i) => (
          <div key={i}>
            <span className={"avatar c" + (i % 4)}>{f.name[0]}</span>
            <b>{f.name}</b>
          </div>
        ))}
      </div>
      {!list.length && (
        <Empty>
          {q ? "Никого не нашли. Проверьте имя." : "Список друзей пока пуст."}
        </Empty>
      )}
    </section>
  );
}
function Dashboard({ route, goLogin }: { route: string; goLogin: () => void }) {
  const [data, set] = useState<Student>(),
    [failed, fail] = useState(""),
    [attempt, retry] = useState(0),
    [modal, open] = useState(""),
    [index, choose] = useState(0),
    [level, filter] = useState<number>(),
    [query, setRoom] = useState(""),
    [exitError, setError] = useState("");
  const reduced = useReducedMotion();
  useEffect(() => {
    let active = true;
    api
      .me()
      .then((x) => {
        if (active) set(x);
      })
      .catch((e) => {
        if (active) {
          if (e instanceof Failure && e.status === 401) goLogin();
          else fail(message(e));
        }
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  const learnerId = data?.learnerId;
  useEffect(() => {
    if (demo || !learnerId) return;
    let active = true;
    async function verify() {
      try {
        const current = await session();
        if (active && current.id !== learnerId) goLogin();
      } catch (e) {
        if (active && e instanceof Failure && e.status === 401) goLogin();
      }
    }
    const timer = setInterval(verify, 60000);
    window.addEventListener("focus", verify);
    window.addEventListener("pageshow", verify);
    sessionEvents?.addEventListener("message", verify);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", verify);
      window.removeEventListener("pageshow", verify);
      sessionEvents?.removeEventListener("message", verify);
    };
  }, [learnerId]);
  useEffect(() => {
    open("");
    window.scrollTo(0, 0);
  }, [route]);
  if (failed)
    return (
      <main>
        <Brand />
        <section className="card mt-8">
          <p role="alert">{failed}</p>
          <Button
            onClick={() => {
              fail("");
              retry(attempt + 1);
            }}
          >
            Повторить
          </Button>
        </section>
      </main>
    );
  if (!data)
    return (
      <main role="status" className="loading">
        <LoaderCircle className="animate-spin" />
        Загружаем ваш путь…
      </main>
    );
  const p = data.profile;
  const page = Object.hasOwn(pageNames, route) ? route : "home";
  function select(i: number, l?: number) {
    choose(i);
    filter(l);
    open("tasks");
  }
  function map(r: string) {
    setRoom(r);
    location.hash = "map";
  }
  async function logout() {
    try {
      await api.logout();
      goLogin();
    } catch (e) {
      if (e instanceof Failure && e.status === 401) goLogin();
      else setError(message(e));
    }
  }
  const profile = (
    <>
      <div className="row">
        <h3>
          {p.first_name} {p.last_name}
        </h3>
        <span className={"pill " + p.status}>{p.status}</span>
      </div>
      <dl>
        {[
          ["Этап", p.stage],
          ["Коуч", p.learning_coach],
          ["Моя пара", p.pair_days + " · " + p.pair_time],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <Risk data={data} />
      <Button asChild variant="outline">
        <a href="#share" onClick={() => open("")}>
          <Share2 />
          Родителям
        </a>
      </Button>
      <Button variant="ghost" onClick={logout}>
        <LogOut />
        Выйти
      </Button>
      {exitError && <p role="alert">{exitError}</p>}
    </>
  );
  const directions = <Directions items={data.directions} select={select} />;
  const courses = <Workshops data={data} map={map} select={select} />;
  return (
    <Campus page={page} profile={p} open={() => open("profile")}>
      <LazyMotion features={domAnimation}>
        <m.main
          key={page}
          data-page={page}
          initial={reduced ? false : { opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.17 }}
        >
          <div className="title">
            <h1>
              {page === "home" ? (
                <>
                  Привет, {p.first_name}!
                  <svg className="rays" viewBox="0 0 40 38" fill="none">
                    <path
                      d="M6 19 12 3M16 23 32 10M20 32l16-2"
                      stroke="currentColor"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                  </svg>
                </>
              ) : (
                pageNames[page]
              )}
            </h1>
            {page === "home" && (
              <span>
                <CalendarDays />
                {date(data.today, true)}
              </span>
            )}
          </div>
          {data.freezeRisk && page === "home" && <Risk data={data} />}
          {page === "home" && (
            <div className="gridMain overview">
              <Hero lesson={data.nextLesson} today={data.today} map={map} />
              <Attendance
                stats={data.attendance}
                open={() => open("journal")}
              />
              {directions}
              <Schedule data={data} map={map} compact />
              <section className="card profileRow">
                <UserRound />
                <div>
                  <small>Ваш коуч</small>
                  <b>{p.learning_coach}</b>
                </div>
                <span className={"pill " + p.status}>{p.status}</span>
                <button
                  className="circle"
                  aria-label="Подробнее о профиле"
                  onClick={() => open("profile")}
                >
                  <ArrowUpRight />
                </button>
              </section>
              <div className="card">
                {!data.freezeRisk ? (
                  <Risk data={data} />
                ) : (
                  <button onClick={() => open("journal")}>
                    Проверить посещения →
                  </button>
                )}
              </div>
            </div>
          )}
          {page === "learning" && (
            <Learning>
              <div className="gridMain">
                {courses}
                {directions}
              </div>
            </Learning>
          )}
          {page === "schedule" && <Timetable data={data} map={map} />}
          {page === "wheel" && <Skills data={data} select={select} />}
          {page === "exercises" && <Exercises data={data} />}
          {page === "portfolio" && <Portfolio data={data} />}
          {page === "labs" && <Labs data={data} map={map} select={select} />}
          {page === "map" && (
            <Floor initial={query || data.nextLesson?.room || "SL"} />
          )}
          {page === "friends" && <Friends data={data} />}
          {page === "share" && (
            <Share
              links={data.parentLinks}
              update={(parentLinks) => set({ ...data, parentLinks })}
              expired={goLogin}
            />
          )}
          {demo && page === "home" && (
            <footer>Демоверсия · Вымышленные данные</footer>
          )}
        </m.main>
      </LazyMotion>
      {modal && (
        <Dialog
          close={() => open("")}
          title={
            modal === "tasks"
              ? data.directions[index].skill
              : modal === "journal"
                ? "Журнал посещений"
                : "Мой профиль"
          }
        >
          {modal === "tasks" ? (
            <Tasks direction={data.directions[index]} level={level} />
          ) : modal === "journal" ? (
            <Journal data={data} />
          ) : (
            profile
          )}
        </Dialog>
      )}
    </Campus>
  );
}
function App() {
  const [route, change] = useState(location.hash.slice(1)),
    [login, show] = useState(false);
  useEffect(() => {
    const read = () => change(location.hash.slice(1));
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  if (location.pathname === "/parent" || (demo && route.startsWith("parent/")))
    return (
      <>
        <header>
          <div className="bar">
            <Brand />
          </div>
        </header>
        <Family
          key={route}
          token={location.pathname === "/parent" ? route : route.slice(7)}
        />
      </>
    );
  if (login) return <Login done={() => show(false)} />;
  return (
    <Dashboard
      route={route}
      goLogin={() => {
        history.replaceState(null, "", location.pathname);
        change("");
        show(true);
      }}
    />
  );
}
class Boundary extends Component<{ children: ReactNode }> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <main>
        <p role="alert">Не удалось показать данные.</p>
        <Button onClick={() => location.reload()}>Обновить</Button>
      </main>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById("root")!).render(
  <Boundary>
    <App />
  </Boundary>,
);
