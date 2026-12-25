export type Room = { room: string; floor: number };
export type Lesson = Room & {
  title: string;
  date: string;
  time: string;
  leader?: string;
  skill?: string;
};
export type Workshop = Room & {
  title: string;
  skill: string;
  level: number;
  passed?: number;
  total?: number;
  prerequisites?: Activity[];
  days: string;
  time: string;
  start_date: string;
  end_date: string;
  workshop_leader: string;
  status:
    | "Ongoing"
    | "Subscribed"
    | "Complete"
    | "Participated"
    | "Withdrawn"
    | "Incomplete";
};
export type Activity = {
  title: string;
  branch: string;
  prerequisite_for: string;
  state: "Award" | "Reject" | "Pending" | "Blocked" | "New";
  attempts: {
    attempt: number;
    submitted?: string;
    status: string;
    wl_feedback: string;
  }[];
};
export type Summary = {
  skill: string;
  done: number;
  total: number;
  percent: number;
};
export type Direction = Summary & { activities: Activity[] };
export type Stats = {
  period: string;
  month?: string;
  percent: number | null;
  present: number;
  late: number;
  absent: number;
  excused: number;
};
export type Mark = {
  date: string;
  mode: string;
  status: "present" | "late" | "absent" | "excused";
};
export type ParentLink = { id: string; expiresAt: string; url?: string };
export type { ParentSummary as Parent } from "./contract";
export type Student = {
  ownerId: string;
  sessionDeadline?: number;
  portfolio: { skill: string; title: string }[];
  introductory: (Activity & { skill: string })[];
  today: string;
  profile: {
    first_name: string;
    last_name: string;
    stage: string;
    status: string;
    learning_coach: string;
    pair_days: string;
    pair_time: string;
  };
  nextLesson: Lesson | null;
  week: Lesson[];
  workshops: Workshop[];
  directions: Direction[];
  attendance: Stats[];
  marks: Mark[];
  freezeRisk: boolean;
  friends: { name: string }[];
  parentLinks: ParentLink[];
};
