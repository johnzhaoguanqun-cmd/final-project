# Prompt Example (Week 11 Style)

Use this prompt when asking an agent to run tests for this project:

```text
Run browser tests for `Demos/Week 11 - Driving Incident 3D` using:
- TEST-SUITE.md as the plan
- TEST-RESULTS-TEMPLATE.md as the report format

Requirements:
1) Execute T1-T4.
2) Save screenshot evidence under output/playwright/.
3) Fill TEST-RESULTS.md with expected vs observed evidence.
4) Include at least one structured DOM extraction object.
5) Mark each test as Pass / Fail / Blocked with a short reason.
```

Headed variant:

```text
Run the same suite in headed mode so cursor actions are visible.
Keep evidence quality the same and update TEST-RESULTS.md with run metadata noting headed mode.
```

