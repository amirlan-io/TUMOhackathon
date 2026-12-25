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
    return { ...student, parentLinks: links() } as Student;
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
