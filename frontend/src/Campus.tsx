import { trackColor } from "./trackColors";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  House,
  CalendarDays,
  ListChecks,
  ChartNoAxesCombined,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Menu,
  Map,
  UsersRound,
  Share2,
  Medal,
  X,
} from "lucide-react";
import { Brand } from "./programs";
import {
  date,
  Directions,
  Empty,
  Tasks,
  TaskList,
  Tile,
  Workshops,
  roomName,
  type OpenMap,
} from "./learning";
import type { Student, Lesson } from "./model";
import desert from "./assets/labs.png";

import { Calendar } from "./Calendar";
const quickLinks = [
  ["home", "Главная", House],
  ["schedule", "Расписание", CalendarDays],
  ["exercises", "Задания", ListChecks],
  ["learning", "Прогресс", ChartNoAxesCombined],
  ["map", "Карта", Map],
] as const;

const pages = [
  ["home", "траектория"],
  ["wheel", "Колесо навыков"],
  ["exercises", "упражнения"],
  ["labs", "Learning Labs & воркшопы уровня 3"],
  ["portfolio", "Портфолио"],
  ["schedule", "Моё расписание"],
  ["learning", "Мой прогресс"],
  ["profile", "Личный кабинет"],
] as const;
// Keep the two-tone shapes from the original TUMO menu in the label colour.
const menuIcons = {
  profile: (
    <>
      <circle cx="15" cy="15" r="12" opacity=".16" />
      <circle cx="15" cy="11" r="4.25" />
      <path d="M7 22a8 6 0 0 1 16 0A10.7 10.7 0 0 1 7 22Z" />
    </>
  ),
  home: (
    <>
      <path
        d="M20 7 10 12.5 20 18 10 23.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        opacity=".3"
      />
      <circle cx="20" cy="7" r="3.5" />
      <circle cx="10" cy="12.5" r="3.5" />
      <circle cx="20" cy="18" r="3.5" />
      <circle cx="10" cy="23.5" r="3.5" />
    </>
  ),
  wheel: Array.from({ length: 8 }, (_, i) => (
    <rect
      key={i}
      x="13.25"
      y="2"
      width="3.5"
      height="5.5"
      rx="1.75"
      transform={"rotate(" + i * 45 + " 15 15)"}
    />
  )),
  exercises: (
    <>
      <rect x="5" y="5" width="9" height="9" rx="2" />
      <g opacity=".3">
        <rect x="16" y="5" width="9" height="9" rx="2" />
        <rect x="5" y="16" width="9" height="9" rx="2" />
        <rect x="16" y="16" width="9" height="9" rx="2" />
      </g>
    </>
  ),
  labs: (
    <>
      <path
        d="M2.5 7Q2.5 6 3.5 6Q9 6.4 13.5 9V23.5Q8.5 21.5 3.5 21.5Q2.5 21.5 2.5 20.5Z"
        opacity=".3"
      />
      <path d="M27.5 7Q27.5 6 26.5 6Q21 6.4 16.5 9V23.5Q21.5 21.5 26.5 21.5Q27.5 21.5 27.5 20.5Z" />
    </>
  ),
  portfolio: (
    <path
      fillRule="evenodd"
      d="M8 6h14a4 4 0 0 1 4 4v11a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4ZM6 21l5.5-7 5.5 7ZM23 13.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z"
    />
  ),
  schedule: (
    <>
      <circle cx="15" cy="16" r="11.25" opacity=".3" />
      <path
        d="M15 10v6l4.5 2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  learning: (
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 5v20h20" />
      <path d="M10 17l4.5-5 5 4.5 6-7.5" opacity=".3" />
    </g>
  ),
} satisfies Record<(typeof pages)[number][0], ReactNode>;

const tools = [
  ["map", "Карта", Map],
  ["friends", "Друзья", UsersRound],
  ["share", "Родителям", Share2],
] as const;
export const pageNames: Record<string, string> = Object.fromEntries(
  [...pages, ...tools].map(([k, label]) => [k, label]),
);
export function Campus({
  page,
  profile,
  children,
}: {
  page: string;
  profile: Student["profile"];
  children: ReactNode;
}) {
  const [mini, collapse] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  function close() {
    drawer.current?.close();
  }
  useEffect(() => {
    close();
    const wide = matchMedia("(min-width: 1101px)");
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, [page]);
  const initials = profile.first_name[0] + profile.last_name[0];
  const profileButton = (
    <button
      type="button"
      aria-label={`Мой профиль · ${initials}`}
      title="Личный кабинет"
      onClick={() => {
        close();
        if (page === "profile") window.scrollTo(0, 0);
        else location.hash = "profile";
      }}
    >
      <span className="avatar">{initials}</span>
    </button>
  );
  const brand = (
    <a href="#home" aria-label="На главную" onClick={close}>
      <Brand />
    </a>
  );
  function sidebar(mobile: boolean) {
    return (
      <div className="rail">
        <div className="railTop">
          {brand}
          {mobile ? (
            <button aria-label="Закрыть меню" onClick={close}>
              <X />
            </button>
          ) : (
            <button
              aria-label={mini ? "Развернуть меню" : "Свернуть меню"}
              aria-expanded={!mini}
              onClick={() => collapse(!mini)}
            >
              {mini ? <ChevronRight /> : <ChevronLeft />}
            </button>
          )}
        </div>
        <div role="navigation" aria-label="Разделы" className="routeList">
          {pages.map(([key, label]) => (
            <a
              href={"#" + key}
              key={key}
              onClick={close}
              title={label}
              aria-label={label}
              aria-current={page === key ? "page" : undefined}
            >
              <svg
                className="routeIcon"
                aria-hidden="true"
                viewBox="0 0 30 30"
                fill="currentColor"
              >
                {menuIcons[key]}
              </svg>
              <span>{label}</span>
            </a>
          ))}
        </div>
        <div className="railTools">
          {tools.map(([key, label, Icon]) => (
            <a
              key={key}
              href={"#" + key}
              aria-current={page === key ? "page" : undefined}
              onClick={close}
              aria-label={label}
              title={label}
            >
              <Icon />
              {mobile && <span>{label}</span>}
            </a>
          ))}
          {!mobile && profileButton}
        </div>
      </div>
    );
  }
  return (
    <div className={"campus" + (mini ? " narrow" : "")}>
      <aside className="desktopRail">{sidebar(false)}</aside>
      <div className="phoneTop">
        <button
          aria-label="Открыть меню"
          onClick={() => drawer.current?.showModal()}
        >
          <Menu />
        </button>
        {brand}
        {profileButton}
      </div>
      <dialog
        ref={drawer}
        aria-label="Меню"
        className="phoneRail"
        onClick={(e) => {
          if (e.target === drawer.current) close();
        }}
      >
        {sidebar(true)}
      </dialog>
      <div className="canvas">{children}</div>
      <div className="quickNav" role="navigation" aria-label="Быстрый доступ">
        {quickLinks.map(([key, label, Icon]) => (
          <a
            key={key}
            href={"#" + key}
            aria-current={page === key ? "page" : undefined}
            onClick={() => {
              if (page === key) window.scrollTo(0, 0);
            }}
          >
            <span>
              <Icon aria-hidden="true" />
            </span>
            {label}
          </a>
        ))}
      </div>
    </div>
  );
}

function weekday(l: Lesson) {
  const s = new Date(l.date + "T12:00:00Z").toLocaleDateString("ru-RU", {
    weekday: "long",
    timeZone: "UTC",
  });
  return s[0].toUpperCase() + s.slice(1);
}
const dayNames: Record<string, string> = {
  Пн: "Понедельник",
  Вт: "Вторник",
  Ср: "Среда",
  Чт: "Четверг",
  Пт: "Пятница",
  Сб: "Суббота",
  Вс: "Воскресенье",
};
export function Timetable({ data, map }: { data: Student; map: OpenMap }) {
  const groups = data.week.filter((l) => !l.room.startsWith("SL"));
  const study = data.week.filter((l) => l.room.startsWith("SL"));
  const self = study.length
    ? study.map((l) => ({
        day: weekday(l),
        time: l.time,
        room: l.room,
        title: l.title,
      }))
    : data.profile.pair_days
        .split(/[,;]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((day) => ({
          day: dayNames[day] || day,
          time: data.profile.pair_time,
          room: "SL",
          title: "Обычная пара вне воркшопа",
        }));
  function block(title: string, items: typeof self, qualifier?: string) {
    return (
      <section>
        <h2>
          {title}
          {qualifier && <small>{qualifier}</small>}
        </h2>
        <div className="slots">
          {items.map((l, i) => (
            <button
              key={l.day + i}
              onClick={() => map(l.room)}
              title={l.title + " · " + roomName(l.room)}
              aria-label={
                l.day +
                ", " +
                l.time +
                ", " +
                l.title +
                ", " +
                roomName(l.room) +
                " на карте"
              }
            >
              <b>{l.day}</b>
              <span>Tumo Astana</span>
              <strong>{l.time.replace(/\s*[-–]\s*/, " - ")}</strong>
            </button>
          ))}
          {!items.length && <Empty>На этой неделе занятий нет.</Empty>}
        </div>
      </section>
    );
  }
  return (
    <div className="timetable">
      <section className="weekPhone">
        <h2>Ближайшие 7 дней</h2>
        <div className="slots">
          {data.week.map((l, i) => (
            <button
              key={i}
              className={l.date === data.today ? "currentDay" : ""}
              onClick={() => map(l.room)}
            >
              <span>
                {l.date === data.today ? "Сегодня" : weekday(l)}, {date(l.date)}
              </span>
              <strong>{l.time.replace(/\s*[-–]\s*/, " – ")}</strong>
              <b>{l.title}</b>
              <em>
                <MapPin size={16} />
                {roomName(l.room)} · {l.floor} этаж <ChevronRight size={18} />
              </em>
            </button>
          ))}
          {!data.week.length && <Empty>На этой неделе занятий нет.</Empty>}
        </div>
      </section>
      <div className="regularSlots">
        {block(
          "Самообучение",
          self,
          !study.length && self.length ? "Вне воркшопа" : undefined,
        )}
        {block(
          "Во время участия в воркшопе",
          groups.map((l) => ({
            day: weekday(l),
            time: l.time,
            title: l.title,
            room: l.room,
          })),
        )}
      </div>
      <Calendar lessons={data.week} />
      {!study.length && self.length > 0 && (
        <details className="usualPair">
          <summary>Самообучение вне воркшопа</summary>
          {self.map((l) => (
            <p key={l.day}>
              {l.day} · {l.time}
            </p>
          ))}
        </details>
      )}
    </div>
  );
}
export function Labs({
  data,
  map,
  select,
}: {
  data: Student;
  map: OpenMap;
  select: (index: number, level?: number) => void;
}) {
  const labs = data.workshops.filter(
    (w) =>
      w.level === 3 && (w.status === "Ongoing" || w.status === "Subscribed"),
  );
  if (labs.length)
    return (
      <Workshops
        data={{ ...data, workshops: labs }}
        map={map}
        select={select}
      />
    );
  return (
    <div className="noLabs" role="status">
      <svg viewBox="721 299 143 124" aria-hidden="true">
        <image href={desert} width={1591} height={770} />
      </svg>
      <b>Упс!</b>
      <p>К сожалению, сейчас нет доступных воркшопов.</p>
    </div>
  );
}
export function Skills({
  data,
  select,
}: {
  data: Student;
  select: (i: number) => void;
}) {
  const items = data.directions;
  if (!items.length) return <Directions items={items} select={select} />;
  return (
    <div className="skillView">
      <section className="wheel">
        <div className="wheelCore">
          Мои
          <br />
          навыки
        </div>
        {items.map((d, i) => {
          const a = (i * 2 * Math.PI) / items.length - Math.PI / 2;
          return (
            <button
              key={d.skill}
              title={d.skill}
              aria-label={d.skill + " " + d.percent + "%"}
              onClick={() => select(i)}
              style={{
                left: 50 + 36 * Math.cos(a) + "%",
                top: 50 + 36 * Math.sin(a) + "%",
              }}
            >
              <svg aria-hidden="true" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="46" stroke="#eeeef0" />
                <circle
                  cx="50"
                  cy="50"
                  r="46"
                  stroke={trackColor(d.skill)}
                  pathLength="100"
                  strokeDasharray={d.percent + " 100"}
                />
              </svg>
              <Tile skill={d.skill} index={i} />
              <b>{d.percent}%</b>
            </button>
          );
        })}
      </section>
      <Directions items={items} select={select} />
    </div>
  );
}
export function Exercises({ data }: { data: Student }) {
  const [choice, set] = useState(0);
  const d = data.directions[choice];
  if (!d && data.introductory.length)
    return (
      <section className="card activityPage">
        <h2>Задания онбординга</h2>
        <p className="muted">
          Здесь собраны ваши первые работы по разным направлениям.
        </p>
        <TaskList items={data.introductory} />
      </section>
    );
  if (!d) return <Empty>Упражнения появятся после выбора направления.</Empty>;
  return (
    <section className="card activityPage">
      <div className="filters">
        {data.directions.map((item, i) => (
          <button
            key={item.skill}
            aria-pressed={choice === i}
            onClick={() => set(i)}
          >
            {item.skill}
          </button>
        ))}
      </div>
      <Tasks key={d.skill} direction={d} />
    </section>
  );
}
export function Portfolio({ data }: { data: Student }) {
  const complete = data.workshops.filter((w) => w.status === "Complete");
  const awards = data.portfolio;
  return (
    <div className="portfolio">
      <section className="card">
        <h2>Завершённые воркшопы</h2>
        {complete.length ? (
          complete.map((w) => (
            <p className="achievement" key={w.title + w.start_date}>
              <Medal />
              {w.title}
            </p>
          ))
        ) : (
          <Empty>Пока нет завершённых воркшопов.</Empty>
        )}
      </section>
      <section className="card">
        <h2>Принятые работы</h2>
        {awards.length ? (
          awards.map((a, i) => (
            <div className="direction" key={a.title + i}>
              <Tile skill={a.skill} />
              <div>
                <small>{a.skill}</small>
                <b>{a.title}</b>
              </div>
            </div>
          ))
        ) : (
          <Empty>Здесь появятся работы со статусом Award.</Empty>
        )}
      </section>
    </div>
  );
}
