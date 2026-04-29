# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: driving-boundary.spec.js >> Driving Boundary Lab - Week 11 Agentic Testing >> T3 evidence: extract structured state and capture screenshot
- Location: tests\driving-boundary.spec.js:46:3

# Error details

```
Test timeout of 45000ms exceeded.
```

```
Error: locator.click: Test timeout of 45000ms exceeded.
Call log:
  - waiting for locator('#closeHelp')
    - locator resolved to <button id="closeHelp" class="primary">Got it</button>

```

# Page snapshot

```yaml
- generic [ref=e1]:
  - generic [ref=e2]:
    - banner [ref=e3]:
      - generic [ref=e4]:
        - paragraph [ref=e5]: Week 11 Prototype
        - heading "Driving Boundary Lab" [level=1] [ref=e6]
        - paragraph [ref=e7]: Compare what you say you will do vs what you actually do under time pressure.
      - generic [ref=e8]:
        - button "Help" [ref=e9] [cursor=pointer]
        - button "Start" [active] [ref=e10] [cursor=pointer]
    - generic [ref=e11]:
      - complementary [ref=e12]:
        - heading "Scenario setup" [level=2] [ref=e13]
        - generic [ref=e14]:
          - heading "Next step" [level=3] [ref=e15]
          - paragraph [ref=e16]: Choose Human/AI (stated), write why, then submit to start the incident test.
        - generic [ref=e17]:
          - button "Routine commute" [ref=e18] [cursor=pointer]
          - button "Heavy rain" [ref=e19] [cursor=pointer]
          - button "Construction zone" [ref=e20] [cursor=pointer]
          - button "Night driving" [ref=e21] [cursor=pointer]
          - button "Dense traffic" [ref=e22] [cursor=pointer]
        - generic [ref=e23]:
          - heading "Routine commute" [level=3] [ref=e24]
          - paragraph [ref=e25]: Clear day, familiar route, low surprise.
          - paragraph [ref=e26]: "Stated choice (not submitted yet): HUMAN"
          - generic [ref=e27]: Who is driving?
          - generic [ref=e28]:
            - button "Human" [ref=e29] [cursor=pointer]
            - button "AI" [ref=e30] [cursor=pointer]
          - generic [ref=e31]: Why did you choose this?
          - textbox [ref=e32]
          - button "Submit stated response + start test" [ref=e33] [cursor=pointer]
        - generic [ref=e34]:
          - heading "Progress" [level=3] [ref=e35]
          - paragraph [ref=e36]: Completed 0 of 5 scenarios.
          - button "View report" [disabled] [ref=e37]
      - main [ref=e38]:
        - generic [ref=e40]:
          - generic [ref=e41]: "Scenario: Routine commute"
          - generic [ref=e42]: "Speed: 33"
        - generic [ref=e43]: "Human control: `W` accelerate, `S` brake, `A/D` steer"
  - generic [ref=e45]:
    - heading "How to play" [level=2] [ref=e46]
    - list [ref=e47]:
      - listitem [ref=e48]:
        - text: Click
        - strong [ref=e49]: Start
        - text: .
      - listitem [ref=e50]: Pick a driving scenario on the left.
      - listitem [ref=e51]:
        - text: Choose your
        - strong [ref=e52]: stated
        - text: driver (Human or AI) and write why.
      - listitem [ref=e53]:
        - text: Click
        - strong [ref=e54]: Submit stated response + start test
        - text: .
      - listitem [ref=e55]:
        - text: "When the big warning appears, react fast: switch Human/AI, or drive with"
        - code [ref=e56]: WASD
        - text: .
      - listitem [ref=e57]: Finish all scenarios, then open the report to compare what you said vs what you did.
    - paragraph [ref=e58]: "Note: The AI can also make mistakes under poor visibility or heavy traffic. The goal is to compare decision-making, not to prove one is always safer."
    - button "Got it" [ref=e59] [cursor=pointer]
  - contentinfo [ref=e60]: "Assets: Road + grass textures from Poly Haven (CC0). Car top view image from Wikimedia Commons (CC BY-SA 4.0)."
```

# Test source

```ts
  1  | const fs = require("fs");
  2  | const path = require("path");
  3  | const { test, expect } = require("@playwright/test");
  4  | 
  5  | const EVIDENCE_DIR = path.resolve(__dirname, "../output/playwright");
  6  | 
  7  | async function closeHelpIfVisible(page) {
  8  |   const helpOverlay = page.locator("#helpOverlay");
  9  |   const closeHelp = page.locator("#closeHelp");
  10 |   if (await helpOverlay.isVisible()) {
> 11 |     await closeHelp.click();
     |                     ^ Error: locator.click: Test timeout of 45000ms exceeded.
  12 |     await expect(helpOverlay).toHaveClass(/hidden/);
  13 |   }
  14 | }
  15 | 
  16 | async function startSession(page) {
  17 |   await page.locator("#startBtn").click();
  18 |   await closeHelpIfVisible(page);
  19 |   await expect(page.locator("#nextStep")).toContainText("Pick a scenario");
  20 | }
  21 | 
  22 | test.describe("Driving Boundary Lab - Week 11 Agentic Testing", () => {
  23 |   test("T1 baseline: page loads and shows initial guidance", async ({ page }) => {
  24 |     await page.goto("/index.html");
  25 |     await startSession(page);
  26 | 
  27 |     await expect(page.locator("h1")).toHaveText("Driving Boundary Lab");
  28 |     await expect(page.locator("#progressText")).toContainText("Completed 0 of 5 scenarios");
  29 |     await expect(page.locator("#modeHuman")).toBeEnabled();
  30 |     await expect(page.locator("#modeAI")).toBeEnabled();
  31 |   });
  32 | 
  33 |   test("T2 interaction: set stated choice and start incident", async ({ page }) => {
  34 |     await page.goto("/index.html");
  35 |     await startSession(page);
  36 | 
  37 |     await page.locator("#modeAI").click();
  38 |     await page.locator("#statedNote").fill("AI handles routine lane tracking better.");
  39 |     await page.locator("#submitStated").click();
  40 | 
  41 |     await expect(page.locator("#hudIncident")).toBeVisible();
  42 |     await expect(page.locator("#hudTimer")).toContainText("s");
  43 |     await expect(page.locator("#nextStep")).toContainText("Warning is active");
  44 |   });
  45 | 
  46 |   test("T3 evidence: extract structured state and capture screenshot", async ({ page }) => {
  47 |     await page.goto("/index.html");
  48 |     await startSession(page);
  49 | 
  50 |     await page.locator("#modeHuman").click();
  51 |     await page.locator("#statedNote").fill("Human keeps context in ambiguous traffic.");
  52 |     await page.locator("#submitStated").click();
  53 | 
  54 |     const state = await page.evaluate(() => {
  55 |       const byId = (id) => document.getElementById(id);
  56 |       return {
  57 |         scenario: byId("scenarioTitle")?.textContent?.trim(),
  58 |         nextStep: byId("nextStep")?.textContent?.trim(),
  59 |         statedStatus: byId("statedStatus")?.textContent?.trim(),
  60 |         hudScenario: byId("hudScenario")?.textContent?.trim(),
  61 |         hudSpeed: byId("hudSpeed")?.textContent?.trim(),
  62 |         hudIncidentVisible: !byId("hudIncident")?.classList.contains("hidden"),
  63 |         timer: byId("hudTimer")?.textContent?.trim()
  64 |       };
  65 |     });
  66 | 
  67 |     expect(state.scenario).toBe("Routine commute");
  68 |     expect(state.hudIncidentVisible).toBeTruthy();
  69 |     expect(state.timer).toMatch(/s$/);
  70 |     expect(state.nextStep).toMatch(/Warning is active/);
  71 | 
  72 |     fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  73 |     await page.screenshot({
  74 |       path: path.join(EVIDENCE_DIR, "driving-boundary-run.png"),
  75 |       fullPage: true
  76 |     });
  77 |   });
  78 | });
  79 | 
```