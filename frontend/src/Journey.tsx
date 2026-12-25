import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Flag,
  History,
  MapPin,
} from "lucide-react";
import type { Activity, Student, Workshop } from "./model";
import {
  date,
  Dialog,
  roomName,
  TaskList,
  Tile,
  workshopStatus,
  type OpenMap,
} from "./learning";
import {
  journey,
  requirements,
  suggest,
  type Panel,
  type Stage,
} from "./guidance";
import { Calendar } from "./Calendar";
import { Button } from "./components/ui/button";
import assistantRobot from "./assets/assistant-robot.png";
import "./journey.css";

function AssistantAvatar() {
  return (
    <img
      className="assistantAvatar"
      src={assistantRobot}
      alt=""
      width={28}
      height={28}
    />
  );
}

const stages = [
  ["past", "Раньше", History],
  ["now", "Сейчас", BookOpen],
  ["next", "Дальше", Flag],
] as const;

function range(w: Workshop) {
  const start = w.start_date.slice(0, 4),
    end = w.end_date.slice(0, 4);
  return (
    date(w.start_date) +
    (start === end ? "" : " " + start) +
    " – " +
    date(w.end_date) +
    " " +
    end
  );
}

function WorkshopStep({
  item,
  data,
  map,
  priority,
}: {
  priority?: Activity;
  item: Workshop;
  data: Student;
  map: OpenMap;
}) {
  const active = item.status === "Ongoing" || item.status === "Subscribed";
  const items = requirements(data, item);
  const outstanding = items.filter((a) => a.state !== "Award");
  const [onlyLeft, setOnlyLeft] = useState(!!priority);
  const schedule = (
    <div className="stepSchedule">
      <p className="period">
        <CalendarDays />
        {range(item)}
      </p>
      {active && (
        <>
          <p>
            {item.days} · {item.time} · {item.workshop_leader}
          </p>
          <Button variant="outline" onClick={() => map(item.room)}>
            <MapPin />
            {roomName(item.room)} · {item.floor} этаж
            <ChevronRight />
          </Button>
        </>
      )}
    </div>
  );
  return (
    <article className="stepWorkshop" data-status={item.status}>
      <div className="stepTitle">
        <Tile skill={item.skill} />
        <div>
          <small>{workshopStatus[item.status]}</small>
          <h3>{item.title}</h3>
        </div>
      </div>
      {!priority && schedule}
      {active && items.length > 0 && (
        <div className="stepTasks">
          <h3>Обязательные задания</h3>
          <p>
            Принято {item.passed ?? items.length - outstanding.length} из{" "}
            {item.total ?? items.length}
          </p>
          {outstanding.length > 0 && (
            <div className="filters">
              <button
                aria-pressed={!onlyLeft}
                onClick={() => setOnlyLeft(false)}
              >
                Все
              </button>
              <button aria-pressed={onlyLeft} onClick={() => setOnlyLeft(true)}>
                Осталось · {outstanding.length}
              </button>
            </div>
          )}
          <TaskList
            items={onlyLeft ? outstanding : items}
            priority={priority}
          />
        </div>
      )}
      {priority && schedule}
    </article>
  );
}

type Props = {
  data: Student;
  map: OpenMap;
  review: () => void;
  select: (i: number, task?: Activity) => void;
};

export function Journey({ data, map, review, select }: Props) {
  const [{ view, priority }, setPanel] = useState<{
    view: Panel | null;
    priority?: Activity;
  }>({ view: null });
  const show = (view: Panel | null, priority?: Activity) =>
    setPanel({ view, priority });
  const { history, now, next, onboarding } = journey(data);
  const advice = suggest(data);
  const lesson = data.nextLesson;
  const schoolStage = onboarding
    ? "Онбординг"
    : data.profile.stage === "Self-learning"
      ? "Самообучение"
      : data.profile.stage;
  const last = history[0];
  const names = {
    past:
      last?.title ??
      (data.portfolio.length ? "Принятые работы" : "Начало пути"),
    now: now?.title ?? schoolStage,
    next: next?.title ?? (onboarding ? "Выбор направлений" : "Нет записи"),
  };
  const workshops = { past: last, now, next };
  const close = () => show(null);
  const room = (r: string) => {
    close();
    map(r);
  };
  const openTasks = () => {
    const i = data.directions.findIndex((d) => d.skill === advice.skill);
    close();
    if (i >= 0) select(i, advice.task);
    else location.hash = "exercises";
  };
  const route = (href: string, label: string) => (
    <Button asChild variant="outline">
      <a href={"#" + href} onClick={close}>
        {label}
        <ArrowRight />
      </a>
    </Button>
  );

  function advicePanel() {
    const attempt = advice.task?.attempts.at(-1);
    const stage = advice.stage;
    return (
      <div className="advicePlan">
        <section className="suggested" data-action={advice.action}>
          <div className="suggestedTitle">
            <AssistantAvatar />
            Мой помощник
          </div>
          <h3>{advice.text}</h3>
          <p>{advice.detail}</p>
          {attempt && (
            <div className="attempt">
              <b>
                Попытка {attempt.attempt} ·{" "}
                {attempt.status === "Reject" ? "Доработать" : "На проверке"}
              </b>
              {attempt.wl_feedback && <p>{attempt.wl_feedback}</p>}
            </div>
          )}
          {advice.action === "review" && (
            <Button
              onClick={() => {
                close();
                review();
              }}
            >
              Проверить посещения
              <ArrowRight />
            </Button>
          )}
          {advice.action === "materials" &&
            route("materials", "Материалы центра")}
          {advice.action === "assignment" && (
            <Button onClick={openTasks}>
              Открыть задание
              <ArrowRight />
            </Button>
          )}
          {advice.action === "skills" &&
            route("portfolio", "Открыть портфолио")}
          {advice.action === "schedule" &&
            route("schedule", "Открыть расписание")}
          {stage && (
            <Button onClick={() => show(stage, advice.task)}>
              {advice.task
                ? "Открыть задание"
                : stage === "now"
                  ? "Текущий воркшоп"
                  : "Следующий воркшоп"}
              <ArrowRight />
            </Button>
          )}
        </section>
        {lesson && (
          <button className="nextVisit" onClick={() => room(lesson.room)}>
            <MapPin />
            <span>
              <small>
                {lesson.date === data.today ? "Сегодня" : date(lesson.date)} ·{" "}
                {lesson.time}
              </small>
              <b>{lesson.title}</b>
              {roomName(lesson.room)} · {lesson.floor} этаж
            </span>
            <span className="visitAction">
              Карта <ChevronRight />
            </span>
          </button>
        )}
        <Calendar lessons={data.week} />
        <button className="pathSwitch" onClick={() => show("now")}>
          Моя траектория
          <ArrowRight />
        </button>
      </div>
    );
  }

  function stagePanel(stage: Stage) {
    return (
      <div className="stepBody" data-stage={stage}>
        <div
          className="filters stageTabs"
          role="group"
          aria-label="Этапы обучения"
        >
          {stages.map(([id, label]) => (
            <button
              key={id}
              aria-pressed={id === stage}
              onClick={() => id !== stage && show(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="stepScroll" key={stage}>
          {stage === "past" && (
            <>
              {history.length ? (
                history.map((w) => (
                  <WorkshopStep
                    key={w.start_date + w.title}
                    item={w}
                    data={data}
                    map={room}
                  />
                ))
              ) : (
                <p>В истории пока нет воркшопов.</p>
              )}
              {data.portfolio.length > 0 && (
                <div className="pathInfo">
                  <h3>Принятые работы · {data.portfolio.length}</h3>
                  {data.portfolio.slice(0, 3).map((a) => (
                    <p key={a.skill + a.title}>
                      {a.title} · {a.skill}
                    </p>
                  ))}
                </div>
              )}
              {route("portfolio", "Открыть портфолио")}
            </>
          )}
          {stage === "now" &&
            (now ? (
              <WorkshopStep
                item={now}
                data={data}
                map={room}
                priority={priority}
              />
            ) : (
              <>
                <div className="pathInfo">
                  <h3>{schoolStage}</h3>
                  <p>
                    {onboarding
                      ? "Пробуй разные занятия перед выбором направлений."
                      : "Сейчас нет активного воркшопа. Можно продолжить задания по своим направлениям."}
                  </p>
                  <p>
                    {data.profile.pair_days} · {data.profile.pair_time}
                  </p>
                  <p>Твой коуч — {data.profile.learning_coach}</p>
                </div>
                {route(
                  "exercises",
                  onboarding ? "Задания онбординга" : "Открыть задания",
                )}
                {route("schedule", "Моё расписание")}
              </>
            ))}
          {stage === "next" &&
            (next ? (
              <WorkshopStep
                item={next}
                data={data}
                map={room}
                priority={priority}
              />
            ) : (
              <>
                <div className="pathInfo">
                  <h3>
                    {onboarding
                      ? "Выбор направлений"
                      : "Пока нет записи на следующий воркшоп"}
                  </h3>
                  <p>
                    {onboarding
                      ? "Посмотри материалы центра и выбери, что хочешь попробовать."
                      : "Посмотри задания в колесе навыков и обсуди следующий воркшоп с коучем."}
                  </p>
                  <p>Твой коуч — {data.profile.learning_coach}</p>
                </div>
                {route(
                  onboarding ? "materials" : "wheel",
                  onboarding ? "Материалы центра" : "Колесо навыков",
                )}
              </>
            ))}
        </div>
        <button className="pathSwitch" onClick={() => show("assistant")}>
          <AssistantAvatar />
          Что дальше?
          <ArrowRight />
        </button>
      </div>
    );
  }

  return (
    <>
      <section className="card pathPreview" aria-label="Моя траектория">
        <div className="row">
          <h2>Моя траектория</h2>
          <small>Выбери этап</small>
        </div>
        <div className="pathSteps">
          {stages.map(([id, label, Icon]) => {
            const workshop = workshops[id];
            return (
              <button
                key={id}
                data-step={id}
                aria-current={id === "now" ? "step" : undefined}
                onClick={() => show(id)}
                aria-haspopup="dialog"
              >
                <span className="pathPoint">
                  {workshop ? <Tile skill={workshop.skill} /> : <Icon />}
                </span>
                <b>{label}</b>
                <small>{names[id]}</small>
              </button>
            );
          })}
        </div>
      </section>
      <button
        className="guideCard"
        onClick={() => show("assistant")}
        aria-haspopup="dialog"
      >
        <AssistantAvatar />
        <span className="guideCopy">
          <b>Мой помощник</b>
          <span>{advice.text}</span>
          <em className="guideLink">
            Что дальше? <ArrowRight />
          </em>
        </span>
        <ChevronRight />
      </button>
      {view && (
        <Dialog
          key={view === "assistant" ? "assistant" : "trajectory"}
          title={view === "assistant" ? "Что дальше?" : "Моя траектория"}
          close={close}
        >
          {view === "assistant" ? advicePanel() : stagePanel(view)}
        </Dialog>
      )}
    </>
  );
}
