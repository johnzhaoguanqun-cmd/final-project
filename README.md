# Driving Boundary Lab (3D)

## What This Game Is About

This is a small driving game about one question:

When something dangerous happens on the road, do you let the AI drive, or do you take over as a human?

The goal is not to prove "AI is always safer" or "humans are always safer."

The goal is to help the player understand decision-making:

- What you say you will do before an incident.
- What you actually do when the incident happens fast.
- Why your choice changes (or does not change) in different situations.

## Why This Project Matters

Autonomous driving is becoming more common. People will need to decide when to use it, and when to take control.

In real life, incidents are stressful:

- you have limited time
- you cannot see everything
- you must choose quickly

This prototype helps people notice:

- how pressure changes judgment
- how warnings and interface design shape behavior
- how "control" is also about responsibility

## How To Run

You can open this version by double-clicking `index.html`.

If your browser blocks local files for any reason, you can use:

- `Open Driving Lab (Local Server).cmd`

Tip for sharing: If someone opens the `index.html` while still inside the zip preview, it can look unstyled/broken because the browser cannot load the other files. They should download and extract the zip first. You can tell them to open `CLICK_ME_FIRST.html` for the simple steps.

## How To Play (Clear Steps)

1. Click **Start**.
2. Pick a scenario on the left (Routine, Rain, Construction, Night, Dense).
3. Choose your stated driver (Human or AI).
4. Write a short reason (why you chose that).
5. Click **Submit stated response + start test**.
6. A big warning appears and you have 10 seconds.
7. During the warning, you can switch Human/AI at any time.
8. If you are in Human mode, drive with `W`, `A`, `S`, `D`.
9. Finish all scenarios and open the report.

## Optional: Use LM Studio (LLM) for AI Decisions

This version can ask a local LLM (LM Studio) to make **one high-level decision** at the start of each incident (only when AI is driving).

How it works:
- Your browser calls the local server (`tools/serve.js`) at `http://localhost:8000`.
- The local server forwards a request to LM Studio (`http://127.0.0.1:1234`) to avoid CORS issues.
- The LLM must return strict JSON like: `{"action":"SLOW_DOWN","reason":"..."}`.

Steps:
1. Open LM Studio → Developer → start the local server (default: `http://127.0.0.1:1234`) and load a model.
2. Run `Open Driving Lab (Local Server).cmd` and play normally.

If LM Studio is not running, the game will automatically fall back to the built-in rule-based AI.

## What The Report Shows

For each scenario, the report shows:

- your stated choice (Human or AI)
- your stated reason
- your reaction time
- your actual choice during the incident
- whether it matched your plan
- the outcome (safe pass or collision)

This is the main point of the game: it helps you see your own pattern.

## Week 11 Thought (Interpretation and Meaning-Making)

Week 11 helped me think about interpretation.

People do not respond to the world directly. They respond to what they think is happening.

In driving, an incident is often unclear for a moment:

- Is it a real hazard or just a shadow?
- Is the AI warning reliable or too late?
- Is it "safe enough" to let the AI handle it?

This is meaning-making. The same cue can mean different things to different people.

My project uses this idea by:

- giving the player limited time, so they must interpret fast
- changing the context (rain/night/dense traffic) to change what is easy to see
- showing that AI can also miss a hazard sometimes (sensor limits)

So the game is not only about "who is better." It is about how decisions are made.

## Project Throughline (Week 12 - Expression and Co-Creation)

### This week's question for my project is/was...

When automated driving is available, what kind of "expression" changes?

By "expression" I mean:

- what the human chooses and why (values, responsibility, confidence, fear)
- what the system allows or pushes (warnings, defaults, timing, AI behavior)

### One design decision I made because of it is/was...

I made the experience a two-part comparison.

Part 1 is calm: the player states a plan.
Part 2 is stressful: the player must act under a timer.

This shows the difference between intention and real action.

### One thing I tested, sketched, or represented is/was...

I made a simple decision timeline for each scenario.

It tracks:

- stated choice
- stated reason
- incident cue
- reaction time
- control switches (Human/AI)
- outcome

This helps the player see their pattern across situations.

### What changed in my project thinking is/was...

At first, I thought this project was mainly about trust.

Now I think it is more about responsibility and meaning:

- the interface changes what choices feel normal
- a "take over" button can make a complex decision feel simple
- AI also has a point of view (policy + limits), not human feelings

After playing, the player can decide their own boundary between Human and AI, with more understanding.

## Assets / Credits

- Road + grass textures: Poly Haven (CC0).
- three.js: `three.js` (local copy).
