import type {
  Dashboard,
  Workshop as ServerWorkshop,
  Activity as ServerActivity,
} from "./contract";
import type { Student, Workshop, Activity, Mark, Stats } from "./model";

function stats(s: Dashboard["attendance"], period: string): Stats {
  return {
    period,
    percent: s.percentage,
    present: s.present,
    absent: s.absent,
    late: s.late,
    excused: s.excused,
  };
}
function workshop(w: ServerWorkshop): Workshop {
  return {
    title: w.title,
    skill: w.skill,
    level: w.level,
    room: w.room,
    floor: w.floor,
    days: w.days,
    time: w.time,
    status: w.status as Workshop["status"],
    workshop_leader: w.leader,
    start_date: w.startDate,
    end_date: w.endDate,
    passed: w.passed,
    total: w.total,
    prerequisites: w.prerequisites.map(activity),
  };
}
function activity(a: ServerActivity): Activity {
  return {
    title: a.title,
    branch: a.branch,
    prerequisite_for: a.requiredFor ?? "",
    state: a.passed ? "Award" : a.blocked ? "Blocked" : (a.lastStatus ?? "New"),
    attempts: a.lastStatus
      ? [
          {
            attempt: a.attempts,
            status: a.lastStatus,
            wl_feedback: a.feedback ?? "",
          },
        ]
      : [],
  };
}
export function adapt(
  d: Dashboard,
  parentLinks: Student["parentLinks"],
): Student {
  const [first, ...rest] = d.profile.name.split(" ");
  const p = d.profile;
  return {
    ownerId: p.id,
    portfolio: d.activities
      .filter((a) => a.passed)
      .map(({ skill, title }) => ({ skill, title })),
    introductory: d.activities
      .filter((a) => a.attempts > 0 && !p.skills.includes(a.skill))
      .map((a) => ({ ...activity(a), skill: a.skill })),
    today: d.today,
    profile: {
      first_name: first,
      last_name: rest.join(" "),
      status: p.status,
      stage: p.stage,
      learning_coach: p.coach,
      pair_days: p.days,
      pair_time: p.time,
    },
    attendance: [
      stats(d.attendance, "Всё время"),
      ...d.monthlyAttendance
        .slice()
        .reverse()
        .map((m) => {
          const label = new Date(m.month + "-01T12:00:00Z").toLocaleDateString(
            "ru-RU",
            { month: "long", timeZone: "UTC" },
          );
          return {
            ...stats(m, label[0].toUpperCase() + label.slice(1)),
            month: m.month,
          };
        }),
    ],
    freezeRisk: d.freezeRisk,
    marks: d.attendanceHistory as Mark[],
    week: d.schedule,
    nextLesson: d.nextSession,
    workshops: [d.currentWorkshop, d.nextWorkshop, ...d.workshopHistory]
      .filter((w): w is ServerWorkshop => w !== null)
      .map(workshop),
    directions: p.skills.map((skill) => {
      const rows = d.activities.filter((a) => a.skill === skill);
      // Only size the visual progress bar. The server determines which activities passed.
      const done = rows.filter((a) => a.passed).length;
      return {
        skill,
        done,
        total: rows.length,
        percent: rows.length ? Math.round((100 * done) / rows.length) : 0,
        activities: rows.map(activity),
      };
    }),
    friends: d.friends,
    parentLinks,
  };
}
