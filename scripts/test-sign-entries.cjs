const { chromium } = require("../node_modules/playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const output = path.resolve(__dirname, "../../output/sign-entries");
const github = "https://github.com/yanxin181?tab=repositories";
const game = "https://magic-castle-h5.yanxin1813.workers.dev/";

(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    args: ["--mute-audio", "--ignore-gpu-blocklist"],
  });
  const report = { checks: [], errors: [] };
  try {
    const context = await browser.newContext({
      viewport: { width: 1600, height: 900 },
    });
    await context.route("https://github.com/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<title>GitHub destination</title>",
      }),
    );
    await context.route(
      "https://magic-castle-h5.yanxin1813.workers.dev/**",
      (route) =>
        route.fulfill({
          contentType: "text/html",
          body: "<title>Game destination</title>",
        }),
    );
    await context.route("**/test-resume.pdf", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<title>Resume destination fixture</title>",
      }),
    );
    async function ready() {
      const page = await context.newPage();
      page.on("pageerror", (e) => report.errors.push(e.message));
      await page.addInitScript(() => {
        window.__opens = [];
        const open = window.open.bind(window);
        window.open = (...args) => {
          if (window.__stationDebug)
            window.__opens.push({
              actor: window.__stationDebug.snapshot(),
              transition: window.__stationDebug.arcadeTransition(),
            });
          return open(...args);
        };
      });
      await page.goto("http://127.0.0.1:5173/", {
        waitUntil: "domcontentloaded",
      });
      await page.waitForFunction(() => window.__stationDebug);
      return page;
    }
    const point = (page, id) =>
      page.evaluate(
        (id) => window.__stationDebug.interactions().find((p) => p.id === id),
        id,
      );
    function arrival(open, target) {
      assert.equal(open.actor.state, "idle");
      assert(open.actor.walkWeight < 0.05);
      assert(
        Math.hypot(
          ...open.actor.position.map((v, i) => v - target.destination[i]),
        ) < 0.031,
      );
      const facing = target.surfaceCenter.map((v, i) =>
        i === 1 ? 0 : v - open.actor.position[i],
      );
      const length = Math.hypot(...facing);
      assert(
        open.actor.forward.reduce(
          (sum, v, i) => sum + (v * facing[i]) / length,
          0,
        ) > 0.98,
      );
    }
    const pass = (name) => {
      report.checks.push(name);
      console.log("Passed: " + name);
    };
    const page = await ready();
    assert.equal(
      await page
        .getByRole("button", { name: "前往Github", exact: true })
        .count(),
      1,
    );
    assert.equal(
      await page
        .getByRole("button", { name: "前往简历入口", exact: true })
        .count(),
      1,
    );
    await page.screenshot({ path: path.join(output, "updated-signs.png") });
    const githubPoint = await point(page, "portfolio");
    const screen = await page.evaluate(
      (p) => window.__stationDebug.project(p),
      githubPoint.surfaceCenter,
    );
    const popupPromise = page.waitForEvent("popup", { timeout: 30000 });
    await page.mouse.click(screen.x, screen.y);
    await page.waitForTimeout(150);
    assert.equal(
      await page.evaluate(() => window.__opens.length),
      0,
      "Must walk before opening",
    );
    const popup = await popupPromise;
    await popup.waitForURL(github);
    const opened = await page.evaluate(() => window.__opens[0]);
    arrival(opened, githubPoint);
    assert.equal(opened.transition.destination.label, "GitHub");
    assert(page.url().startsWith("http://127.0.0.1:5173/"));
    await popup.close();
    await page.bringToFront();
    pass(
      "Clicking the left sign walks, faces it, then opens GitHub once in a new tab",
    );

    await page
      .getByRole("button", { name: "前往简历入口", exact: true })
      .click();
    await page.waitForFunction(
      () =>
        document
          .querySelector(".guide-status")
          ?.textContent.includes("简历整理中"),
      null,
      { timeout: 20000 },
    );
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => window.__opens.length), 1);
    const info = await point(page, "info");
    const infoPose = await page.evaluate(() =>
      window.__stationDebug.snapshot(),
    );
    assert(
      Math.hypot(...infoPose.position.map((v, i) => v - info.destination[i])) <
        0.031,
    );
    pass(
      "Unconfigured resume walks to the right sign and stays on the station with an explicit unavailable message",
    );

    await page.getByRole("button", { name: "前往Github", exact: true }).click();
    await page.waitForTimeout(120);
    const actor = await page.evaluate(() => {
      const p = window.__stationDebug.snapshot().position;
      p[1] += 0.7;
      return window.__stationDebug.project(p);
    });
    await page.mouse.click(actor.x, actor.y);
    await page.waitForFunction(() =>
      ["turning", "greeting"].includes(window.__stationDebug.snapshot().state),
    );
    await page.waitForTimeout(2800);
    assert.equal(await page.evaluate(() => window.__opens.length), 1);
    await page.close();
    pass("Greeting cancels a pending sign departure");

    const blocked = await ready();
    await blocked.evaluate(() => {
      window.__blockedCalls = 0;
      window.open = () => {
        window.__blockedCalls++;
        return null;
      };
    });
    const left = blocked.getByRole("button", {
      name: "前往Github",
      exact: true,
    });
    await left.focus();
    await blocked.keyboard.press("Enter");
    const fallback = blocked.getByRole("link", {
      name: "在新标签页打开GitHub ↗",
      exact: true,
    });
    await fallback.waitFor({ timeout: 30000 });
    assert.equal(await fallback.getAttribute("href"), github);
    assert.equal(await blocked.evaluate(() => window.__blockedCalls), 1);
    const fallbackPopup = blocked.waitForEvent("popup");
    await fallback.click();
    const recovered = await fallbackPopup;
    await recovered.waitForURL(github);
    await recovered.close();
    await blocked.bringToFront();
    await blocked.waitForFunction(
      () => !window.__stationDebug.arcadeTransition().active,
    );
    await blocked.close();
    pass(
      "Keyboard sign activation and blocked-popup recovery target GitHub rather than the game",
    );

    const resume = await ready();
    // Configure a URL only inside this isolated browser page. The user's source
    // configuration remains null; the fixture checks the future real-file path.
    await resume.evaluate(async () => {
      const { siteLinks } = await import("/src/data/siteLinks.ts");
      siteLinks.resume = "/test-resume.pdf";
    });
    const resumeTarget = await point(resume, "info");
    const resumePopup = resume.waitForEvent("popup", { timeout: 30000 });
    await resume
      .getByRole("button", { name: "前往简历入口", exact: true })
      .click();
    const documentTab = await resumePopup;
    await documentTab.waitForURL("http://127.0.0.1:5173/test-resume.pdf");
    arrival(await resume.evaluate(() => window.__opens[0]), resumeTarget);
    await documentTab.close();
    await resume.close();
    pass(
      "A configured local resume opens only after arrival, with its path resolved correctly",
    );

    const arcade = await ready();
    const arcadeTarget = await point(arcade, "arcade");
    const trialPopup = arcade.waitForEvent("popup", { timeout: 30000 });
    await arcade
      .getByRole("button", { name: "前往游戏机", exact: true })
      .click();
    const trial = await trialPopup;
    await trial.waitForURL(game);
    arrival(await arcade.evaluate(() => window.__opens[0]), arcadeTarget);
    await trial.close();
    await arcade.close();
    pass("The existing arcade approach and trial destination still work");
    assert.deepEqual(report.errors, []);
  } catch (error) {
    report.failure = error.stack;
    process.exitCode = 1;
  } finally {
    fs.writeFileSync(
      path.join(output, "checks.json"),
      JSON.stringify(report, null, 2),
    );
    await browser.close();
    console.log(JSON.stringify(report, null, 2));
  }
})();
