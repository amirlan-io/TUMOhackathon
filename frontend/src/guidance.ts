import type { Activity, Student, Workshop } from "./model";

export type Stage = "past" | "now" | "next";
export type Panel = Stage | "assistant";

export function journey(data: Student) {
  const history = data.workshops
    .filter((w) => w.status !== "Subscribed" && w.status !== "Ongoing")
    .sort((a, b) => b.start_date.localeCompare(a.start_date));
  const now = data.workshops.find((w) => w.status === "Ongoing");
  const next = data.workshops.find((w) => w.status === "Subscribed");
  const onboarding = data.profile.stage === "Онбординг";
  return { history, now, next, onboarding };
}

// The live API supplies the list. The standalone preview only includes direction activities.
export function requirements(data: Student, workshop: Workshop) {
  return (
    workshop.prerequisites ??
    data.directions
      .find((d) => d.skill === workshop.skill)
      ?.activities.filter(
        (a) => a.prerequisite_for === "Level " + workshop.level,
      ) ??
    []
  );
}

type Suggestion = {
  action:
    | "review"
    | "materials"
    | "assignment"
    | "workshop"
    | "schedule"
    | "skills";
  text: string;
  detail: string;
  stage?: "now" | "next";
  task?: Activity;
  skill?: string;
};

// Order the student's existing statuses for display. No new completion, admission or Freeze rules.
export function suggest(data: Student): Suggestion {
  const { now, next, onboarding } = journey(data);
  const coach = data.profile.learning_coach;
  if (data.freezeRisk)
    return {
      action: "review",
      text:
        data.profile.status === "Freeze"
          ? "Уточни у коуча причину заморозки"
          : "Проверь отметки за 8–21 декабря",
      detail:
        "Если в журнале ошибка, обратись к коучу. Твой коуч — " + coach + ".",
    };
  if (onboarding)
    return {
      action: "materials",
      text: "Выбери направление, которое хочешь попробовать",
      detail:
        "Ты на онбординге. Посмотри примеры занятий и обсуди свой выбор с коучем. Твой коуч — " +
        coach +
        ".",
    };
  const activities = data.directions.flatMap((d) =>
    d.activities.map((task) => ({ skill: d.skill, task })),
  );
  const blocked = activities.find((a) => a.task.state === "Blocked");
  if (blocked)
    return {
      action: "assignment",
      ...blocked,
      text: "Обсуди с коучем задание «" + blocked.task.title + "»",
      detail:
        blocked.skill + " · Задание заблокировано. Твой коуч — " + coach + ".",
    };
  const scheduled = (
    [
      ["now", now],
      ["next", next],
    ] as const
  ).flatMap(([stage, w]) => {
    if (!w) return [];
    const items = requirements(data, w);
    return [
      { stage, w, items, unaccepted: items.filter((a) => a.state !== "Award") },
    ];
  });
  // A submitted exercise should never be suggested for another submission.
  for (const { stage, w, unaccepted } of scheduled) {
    const task =
      unaccepted.find((a) => a.state === "Reject") ??
      unaccepted.find((a) => a.state === "New");
    if (task)
      return {
        action: "workshop",
        stage,
        task,
        skill: w.skill,
        text:
          (task.state === "Reject" ? "Доработай" : "Начни с задания") +
          " «" +
          task.title +
          "»",
        detail:
          w.title +
          " · Осталось получить зачёт по " +
          unaccepted.length +
          (unaccepted.length === 1 ? " заданию." : " заданиям."),
      };
  }
  const revision = activities.find((a) => a.task.state === "Reject");
  if (revision)
    return {
      action: "assignment",
      ...revision,
      text: "Доработай «" + revision.task.title + "»",
      detail:
        revision.skill +
        " · Посмотри последнюю попытку перед повторной сдачей.",
    };
  const waiting = scheduled.find((s) =>
    s.unaccepted.some((a) => a.state === "Pending"),
  );
  if (waiting)
    return {
      action: "workshop",
      stage: waiting.stage,
      text: "Дождись проверки задания",
      detail:
        waiting.w.title + " · Повторно отправлять работу на проверке не нужно.",
    };
  const ready =
    scheduled.find(
      (s) => s.stage === "next" && s.items.length && !s.unaccepted.length,
    ) ?? scheduled.find((s) => s.items.length && !s.unaccepted.length);
  if (ready)
    return {
      action: "workshop",
      stage: ready.stage,
      text: "Все обязательные задания для " + ready.w.title + " приняты",
      detail:
        ready.stage === "next"
          ? "Проверь дату начала и кабинет следующего воркшопа."
          : "Посмотри расписание оставшихся занятий воркшопа.",
    };
  const option = activities.find(
    (a) => a.task.state === "New" && a.task.prerequisite_for,
  );
  if (option)
    return {
      action: "assignment",
      ...option,
      text: "Попробуй задание «" + option.task.title + "»",
      detail:
        option.skill +
        " · " +
        option.task.prerequisite_for +
        ". Можно начать на самообучении.",
    };
  if (data.nextLesson)
    return {
      action: "schedule",
      text: "Проверь время ближайшего занятия",
      detail: "Можешь сохранить расписание на неделю в календарь.",
    };
  return {
    action: "skills",
    text: "Обсуди следующий шаг с коучем",
    detail:
      "Твой коуч — " +
      coach +
      ". Покажи свои принятые работы и выбери, что изучать дальше.",
  };
}
