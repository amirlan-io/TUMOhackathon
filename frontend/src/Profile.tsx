import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Medal,
  Share2,
  UserRound,
  UsersRound,
} from "lucide-react";
import { demo } from "./api";
import { Install } from "./Install";
import { date, Directions, Risk } from "./learning";
import type { Student } from "./model";
import "./profile.css";

type Props = {
  data: Student;
  journal: (period: string) => void;
  select: (index: number) => void;
  exitError: string;
};

export function Profile({ data, journal, select, exitError }: Props) {
  const { profile: p, nextLesson, directions, portfolio, friends } = data;
  const rate = data.attendance[0]?.percent;
  const stage = p.stage === "Self-learning" ? "Самообучение" : p.stage;
  const shortcuts = [
    {
      route: "schedule",
      icon: CalendarDays,
      title: "Моё расписание",
      detail: nextLesson
        ? (nextLesson.date === data.today ? "Сегодня" : date(nextLesson.date)) +
          " · " +
          nextLesson.time
        : "Занятия на неделю",
    },
    {
      route: "friends",
      icon: UsersRound,
      title: "Друзья",
      detail: "В друзьях · " + friends.length,
    },
    {
      route: "share",
      icon: Share2,
      title: "Родителям",
      detail: "Создать или отозвать ссылку",
    },
  ];
  return (
    <div className="accountPage">
      {exitError && <p role="alert">{exitError}</p>}
      <section className="accountIdentity" aria-label="Профиль ученика">
        <div className="accountName">
          <span className="accountInitials" aria-hidden="true">
            {p.first_name[0]}
            {p.last_name[0]}
          </span>
          <div>
            <h2>
              {p.first_name} {p.last_name}
            </h2>
            <div className="accountStage">
              <span className={"pill " + p.status}>{p.status}</span>
              <span>{stage}</span>
            </div>
          </div>
        </div>
        <div className="accountCoach">
          <UserRound aria-hidden="true" />
          <div>
            <small>Мой коуч</small>
            <b>{p.learning_coach}</b>
          </div>
        </div>
        <a href="#schedule" className="accountPair">
          <Clock3 aria-hidden="true" />
          <div>
            <small>Моя пара</small>
            <b>
              {p.pair_days} · {p.pair_time}
            </b>
          </div>
          <ChevronRight />
        </a>
      </section>

      {data.freezeRisk && <Risk data={data} review={() => journal("freeze")} />}

      <div className="accountGrid">
        <div className="accountStudy">
          <div className="accountStats">
            <button type="button" onClick={() => journal("all")}>
              <span>
                Посещаемость <ArrowUpRight />
              </span>
              <strong>{rate == null ? "Нет данных" : rate + "%"}</strong>
              {!data.freezeRisk && (
                <small className="accountSafe">
                  <CheckCircle2 />
                  Риска Freeze нет
                </small>
              )}
            </button>
            <a href="#portfolio">
              <span>
                Портфолио <ArrowUpRight />
              </span>
              <strong>{portfolio.length}</strong>
              <small>
                <Medal />
                Принятые работы
              </small>
            </a>
          </div>
          {directions.length ? (
            <Directions items={directions} select={select} />
          ) : (
            <section className="card accountIntro">
              <h2>Мои направления</h2>
              <p>
                Направления ещё не выбраны. На онбординге можно познакомиться с
                программами центра.
              </p>
              <a className="textLink" href="#materials">
                Материалы центра <ArrowUpRight />
              </a>
              <a className="textLink" href="#exercises">
                Мои задания <ArrowUpRight />
              </a>
            </section>
          )}
        </div>
        <section className="card accountLinks" aria-label="Быстрый доступ">
          <h2>Быстрый доступ</h2>
          {shortcuts.map(({ route, icon: Icon, title, detail }) => (
            <a key={route} href={"#" + route}>
              <span className="accountGlyph">
                <Icon />
              </span>
              <span>
                <b>{title}</b>
                <small>{detail}</small>
              </span>
              <ChevronRight />
            </a>
          ))}
          {!demo && (
            <div className="accountSession">
              <Install />
              <p>
                После 15 минут бездействия кабинет закроется. На общем
                компьютере нажмите «Выйти», когда закончите.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
