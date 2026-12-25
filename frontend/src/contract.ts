// Response types from handoff/tumo-api.ts.
type Place = {
  room: string;
  floor: number;
  svgId: string;
  map: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  directions: string;
};
type Counts = {
  present: number;
  late: number;
  absent: number;
  excused: number;
  total: number;
  percentage: number | null;
};
export type Activity = {
  history: {
    attempt: number;
    submitted: string;
    status: "Reject" | "Award" | "Pending";
    feedback: string;
  }[];
  id: string;
  title: string;
  skill: string;
  branch: string;
  requiredFor: string | null;
  passed: boolean;
  blocked: boolean;
  rejects: number;
  attempts: number;
  lastStatus: "Award" | "Pending" | "Reject" | null;
  feedback: string | null;
};
export type Workshop = Place & {
  id: string;
  title: string;
  skill: string;
  level: number;
  leader: string;
  status: string;
  startDate: string;
  endDate: string;
  days: string;
  time: string;
  prerequisites: Activity[];
  passed: number;
  total: number;
};
export type Session = Place & {
  leader: string;
  skill: string | null;
  date: string;
  weekday: string;
  days: string;
  time: string;
  mode: string;
  title: string;
};
export type Dashboard = {
  today: string;
  profile: {
    id: string;
    name: string;
    stage: string;
    status: "Active" | "Freeze";
    skills: string[];
    coach: string;
    days: string;
    time: string;
  };
  attendance: Counts;
  freezeRisk: boolean;
  freezeReason: "account_frozen" | "no_recent_visit" | null;
  attendanceHistory: { date: string; status: string; mode: string }[];
  monthlyAttendance: (Counts & { month: string })[];
  currentWorkshop: Workshop | null;
  nextWorkshop: Workshop | null;
  workshopHistory: Workshop[];
  prerequisites: Activity[];
  activities: Activity[];
  schedule: Session[];
  nextSession: Session | null;
  friends: { name: string; since: string }[];
};
export type ParentLink = { id: string; expiresAt: string };
type Progress = Pick<Workshop, "title" | "passed" | "total"> | null;
export type ParentSummary = {
  today: string;
  name: string;
  attendancePercentage: number | null;
  completedWorkshops: number;
  currentWorkshop: Progress;
  nextWorkshop: Progress;
};
