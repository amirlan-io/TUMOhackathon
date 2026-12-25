import student from "./student.json";
import parent from "./parent.json";
import type { Student, ParentLink } from "../src/model";
import { Failure } from "../src/failure";
const wait = () => new Promise((resolve) => setTimeout(resolve, 250));
const key = "tumo-demo-links";
const links = (): ParentLink[] =>
  JSON.parse(localStorage.getItem(key) || "[]").filter(
    (l: ParentLink) => Date.parse(l.expiresAt) > Date.now(),
  );
export const mock = {
  async login() {
    await wait();
    sessionStorage.setItem("tumo-preview", "open");
  },
  async logout() {
    sessionStorage.removeItem("tumo-preview");
  },
  async me() {
    await wait();
    if (!sessionStorage.getItem("tumo-preview")) throw new Failure(401);
    return {
      ...student,
      ownerId: "preview",
      introductory: [],
      portfolio: student.directions.flatMap((d) =>
        d.activities
          .filter((a) => a.state === "Award")
          .map((a) => ({ skill: d.skill, title: a.title })),
      ),
      parentLinks: links(),
    } as Student;
  },
  async searchStudents(query: string, signal: AbortSignal) {
    await wait();
    signal.throwIfAborted();
    if (!sessionStorage.getItem("tumo-preview")) throw new Failure(401);
    const { default: names } = await import("./names.json");
    const normalize = (name: string) =>
      name.normalize("NFC").toLowerCase().replaceAll("ё", "е");
    const parts = normalize(query).trim().split(/\s+/);
    if (!parts[0]) return [];
    const friends = new Set(student.friends.map((f) => f.name));
    return names
      .filter((name) => parts.every((part) => normalize(name).includes(part)))
      .map((name) => ({ name, isFriend: friends.has(name) }))
      .sort(
        (a, b) =>
          Number(b.isFriend) - Number(a.isFriend) ||
          a.name.localeCompare(b.name, "ru"),
      );
  },
  async create() {
    await wait();
    const id = "demo-" + crypto.randomUUID();
    const link = {
      id,
      url: location.origin + "/#parent/" + id,
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
    };
    localStorage.setItem(key, JSON.stringify([...links(), link]));
    return link;
  },
  async revoke(id: string) {
    await wait();
    localStorage.setItem(
      key,
      JSON.stringify(links().filter((l) => l.id !== id)),
    );
  },
  async parent(token: string) {
    await wait();
    if (!links().some((l) => l.id === token)) throw new Failure(410);
    return parent;
  },
};
