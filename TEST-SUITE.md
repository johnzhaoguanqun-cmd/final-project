# Driving Boundary Lab Test Suite (Week 11 Style)

This suite adapts the Week 11 agentic testing structure to this project.

## Test Intent

- Verify the project is runnable in a browser and key controls work.
- Verify stated-choice flow triggers the live incident state.
- Collect structured DOM evidence and screenshot evidence.
- Produce a reusable report (`TEST-RESULTS.md`).

## Core Tests

| ID | Test Name | Capability | Expected Outcome |
| --- | --- | --- | --- |
| T1 | Open App + Baseline Read | Load + DOM read | App loads, routine scenario is active, progress starts at 0/5 |
| T2 | Submit Stated Response | Input + click + state transition | Incident HUD becomes visible with countdown |
| T3 | Structured DOM Extract | JS evaluation in page | Extracted object includes scenario, next step, HUD fields |
| T4 | Visual Evidence | Screenshot capture | Screenshot saved under `output/playwright/` |

## Run Steps

1. From this folder, install dependencies once:
   - `node "C:\Program Files\nodejs\node_modules\npm\bin\npm-cli.js" install`
2. Set local Playwright browser path for this workspace:
   - `$env:PLAYWRIGHT_BROWSERS_PATH='c:\Users\20947\Desktop\5010\.playwright-browsers'`
3. Run tests:
   - `node "C:\Program Files\nodejs\node_modules\npm\bin\npm-cli.js" run test:pw`
4. Optional headed run:
   - `node "C:\Program Files\nodejs\node_modules\npm\bin\npm-cli.js" run test:pw:headed`

## Evidence to Keep

- Console test output (pass/fail).
- HTML report in `output/playwright/report/`.
- Screenshot: `output/playwright/driving-boundary-run.png`.
- Updated `TEST-RESULTS.md`.

