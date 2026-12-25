// Optional mobile test for a production build and the official sample dataset.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { chromium } = require("playwright");

async function check() {
  const { makeServer } = await import("../backend/server.mjs");
  const server = makeServer();
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || undefined,
  });
  try {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const base = "http://127.0.0.1:" + server.address().port + "/";
    const page = await browser.newPage({
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true,
    });
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.setDefaultTimeout(9000);
    const ctx = page.context();
    const [, username, password] = readFileSync(
      join(__dirname, "../data/accounts.csv"),
      "utf8",
    )
      .trim()
      .split(/\r?\n/)[1]
      .split(",");
    await page.goto(base + "#schedule");
    await page.locator("form").waitFor();
    await page.waitForFunction(
      () => navigator.serviceWorker?.controller != null,
    );
    const manifest = await (
      await page.request.get(base + "manifest.webmanifest")
    ).json();
    assert.equal(manifest.display, "standalone");
    for (const icon of manifest.icons) {
      const r = await page.request.get(new URL(icon.src, base).href);
      assert.equal(r.headers()["content-type"], "image/png");
      assert.equal((await r.body()).readUInt32BE(16), parseInt(icon.sizes));
    }
    await page.locator("[name=username]").fill(username);
    await page.locator("[name=password]").fill(password);
    const ready = page.waitForResponse(base + "api/me");
    await page.locator("form button").tap();
    const data = await (await ready).json();
    const quick = async (key) => {
      await page.locator('.quickNav a[href="#' + key + '"]').tap();
      await page.locator('main[data-page="' + key + '"]').waitFor();
      await page
        .locator('.quickNav a[aria-current][href="#' + key + '"]')
        .waitFor();
    };
    const slots = page.locator(".weekPhone .slots button");
    await slots.first().waitFor();
    assert.equal(await slots.count(), data.schedule.length);
    const download = page.waitForEvent("download");
    await page.getByText("Скачать расписание", { exact: true }).tap();
    const file = readFileSync(await (await download).path(), "utf8");
    assert.equal(file.split("BEGIN:VEVENT").length - 1, data.schedule.length);
    assert(file.split("\r\n").every((l) => Buffer.byteLength(l) <= 75));
    const unfolded = file.replaceAll("\r\n ", "");
    for (const s of data.schedule) {
      const [start, end] = s.time.split("-");
      const utc = (t) =>
        new Date(s.date + "T" + t + ":00+05:00")
          .toISOString()
          .replace(/[:-]/g, "")
          .replace(".000", "");
      assert(
        unfolded.includes("DTSTART:" + utc(start)) &&
          unfolded.includes("DTEND:" + utc(end)),
      );
      assert(unfolded.includes(s.title));
    }
    assert(
      !unfolded.includes(username) && !unfolded.includes(data.profile.name),
    );
    await slots.first().tap();
    await page.locator(".plan .hit").waitFor();
    assert.equal(
      await page.locator(".plan .hit").getAttribute("id"),
      data.schedule[0].svgId,
    );
    for (const [width, height] of [
      [320, 568],
      [360, 800],
      [375, 812],
      [390, 844],
      [430, 932],
      [812, 375],
    ]) {
      await page.setViewportSize({ width, height });
      for (const key of ["home", "learning", "exercises", "schedule", "map"]) {
        await quick(key);
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          width + "/" + key,
        );
        assert(
          await page
            .locator(".quickNav a")
            .evaluateAll((items) =>
              items.every(
                (a) =>
                  a.getBoundingClientRect().width >= 44 &&
                  a.getBoundingClientRect().height >= 40,
              ),
            ),
        );
      }
    }
    await page.setViewportSize({ width: 375, height: 812 });
    await quick("exercises");
    await page.locator(".activityPage summary").first().tap();
    await page.locator("details[open]").waitFor();
    await quick("home");
    // A filter in the overview and its detailed journal must refer to the same month.
    const month = data.monthlyAttendance.at(-1).month;
    await page.locator(".attendance .filters button").nth(1).tap();
    await page.getByLabel("Журнал посещений", { exact: true }).tap();
    const journal = page.getByRole("dialog", { name: "Журнал посещений" });
    const marks = journal.locator(".journalMark");
    const monthEntries = data.attendanceHistory.filter((mark) =>
      mark.date.startsWith(month),
    );
    assert.equal(await marks.count(), monthEntries.length);
    await journal.getByLabel("Только пропуски").tap();
    assert.equal(
      await marks.count(),
      monthEntries.filter((m) => m.status === "absent").length,
    );
    await journal.getByLabel("Закрыть").tap();
    const profile = page.locator(".phoneTop button[aria-label^='Мой профиль']");
    await profile.tap();
    await page.getByText("На главный экран", { exact: true }).tap();
    await page.locator(".installGuide").waitFor();
    await page
      .locator("dialog[aria-label='На главный экран'] button")
      .last()
      .tap();
    await page.getByText("Выйти", { exact: true }).tap();
    await page.locator("form").waitFor();
    await ctx.setOffline(true);
    await page.reload();
    await page.getByText("Нет подключения").waitFor();
    assert.equal(await page.locator(".campus,form").count(), 0);
    await ctx.setOffline(false);
    await page.getByText("Повторить").tap();
    await page.locator("form").waitFor();
    const paths = await page.evaluate(async () => {
      const result = [];
      for (const k of await caches.keys())
        for (const req of await (await caches.open(k)).keys())
          result.push(new URL(req.url).pathname);
      return result.sort();
    });
    assert.deepEqual(paths, ["/offline.html", "/retry.js"]);
    assert.deepEqual(errors, []);
    console.log(
      "PASS mobile touch, shortcuts, schedule, calendar, map, exercises, journal, install help, offline recovery and cache isolation",
    );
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
