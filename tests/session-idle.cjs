// Use the supplied fictional account on a fresh local test server only.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

async function testIdle() {
  const { makeServer } = await import("../backend/server.mjs");
  let now = Date.now();
  const server = makeServer({ now: () => now });
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || undefined,
  });
  try {
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const base = "http://127.0.0.1:" + server.address().port;
    const ctx = await browser.newContext({
      viewport: { width: 375, height: 812 },
      reducedMotion: "reduce",
    });
    ctx.setDefaultTimeout(8000);
    await ctx.clock.install({ time: new Date(now - 60000) });
    await ctx.clock.pauseAt(new Date(now));
    const advance = async (ms) => {
      now += ms;
      await ctx.clock.fastForward(ms);
    };
    const one = await ctx.newPage(),
      two = await ctx.newPage();
    const [, username, password] = readFileSync(
      join(__dirname, "../data/accounts.csv"),
      "utf8",
    )
      .trim()
      .split(/\r?\n/)[1]
      .split(",");
    const login = async () => {
      const response = await ctx.request.post(base + "/api/login", {
        data: { username, password },
      });
      assert.equal(response.status(), 200);
      for (const page of [one, two]) {
        await page.goto(base);
        await page.locator(".hero").waitFor();
      }
    };
    const warning = (page) => page.locator(".idleNotice[open]");
    async function expectLogout() {
      for (const page of [one, two]) {
        await page.locator("form").waitFor();
        assert.equal(await page.locator(".campus").count(), 0);
        assert.equal(await page.locator("html[data-verifying]").count(), 0);
      }
      assert.equal((await ctx.request.get(base + "/api/me")).status(), 401);
    }
    await login();
    await advance(13 * 60000);
    await two.reload();
    await two.locator(".hero").waitFor();
    await advance(60000);
    for (const page of [one, two]) {
      await warning(page).waitFor();
      assert.equal(
        await warning(page).locator("[role=timer]").textContent(),
        "60 с",
      );
      assert.ok(
        await warning(page).evaluate(
          (d) =>
            d.scrollWidth <= d.clientWidth &&
            d.getBoundingClientRect().right <= innerWidth,
        ),
      );
    }
    if (process.env.IDLE_PREVIEW)
      await one.screenshot({ path: process.env.IDLE_PREVIEW });
    await advance(60000);
    await expectLogout();
    console.log(
      "PASS passive reload, warning at 14 minutes, both tabs signed out at 15 minutes",
    );
    await login();
    await advance(14 * 60000);
    await warning(one).waitFor();
    await warning(one).getByText("Продолжить").click();
    for (const page of [one, two])
      await warning(page).waitFor({ state: "detached" });
    await advance(2 * 60000);
    await one.locator(".hero").waitFor();
    const renewed = two.waitForResponse(
      (r) =>
        r.url() === base + "/api/me" &&
        r.request().headers()["x-tumo-activity"] === "1",
    );
    await two.keyboard.press("ArrowDown");
    const res = await renewed;
    assert.equal(Number(res.headers()["x-tumo-session-remaining-ms"]), 900000);
    await two.waitForLoadState("networkidle");
    await advance(13 * 60000);
    for (const page of [one, two]) assert.equal(await warning(page).count(), 0);
    await advance(60000);
    await warning(one).waitFor();
    await warning(two).waitFor();
    await warning(one).getByText("Выйти").click();
    await expectLogout();
    console.log(
      "PASS continue, keyboard activity, synchronized warning and manual logout",
    );
  } finally {
    await browser.close();
    server.close();
    server.closeAllConnections();
  }
}
testIdle().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
