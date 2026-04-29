const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");

const EVIDENCE_DIR = path.resolve(__dirname, "../output/playwright");

async function closeHelpIfVisible(page) {
  const helpOverlay = page.locator("#helpOverlay");
  const closeHelp = page.locator("#closeHelp");
  if (await helpOverlay.isVisible()) {
    await closeHelp.click();
    await expect(helpOverlay).toHaveClass(/hidden/);
  }
}

async function startSession(page) {
  await page.locator("#startBtn").click();
  await closeHelpIfVisible(page);
  await expect(page.locator("#nextStep")).toContainText("Pick a scenario");
}

test.describe("Driving Boundary Lab - Week 11 Agentic Testing", () => {
  test("T1 baseline: page loads and shows initial guidance", async ({ page }) => {
    await page.goto("/index.html");
    await startSession(page);

    await expect(page.locator("h1")).toHaveText("Driving Boundary Lab");
    await expect(page.locator("#progressText")).toContainText("Completed 0 of 5 scenarios");
    await expect(page.locator("#modeHuman")).toBeEnabled();
    await expect(page.locator("#modeAI")).toBeEnabled();
  });

  test("T2 interaction: set stated choice and start incident", async ({ page }) => {
    await page.goto("/index.html");
    await startSession(page);

    await page.locator("#modeAI").click();
    await page.locator("#statedNote").fill("AI handles routine lane tracking better.");
    await page.locator("#submitStated").click();

    await expect(page.locator("#hudIncident")).toBeVisible();
    await expect(page.locator("#hudTimer")).toContainText("s");
    await expect(page.locator("#nextStep")).toContainText("Warning is active");
  });

  test("T3 evidence: extract structured state and capture screenshot", async ({ page }) => {
    await page.goto("/index.html");
    await startSession(page);

    await page.locator("#modeHuman").click();
    await page.locator("#statedNote").fill("Human keeps context in ambiguous traffic.");
    await page.locator("#submitStated").click();

    const state = await page.evaluate(() => {
      const byId = (id) => document.getElementById(id);
      return {
        scenario: byId("scenarioTitle")?.textContent?.trim(),
        nextStep: byId("nextStep")?.textContent?.trim(),
        statedStatus: byId("statedStatus")?.textContent?.trim(),
        hudScenario: byId("hudScenario")?.textContent?.trim(),
        hudSpeed: byId("hudSpeed")?.textContent?.trim(),
        hudIncidentVisible: !byId("hudIncident")?.classList.contains("hidden"),
        timer: byId("hudTimer")?.textContent?.trim()
      };
    });

    expect(state.scenario).toBe("Routine commute");
    expect(state.hudIncidentVisible).toBeTruthy();
    expect(state.timer).toMatch(/s$/);
    expect(state.nextStep).toMatch(/Warning is active/);

    fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
    await page.screenshot({
      path: path.join(EVIDENCE_DIR, "driving-boundary-run.png"),
      fullPage: true
    });
  });
});
