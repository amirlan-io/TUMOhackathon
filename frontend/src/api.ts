import { adapt } from "./adapt";
import type { Dashboard } from "./contract";
import type { Student, Parent, ParentLink } from "./model";
declare const __DEMO__: boolean;
export const demo = __DEMO__;
import { Failure } from "./failure";
async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch("/api/" + path, {
    method,
    credentials: path.startsWith("parent/") ? "omit" : "same-origin",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
    headers: {
      Accept: "application/json",
      ...(method !== "GET" ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new Failure(response.status);
  if (
    response.status === 204 ||
    path === "login" ||
    path === "logout" ||
    method === "DELETE"
  )
    return undefined as T;
  return response.json();
}
export const sessionEvents = !demo && typeof BroadcastChannel !== "undefined"
  ? new BroadcastChannel("tumo-session") : null;
export const session = () => request<{ id: string }>("session");
const live = {
  login: async (username: string, password: string) => {
    await request<void>("login", "POST", { username, password });
    sessionEvents?.postMessage("changed");
  },
  logout: async () => {
    await request<void>("logout", "POST");
    sessionEvents?.postMessage("changed");
  },
  me: async (): Promise<Student> => {
    const [dashboard, access] = await Promise.all([
      request<Dashboard>("me"),
      request<{ links: ParentLink[] }>("parent-links"),
    ]);
    return adapt(dashboard, access.links);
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
