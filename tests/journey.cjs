// Optional end-to-end check on all supplied learners, using a separate in-memory server.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { chromium, webkit } = require("playwright");

async function check() {
  const { makeServer } = await import("../backend/server.mjs");
  const server = makeServer();
  const browser =
    process.env.BROWSER_CHANNEL === "webkit"
      ? await webkit.launch()
      : await chromium.launch({
          channel: process.env.BROWSER_CHANNEL || undefined,
        });
  try {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const base = "http://127.0.0.1:" + server.address().port + "/";
    const rows = readFileSync(join(__dirname, "../data/accounts.csv"), "utf8")
      .trim()
      .split(/\r?\n/)
      .slice(1);
    const page = await browser.newPage({
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
    });
    const counts = {},
      errors = [];
    page.setDefaultTimeout(8000);
    page.on("pageerror", (e) => errors.push(e.message));
    const el = (s) => page.locator(s);
    const tap = async (s) => el(s).tap();
    const close = async () => {
      await tap('dialog[open] button[aria-label="Закрыть"]');
      await el("dialog[open]").waitFor({ state: "hidden" });
    };
    const count = (k) => {
      counts[k] = (counts[k] || 0) + 1;
    };
    const fit = async () =>
      assert(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            [...document.querySelectorAll("dialog[open],.stepScroll")].every(
              (d) => d.scrollWidth <= d.clientWidth + 1,
            ),
        ),
      );
    const feedback = (a) => a.lastStatus === "Reject" && !a.passed;
    const state = (a) =>
      a.passed ? "Award" : a.blocked ? "Blocked" : a.lastStatus || "New";
    function matchAdvice(d, action, text) {
      const current = d.currentWorkshop,
        next = d.nextWorkshop;
      const items = [current, next].filter(Boolean);
      const blocked = d.activities.filter((a) => a.blocked);
      const work = items.find((w) =>
        w.prerequisites.some((a) => ["New", "Reject"].includes(state(a))),
      );
      if (d.freezeRisk) {
        assert.equal(action, "review");
        return;
      }
      if (!d.profile.skills.length) {
        assert.equal(action, "materials");
        return;
      }
      if (blocked.length) {
        assert.equal(action, "assignment");
        assert(blocked.some((a) => text.includes(a.title)));
        count("blocked");
        return;
      }
      if (work) {
        assert.equal(action, "workshop");
        const needed = work.prerequisites.filter((a) =>
          ["New", "Reject"].includes(state(a)),
        );
        assert(needed.some((a) => text.includes(a.title)));
        assert(text.includes(work.title));
        count("required");
        return;
      }
      if (d.activities.some(feedback)) {
        assert.equal(action, "assignment");
        assert(d.activities.some((a) => feedback(a) && text.includes(a.title)));
        count("revision");
        return;
      }
      if (
        items.length &&
        items.every((w) => w.total > 0 && w.passed === w.total)
      ) {
        assert.equal(action, "workshop");
        assert(text.includes((next || current).title));
        count("ready");
        return;
      }
      if (action === "assignment")
        assert(
          d.activities.some(
            (a) =>
              !a.passed && a.lastStatus !== "Pending" && text.includes(a.title),
          ),
        );
    }
    async function stage(id, workshops) {
      await el('.stepBody[data-stage="' + id + '"]').waitFor();
      await fit();
      const cards = el(".stepWorkshop");
      assert.equal(await el(".stepWorkshop details[open]").count(), 0);
      assert.equal(await cards.count(), workshops.length);
      for (let i = 0; i < workshops.length; i++) {
        const w = workshops[i],
          card = cards.nth(i);
        assert.equal(await card.getAttribute("data-status"), w.status);
        assert.equal(await card.locator("h3").first().innerText(), w.title);
        if (id !== "past") {
          assert((await card.innerText()).includes(w.time));
          assert(
            (await card.innerText()).includes(
              "Принято " + w.passed + " из " + w.total,
            ),
          );
          assert.deepEqual(
            await card
              .locator("details .pill")
              .evaluateAll((list) => list.map((a) => a.classList[1])),
            w.prerequisites.map(state),
          );
          if (w.total > w.passed) {
            await card.locator(".filters button").last().tap();
            assert.equal(
              await card.locator("details").count(),
              w.total - w.passed,
            );
            assert.equal(await card.locator("details .Award").count(), 0);
            count("remaining");
          }
        }
      }
      count(id);
    }
    for (const row of rows) {
      const [, username, password] = row.split(",");
      await page.goto("about:blank");
      const r = await page.request.post(base + "api/login", {
        data: { username, password },
      });
      assert(r.ok());
      const d = await (await page.request.get(base + "api/me")).json();
      await page.goto(base);
      await el(".guideCard").waitFor();
      assert.equal(await el("dialog[open]").count(), 0);
      assert((await el(".guideCard").boundingBox()).height <= 128);
      await fit();
      if (!counts.keyboard) {
        for (const selector of [".guideCard", ".pathPreview [data-step=now]"]) {
          const trigger = el(selector);
          await trigger.focus();
          await page.keyboard.press("Enter");
          await el("dialog[open]").waitFor();
          await page.keyboard.press("Escape");
          await el("dialog[open]").waitFor({ state: "hidden" });
          assert(await trigger.evaluate((e) => document.activeElement === e));
          count("keyboard");
        }
      }
      await tap(".guideCard");
      await el(".suggested").waitFor();
      const action = await el(".suggested").getAttribute("data-action");
      const text = await el(".suggested").innerText();
      assert(text.includes(await el(".guideCopy>span").innerText()));
      matchAdvice(d, action, text);
      count(action);
      if (d.nextSession) {
        const visit = await el(".nextVisit").innerText();
        assert(
          visit.includes(d.nextSession.title) &&
            visit.includes(d.nextSession.time) &&
            visit.includes(d.nextSession.room),
        );
      }
      await fit();
      const targetsTask =
        (await el(".suggested .btn").innerText()) === "Открыть задание";
      const [comment] = await el(".suggested .attempt p").allTextContents();
      await tap(".suggested .btn");
      if (targetsTask) {
        const first = el("dialog[open] details").first();
        await first.waitFor();
        assert(await first.evaluate((d) => d.open));
        assert(text.includes(await first.locator("summary b").innerText()));
        assert.equal(await first.locator(".Award,.Pending").count(), 0);
        if (comment) {
          assert((await first.innerText()).includes(comment));
          count("feedback");
        }
        count("opened");
        await fit();
      }
      if (action === "review") {
        await el(".journalFilters [aria-pressed=true]").waitFor();
        assert.equal(
          await el(".journalFilters [aria-pressed=true]").innerText(),
          "8–21 дек.",
        );
      } else if (action === "workshop") {
        await el(".stepWorkshop").waitFor();
        assert(text.includes(await el(".stepTitle h3").innerText()));
      } else if (action === "assignment") {
        await el("dialog details").first().waitFor();
        assert(
          (await el("dialog details summary b").allTextContents()).some(
            (name) => text.includes(name),
          ),
        );
      } else {
        if (action === "materials")
          await el(".programs button").first().waitFor();
        await tap('.quickNav a[href="#home"]');
      }
      if (["review", "workshop", "assignment"].includes(action)) await close();
      await tap(".pathPreview [data-step=past]");
      await stage(
        "past",
        d.workshopHistory
          .slice()
          .sort((a, b) => b.startDate.localeCompare(a.startDate)),
      );
      const y = (await el(".stageTabs").boundingBox()).y;
      await el(".stageTabs button").nth(1).tap();
      await stage("now", d.currentWorkshop ? [d.currentWorkshop] : []);
      assert(Math.abs((await el(".stageTabs").boundingBox()).y - y) < 2);
      await el(".stageTabs button").last().tap();
      await stage("next", d.nextWorkshop ? [d.nextWorkshop] : []);
      assert(Math.abs((await el(".stageTabs").boundingBox()).y - y) < 2);
      await tap(".stepBody .pathSwitch");
      await el(".advicePlan").waitFor();
      if (d.nextSession) {
        await tap(".nextVisit");
        await el(".plan .hit").waitFor();
        assert.equal(
          await el(".plan .hit").getAttribute("id"),
          d.nextSession.svgId,
        );
        count("map");
      }
      await page.request.post(base + "api/logout", { data: {} });
    }
    assert.equal(errors.length, 0);
    assert.equal(counts.opened, counts.assignment + counts.required);
    assert(counts.feedback > 0);
    console.log("PASS journey, suggestions, actions at 375px", counts);
  } finally {
    await browser.close();
    server.close();
    server.closeAllConnections();
  }
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
