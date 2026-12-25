import { trackColor } from "./trackColors";
import { programs, ProgramIcon } from "./programData";
import { useState, useLayoutEffect, useRef, type ReactNode } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  ChevronDown,
  MapPin,
  Clock3,
  UserRound,
  X,
  CalendarDays,
  TriangleAlert,
  CheckCircle2,
  GraduationCap,
  Monitor,
} from "lucide-react";
import { PieChart, Pie, Cell } from "recharts";
import type {
  Student,
  Summary,
  Direction,
  Activity,
  Lesson,
  Stats,
  Workshop,
} from "./model";
import { Button } from "./components/ui/button";
import art from "./assets/studio.svg";

export function date(s: string, full = false) {
  const formatted = new Date(s + "T12:00:00")
    .toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
      ...(full ? { weekday: "long", year: "numeric" } : {}),
    })
    .replace(" г.", "");
  return formatted[0].toUpperCase() + formatted.slice(1);
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Close while the dialog is still mounted so the browser can restore focus.
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogBody">
        <div className="row">
          <h2>{title}</h2>
          <Button variant="ghost" aria-label="Закрыть" onClick={close}>
            <X />
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
export function Tile({ skill, index = 0 }: { skill: string; index?: number }) {
  const item = programs.find((p) => p.name === skill);
  if (item)
    return (
      <span className="tile">
        <ProgramIcon program={item} />
      </span>
    );
  if (skill === "Веб-разработка")
    return (
      <span
        className="tile webTrack"
        style={{ backgroundColor: trackColor(skill) }}
      >
        <Monitor />
      </span>
    );
  const Icon = GraduationCap;
  return (
    <span className={"tile c" + (index % 4)}>
      <Icon />
    </span>
  );
}
export function Directions({
  items,
  select,
}: {
  items: Summary[];
  select?: (i: number) => void;
}) {
  return (
    <section className="card directions">
      <div className="row">
        <h2>{select ? "Мои направления" : "Направления"}</h2>
        {select && location.hash !== "#learning" && (
          <a href="#learning" className="textLink">
            Подробнее <ArrowUpRight />
          </a>
        )}
      </div>
      {!items.length && (
        <Empty>
          Направления ещё не выбраны. На онбординге можно попробовать все 11.
        </Empty>
      )}
      {items.map((item, i) => {
        const content = (
          <>
            <Tile skill={item.skill} index={i} />
            <div className="grow">
              <div className="row">
                <b>{item.skill}</b>
                <span className="small">
                  {item.done} из {item.total}
                </span>
              </div>
              <div
                className="track"
                role="progressbar"
                aria-label={item.skill}
                aria-valuenow={item.percent}
              >
                <div
                  style={{
                    width: item.percent + "%",
                    backgroundColor: trackColor(item.skill),
                  }}
                />
              </div>
            </div>
          </>
        );
        return select ? (
          <button
            className="direction"
            key={item.skill}
            onClick={() => select(i)}
          >
            {content}
            <ChevronRight />
          </button>
        ) : (
          <div className="direction" key={item.skill}>
            {content}
          </div>
        );
      })}
    </section>
  );
}
export function Tasks({
  direction,
  level,
  priority,
}: {
  direction: Direction;
  level?: number;
  priority?: Activity;
}) {
  const [filter, set] = useState(level ? "Level " + level : "Все");
  const visible = direction.activities.filter(
    (a) =>
      filter === "Все" ||
      (filter === "Осталось"
        ? a.state !== "Award"
        : a.prerequisite_for === filter),
  );
  return (
    <>
      <p className="muted">
        Принято активностей — {direction.done} из {direction.total}. Для записи
        выберите уровень и проверьте обязательные задания.
      </p>
      <div className="filters">
        {["Все", "Level 1", "Level 2", "Осталось"].map((x) => (
          <button key={x} aria-pressed={x === filter} onClick={() => set(x)}>
            {x}
          </button>
        ))}
      </div>
      {!visible.length && <Empty>В этом разделе заданий нет.</Empty>}
      <TaskList items={visible} priority={priority} />
    </>
  );
}
export function TaskList({
  items,
  priority,
}: {
  items: (Activity & { skill?: string })[];
  priority?: Activity & { skill?: string };
}) {
  // Keep the list from the server intact when opening a task from the assistant.
  const visible =
    priority && items.includes(priority)
      ? [priority, ...items.filter((item) => item !== priority)]
      : items;
  return (
    <>
      {visible.map((a, i) => (
        <details key={a.title + i} open={a === priority || undefined}>
          <summary>
            <div className="grow">
              <small>
                {a.prerequisite_for
                  ? "Обязательно для " + a.prerequisite_for
                  : (a.skill ?? a.branch)}
              </small>
              <b>{a.title}</b>
            </div>
            <span className={"pill " + a.state}>
              {
                {
                  Award: "Принято",
                  Reject: "Доработать",
                  Blocked: "Заблокировано",
                  New: "Не начато",
                  Pending: "На проверке",
                }[a.state]
              }
            </span>
            <ChevronDown />
          </summary>
          {a.state === "Blocked" && (
            <p>
              Обратитесь к коучу, чтобы разобрать замечания и узнать, как снять
              блокировку.
            </p>
          )}
          {!a.attempts.length && <p>Попыток пока нет.</p>}
          {a.attempts.map((t) => (
            <div className="attempt" key={t.attempt}>
              <b>
                Попытка {t.attempt} · {t.status}
              </b>{" "}
              {t.submitted && " · " + date(t.submitted)}
              <p>{t.wl_feedback}</p>
            </div>
          ))}
        </details>
      ))}
    </>
  );
}
export const workshopStatus = {
  Complete: "Завершён",
  Incomplete: "Не завершён",
  Withdrawn: "Запись отменена",
  Participated: "Участие без завершения",
  Ongoing: "Сейчас",
  Subscribed: "Далее",
};
export type OpenMap = (room: string) => void;
export function Workshops({
  data,
  map,
  select,
}: {
  data: Student;
  map: OpenMap;
  select: (i: number, level?: number) => void;
}) {
  function item(w: Workshop) {
    const i = data.directions.findIndex((d) => d.skill === w.skill);
    return (
      <article className="work" key={w.title + w.start_date}>
        <div className="row">
          <h3 className="workName">
            <Tile skill={w.skill} />
            {w.title}
          </h3>
          <span className={"pill " + w.status}>{workshopStatus[w.status]}</span>
        </div>
        <p>
          <CalendarDays />
          {date(w.start_date)} – {date(w.end_date)} · {w.days}
        </p>
        <p>
          <Clock3 />
          {w.time}
        </p>
        <p>
          <UserRound />
          {w.workshop_leader}
        </p>
        {w.prerequisites && (
          <details className="mb-3">
            <summary>
              Принято обязательных заданий: {w.passed} из {w.total}
              <ChevronDown />
            </summary>
            {w.prerequisites.map((a, i) => (
              <div key={i} className="entry row">
                <span>{a.title}</span>
                <span className={"pill " + a.state}>
                  {
                    {
                      Award: "Принято",
                      Reject: "Доработать",
                      Blocked: "Блокировка",
                      New: "Не начато",
                      Pending: "На проверке",
                    }[a.state]
                  }
                </span>
              </div>
            ))}
          </details>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => map(w.room)}>
            <MapPin />
            {roomName(w.room)}
          </Button>
          {i >= 0 && (
            <Button onClick={() => select(i, w.level)}>
              Пререквизиты
              <ChevronRight />
            </Button>
          )}
        </div>
      </article>
    );
  }
  const history = data.workshops.filter(
    (w) => !["Subscribed", "Ongoing"].includes(w.status),
  );
  return (
    <section className="card">
      <h2>Воркшопы</h2>
      {["Ongoing", "Subscribed"].map((s) => {
        const group = data.workshops.filter((w) => w.status === s);
        return group.length ? (
          group.map(item)
        ) : (
          <Empty key={s}>
            {s === "Ongoing"
              ? "Текущего воркшопа нет"
              : "Нет записи на следующий воркшоп"}
          </Empty>
        );
      })}
      <h3 className="mt-5">История</h3>
      {history.length ? (
        history.map(item)
      ) : (
        <Empty>Здесь появятся прошлые воркшопы.</Empty>
      )}
    </section>
  );
}
export function roomName(r: string) {
  return r.startsWith("SL")
    ? "Зона " + r
    : /^\d+$/.test(r)
      ? "Кабинет " + r
      : r;
}
export function Hero({
  lesson: l,
  today,
  map,
}: {
  lesson: Lesson | null;
  today: string;
  map: OpenMap;
}) {
  return (
    <section className="hero">
      <img src={art} alt="" />
      <div>
        <div className="tag">
          <span className="dot" /> Ближайшее занятие
        </div>
        <h2>{l?.title || "Занятий пока нет"}</h2>
        {l ? (
          <>
            <p>
              <Clock3 />
              {l.date === today ? "Сегодня" : date(l.date)}, {l.time}
            </p>
            <p>
              <MapPin />
              {roomName(l.room)} · {l.floor} этаж
            </p>
            <Button onClick={() => map(l.room)}>
              Показать на карте
              <ArrowUpRight />
            </Button>
          </>
        ) : (
          <Button asChild>
            <a href="#schedule">
              Расписание
              <ArrowUpRight />
            </a>
          </Button>
        )}
      </div>
    </section>
  );
}
const marks = {
  present: "Посещения",
  late: "Опоздания",
  absent: "Пропуски",
  excused: "По уважительной",
};
const keys = Object.keys(marks) as (keyof typeof marks)[];
const colors = ["var(--brand)", "#f0ad4e", "#f04438", "#c0c5d1"];
export function Attendance({
  stats,
  open,
}: {
  stats: Stats[];
  open?: (period: string) => void;
}) {
  const [idx, set] = useState(0);
  const s = stats[idx];
  const data = keys.map((k, i) => ({
    value: s?.[k],
    name: marks[k],
    color: colors[i],
  }));
  return (
    <section className="card attendance">
      <div className="row">
        <h2>Посещаемость</h2>
        {open && (
          <button
            aria-label="Журнал посещений"
            className="circle"
            onClick={() => open(s?.month ?? "all")}
          >
            <ArrowUpRight />
          </button>
        )}
      </div>
      {s ? (
        <>
          <div className="stats">
            <div className="chart">
              <PieChart width={146} height={146}>
                <Pie
                  data={data}
                  dataKey="value"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={69}
                  stroke="none"
                  startAngle={90}
                  endAngle={-270}
                  isAnimationActive={false}
                >
                  {data.map((x) => (
                    <Cell key={x.name} fill={x.color} />
                  ))}
                </Pie>
              </PieChart>
              <strong>{s.percent === null ? "—" : s.percent + "%"}</strong>
            </div>
            <div className="legend">
              {data.map((x) => (
                <div key={x.name}>
                  <i style={{ background: x.color }} />
                  {x.name}
                  <b>{x.value}</b>
                </div>
              ))}
            </div>
          </div>
          {stats.length > 1 ? (
            <div className="filters">
              {stats.map((x, i) => (
                <button
                  key={x.period}
                  aria-pressed={i === idx}
                  onClick={() => set(i)}
                >
                  {x.period}
                </button>
              ))}
            </div>
          ) : (
            <small>{s.period}</small>
          )}
        </>
      ) : (
        <Empty>Посещений пока нет.</Empty>
      )}
    </section>
  );
}
export function Journal({ data, initial }: { data: Student; initial: string }) {
  const [period, setPeriod] = useState(initial);
  const [absences, onlyAbsences] = useState(false);
  const filters = [
    { key: "all", label: "Всё время" },
    ...data.attendance.flatMap((s) =>
      s.month ? [{ key: s.month, label: s.period }] : [],
    ),
    ...(data.freezeRisk ? [{ key: "freeze", label: "8–21 дек." }] : []),
  ];
  // This is a view of the supplied attendance marks. The server owns all rates and Freeze decisions.
  const visible = data.marks.filter((m) => {
    if (absences && m.status !== "absent") return false;
    if (period === "freeze")
      return m.date >= "2026-12-08" && m.date <= "2026-12-21";
    return period === "all" || m.date.slice(0, 7) === period;
  });
  return (
    <>
      <p className="muted">
        {period === "freeze"
          ? "Для проверки Freeze учитываются посещения и опоздания с 8 по 21 декабря включительно. Статус Freeze проверяется отдельно."
          : "В процент входят посещения и опоздания. Занятия с уважительной причиной исключены из расчёта."}
      </p>
      <div
        className="filters journalFilters"
        role="group"
        aria-label="Период журнала"
      >
        {filters.map(({ key, label }) => (
          <button
            key={key}
            aria-pressed={period === key}
            onClick={() => setPeriod(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <label className="onlyAbsences">
        <input
          type="checkbox"
          checked={absences}
          onChange={(e) => onlyAbsences(e.target.checked)}
        />
        Только пропуски
      </label>
      {!visible.length && (
        <Empty>
          {absences
            ? "За этот период пропусков нет."
            : "За этот период отметок нет."}
        </Empty>
      )}
      {visible.reverse().map((m, i) => (
        <div className="entry row journalMark" key={i} data-status={m.status}>
          <span>
            <time dateTime={m.date}>{date(m.date)}</time> ·{" "}
            {m.mode === "Self-learning"
              ? "Самообучение"
              : m.mode === "Workshop"
                ? "Воркшоп"
                : m.mode}
          </span>
          <b>
            {
              {
                present: "На месте",
                late: "Опоздание",
                absent: "Пропуск",
                excused: "Уважительная причина",
              }[m.status]
            }
          </b>
        </div>
      ))}
    </>
  );
}
export function Risk({ data, review }: { data: Student; review?: () => void }) {
  return data.freezeRisk ? (
    <aside className="warning">
      <TriangleAlert />
      <div>
        <b>
          {data.profile.status === "Freeze"
            ? "Аккаунт заморожен"
            : "Есть риск Freeze"}
        </b>
        <p>
          {data.profile.status === "Freeze"
            ? "Уточните причину у коуча."
            : "С 8 по 21 декабря нет отметок о посещениях или опозданиях."}{" "}
          Ваш коуч — {data.profile.learning_coach}.
        </p>
        {review && (
          <button className="reviewFreeze" onClick={review}>
            Проверить 8–21 декабря <ChevronRight size={16} />
          </button>
        )}
      </div>
    </aside>
  ) : (
    <div className="safe">
      <CheckCircle2 />
      Риска Freeze нет
    </div>
  );
}
export function Schedule({
  data,
  map,
  compact = false,
}: {
  data: Student;
  map: OpenMap;
  compact?: boolean;
}) {
  const today = new Date(data.today + "T12:00:00Z");
  const [chosen, set] = useState<string | null>(null);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
  const list = data.week.filter((l) => !chosen || l.date === chosen);
  return (
    <section className="card schedule">
      <div className="row">
        <h2>
          {compact ? "Ближайшие 7 дней" : date(days[0]) + " – " + date(days[6])}
        </h2>
        {compact && (
          <a className="circle" aria-label="Всё расписание" href="#schedule">
            <ArrowUpRight />
          </a>
        )}
      </div>
      <div className="days">
        {days.map((d, i) => (
          <button
            key={d}
            aria-pressed={d === chosen}
            className={d === (chosen || data.today) ? "today" : ""}
            onClick={() => set(d === chosen ? null : d)}
          >
            {
              ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"][
                (today.getUTCDay() + i) % 7
              ]
            }
            <b>{d.slice(-2)}</b>
            {data.week.some((l) => l.date === d) && <i />}
          </button>
        ))}
      </div>
      {chosen && (
        <button className="textLink" onClick={() => set(null)}>
          Вся неделя
        </button>
      )}
      {!list.length && <Empty>Занятий нет. Свободное время!</Empty>}
      {list.map((l, i) => (
        <button className="session" onClick={() => map(l.room)} key={i}>
          <div>
            <small>
              {date(l.date)} · {l.time}
            </small>
            <b>{l.title}</b>
            {!compact && <small>{l.leader}</small>}
          </div>
          <span>
            <MapPin />
            {l.room}
          </span>
          <ChevronRight />
        </button>
      ))}
    </section>
  );
}
