import { adapt } from "./adapt";
import type { Dashboard, StudentMatch } from "./contract";
import type { Student, Parent, ParentLink } from "./model";
declare const __DEMO__: boolean;
export const demo = __DEMO__;
import { Failure } from "./failure";
async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
  session?: { activity: boolean; deadline: number },
): Promise<T> {
  const response = await fetch("/api/" + path, {
    method,
    credentials: path.startsWith("parent/") ? "omit" : "same-origin",
    cache: "no-store",
    redirect: "error",
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(12000)])
      : AbortSignal.timeout(12000),
    headers: {
      Accept: "application/json",
      ...(session?.activity ? { "X-TUMO-Activity": "1" } : {}),
      ...(method !== "GET" ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new Failure(response.status);
  if (session) {
    const ms = Number(response.headers.get("X-TUMO-Session-Remaining-Ms"));
    if (!Number.isFinite(ms) || ms <= 0) throw new Failure(401);
    session.deadline = Date.now() + ms;
  }
  if (
    response.status === 204 ||
    path === "login" ||
    path === "logout" ||
    method === "DELETE"
  )
    return undefined as T;
  return response.json();
}
async function readSession(activity = false) {
  const timing = { activity, deadline: 0 };
  const dashboard = await request<Dashboard>(
    "me",
    "GET",
    undefined,
    undefined,
    timing,
  );
  return { dashboard, deadline: timing.deadline };
}
export async function verifySession(activity = false) {
  const { dashboard, deadline } = await readSession(activity);
  return { owner: dashboard.profile.id, deadline };
}
const live = {
  login: (username: string, password: string) =>
    request<void>("login", "POST", { username, password }),
  searchStudents: async (query: string, signal: AbortSignal) => {
    const { students } = await request<{ students: StudentMatch[] }>(
      "students/search",
      "POST",
      { query },
      signal,
    );
    return students;
  },
  logout: () => request<void>("logout", "POST"),
  me: async (): Promise<Student> => {
    const [{ dashboard, deadline }, access] = await Promise.all([
      readSession(),
      request<{ links: ParentLink[] }>("parent-links"),
    ]);
    return { ...adapt(dashboard, access.links), sessionDeadline: deadline };
  },
  create: async (): Promise<ParentLink> => {
    const { id, expiresAt, path } = await request<
      ParentLink & { path: string }
    >("parent-links", "POST");
    return { id, expiresAt, url: new URL(path, location.origin).href };
  },
  revoke: (id: string) =>
    request<void>("parent-links/" + encodeURIComponent(id), "DELETE"),
  parent: (token: string) =>
    request<Parent>("parent/" + encodeURIComponent(token)),
};
export const api: typeof live = __DEMO__
  ? (await import("../demo/mock")).mock
  : live;
export function message(e: unknown) {
  if (e instanceof Failure && e.status === 409)
    return "Достигнут лимит ссылок. Отзовите одну из действующих ссылок.";
  if (e instanceof Failure && e.status === 429)
    return "Слишком много запросов. Повторите через минуту.";
  return "Не удалось связаться с сервером. Повторите попытку.";
}
