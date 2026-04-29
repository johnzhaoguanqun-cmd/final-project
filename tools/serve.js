// Local static file server for this prototype.
// Why: opening index.html via file:// can block loading 3D models/textures.
//
// Usage:
//   node tools/serve.js
//
// Then open:
//   http://localhost:<port>/index.html
const http = require("http");
const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");

const ROOT = path.resolve(__dirname, "..");

const LM_BASE_DEFAULT = "http://127.0.0.1:1234";
let cachedModelId = null;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".obj": "text/plain; charset=utf-8",
  ".mtl": "text/plain; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav"
};

function safeJoin(root, requestPath) {
  const cleaned = requestPath.replace(/\0/g, "");
  const decoded = decodeURIComponent(cleaned);
  const joined = path.join(root, decoded);
  const resolved = path.resolve(joined);
  if (!resolved.startsWith(root)) return null;
  return resolved;
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    "Cache-Control": "no-cache",
    ...headers
  });
  res.end(body);
}

function sendJson(res, status, obj) {
  send(res, status, JSON.stringify(obj), { "Content-Type": "application/json; charset=utf-8" });
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (e) {
        reject(e);
      }
    });
  });
}

async function lmFetchJson(baseUrl, pathName, init) {
  const url = new URL(pathName, baseUrl).toString();
  const res = await fetch(url, init);
  const txt = await res.text();
  let json = null;
  try {
    json = txt ? JSON.parse(txt) : null;
  } catch {
    // ok
  }
  if (!res.ok) {
    const err = new Error(`LM Studio error ${res.status}`);
    err.status = res.status;
    err.body = txt;
    throw err;
  }
  return json;
}

async function getLmModelId(baseUrl) {
  if (cachedModelId) return cachedModelId;
  const data = await lmFetchJson(baseUrl, "/v1/models", { method: "GET" });
  const id = data?.data?.[0]?.id || data?.data?.[0]?.name || null;
  cachedModelId = id;
  return id;
}

function normalizeAction(value) {
  if (!value) return null;
  const s = String(value).trim().toUpperCase();
  const map = {
    "KEEP AI": "KEEP_AI",
    KEEP: "KEEP_AI",
    "STAY AI": "KEEP_AI",
    TRUST_AI: "KEEP_AI",
    TRUST: "KEEP_AI",
    TAKEOVER: "TAKE_OVER",
    "TAKE OVER": "TAKE_OVER",
    HUMAN: "TAKE_OVER",
    "SWITCH TO HUMAN": "TAKE_OVER",
    SLOW: "SLOW_DOWN",
    "SLOW DOWN": "SLOW_DOWN",
    BRAKE: "SLOW_DOWN",
    "EMERGENCY BRAKE": "SLOW_DOWN",
    "CHANGE LANE LEFT": "CHANGE_LANE_LEFT",
    LEFT: "CHANGE_LANE_LEFT",
    "CHANGE LANE RIGHT": "CHANGE_LANE_RIGHT",
    RIGHT: "CHANGE_LANE_RIGHT"
  };
  return map[s] || s;
}

function actionFromFreeText(text) {
  const t = String(text || "").toLowerCase();
  if (t.includes("emergency") && t.includes("brake")) return "SLOW_DOWN";
  if (t.includes("brake hard") || (t.includes("slam") && t.includes("brake"))) return "SLOW_DOWN";
  if (t.includes("brake")) return "SLOW_DOWN";
  if (t.includes("slow")) return "SLOW_DOWN";
  if (t.includes("take over") || t.includes("takeover") || t.includes("switch to human") || t.includes("human")) return "TAKE_OVER";
  if (t.includes("left") && (t.includes("lane") || t.includes("change"))) return "CHANGE_LANE_LEFT";
  if (t.includes("right") && (t.includes("lane") || t.includes("change"))) return "CHANGE_LANE_RIGHT";
  if (t.includes("keep") || t.includes("stay") || t.includes("remain")) return "KEEP_AI";
  return null;
}

function buildDecisionPrompt(snapshot) {
  // Keep output strict JSON so the client can execute the action deterministically.
  const system = [
    "You are the decision module for a driving simulation.",
    "You must choose ONE action from this list only:",
    "KEEP_AI, TAKE_OVER, SLOW_DOWN, CHANGE_LANE_LEFT, CHANGE_LANE_RIGHT.",
    "Output must be strict JSON with exactly two keys: action, reason.",
    "reason must be one short sentence in plain words (no markdown).",
    "Do not include any other keys or text.",
    "Decision rules:",
    "Prefer CHANGE_LANE_LEFT/RIGHT when an adjacent lane has clearly more space ahead (use laneDistances).",
    "Prefer SLOW_DOWN when space ahead is limited but not imminent.",
    "If unsure, choose SLOW_DOWN."
  ].join(" ");

  const user = JSON.stringify(snapshot);
  return {
    model: null, // filled later
    // Many OpenAI-compatible servers (including LM Studio) support this.
    // It strongly nudges the model to return a valid JSON object.
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user }
    ],
    temperature: 0.0,
    max_tokens: 80
  };
}

function buildDecisionPromptNoFormat(snapshot) {
  const p = buildDecisionPrompt(snapshot);
  // Some servers reject response_format with 400. Keep everything else the same.
  delete p.response_format;
  return p;
}

function openBrowser(url) {
  if (process.platform !== "win32") return;
  exec(`cmd /c start "" "${url}"`);
}

function createServer() {
  return http.createServer((req, res) => {
    try {
      const u = new URL(req.url, "http://localhost");
      let p = u.pathname;
      if (p === "/") p = "/index.html";

      // --- API: LM Studio decision proxy (avoids browser CORS issues) ---
      if (p === "/api/llm/decide" && req.method === "POST") {
        (async () => {
          try {
            const body = await readJson(req);
            const baseUrl = typeof body.baseUrl === "string" ? body.baseUrl : LM_BASE_DEFAULT;
            const snapshot = body.snapshot || {};
            const model = (typeof body.model === "string" && body.model.trim()) || (await getLmModelId(baseUrl));
            if (!model) throw new Error("No model loaded in LM Studio.");

            // Try with response_format first; if server returns 400, retry without it.
            let payload = buildDecisionPrompt(snapshot);
            payload.model = model;

            let data = null;
            try {
              data = await lmFetchJson(baseUrl, "/v1/chat/completions", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
              });
            } catch (e) {
              if (e && e.status === 400) {
                payload = buildDecisionPromptNoFormat(snapshot);
                payload.model = model;
                data = await lmFetchJson(baseUrl, "/v1/chat/completions", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(payload)
                });
              } else {
                throw e;
              }
            }

            const content = data?.choices?.[0]?.message?.content || "";
            // Normalize common formatting issues (code fences, extra whitespace).
            const normalized = String(content)
              .trim()
              .replace(/^```json\s*/i, "")
              .replace(/^```\s*/i, "")
              .replace(/```$/i, "")
              .trim();

            let parsed = null;
            try {
              parsed = JSON.parse(normalized);
            } catch {
              // If the model returns extra text, attempt to extract the first JSON block.
              const m = normalized.match(/\{[\s\S]*\}/);
              if (m) parsed = JSON.parse(m[0]);
            }

            const action =
              typeof parsed?.action === "string"
                ? parsed.action
                : typeof parsed?.decision === "string"
                  ? parsed.decision
                  : typeof parsed?.choice === "string"
                    ? parsed.choice
                    : null;
            const reason = typeof parsed?.reason === "string" ? parsed.reason : "";
            const allowed = new Set([
              "KEEP_AI",
              "TAKE_OVER",
              "SLOW_DOWN",
              "CHANGE_LANE_LEFT",
              "CHANGE_LANE_RIGHT"
            ]);
            let actionNorm = normalizeAction(action);
            if (!actionNorm || !allowed.has(actionNorm)) {
              actionNorm = actionFromFreeText(normalized) || actionFromFreeText(content);
            }
            if (!actionNorm || !allowed.has(actionNorm)) {
              throw new Error(`Model did not return a valid JSON action. Raw: ${normalized.slice(0, 220)}`);
            }
            sendJson(res, 200, { ok: true, action: actionNorm, reason, model });
          } catch (e) {
            const extra =
              e && typeof e === "object" && "status" in e
                ? ` (status=${e.status}${e.body ? ` body=${String(e.body).slice(0, 220)}` : ""})`
                : "";
            sendJson(res, 200, { ok: false, error: String(e?.message || e) + extra });
          }
        })();
        return;
      }

      const filePath = safeJoin(ROOT, p);
      if (!filePath) return send(res, 403, "Forbidden");

      fs.stat(filePath, (err, st) => {
        if (err) return send(res, 404, "Not found");
        if (st.isDirectory()) {
          const indexPath = path.join(filePath, "index.html");
          fs.readFile(indexPath, (err2, data) => {
            if (err2) return send(res, 404, "Not found");
            send(res, 200, data, { "Content-Type": MIME[".html"] });
          });
          return;
        }

        const ext = path.extname(filePath).toLowerCase();
        const ct = MIME[ext] || "application/octet-stream";
        fs.readFile(filePath, (err2, data) => {
          if (err2) return send(res, 500, "Server error");
          send(res, 200, data, { "Content-Type": ct });
        });
      });
    } catch {
      send(res, 400, "Bad request");
    }
  });
}

function listenOn(port, onReady) {
  const server = createServer();
  server.on("error", (err) => {
    if (err && err.code === "EADDRINUSE") onReady(null);
    else {
      console.error(err);
      process.exit(1);
    }
  });
  server.listen(port, "127.0.0.1", () => onReady(server));
}

function start() {
  const preferred = 8000;
  const fallbacks = [8001, 8002, 5173, 3000];
  const ports = [preferred, ...fallbacks];

  let idx = 0;
  const tryNext = () => {
    if (idx >= ports.length) {
      console.error("Could not bind a port. Close other servers and try again.");
      process.exit(1);
    }
    const port = ports[idx++];
    listenOn(port, (server) => {
      if (!server) return tryNext();
      const url = `http://localhost:${port}/index.html`;
      console.log(`Serving: ${ROOT}`);
      console.log(`Open: ${url}`);
      openBrowser(url);
    });
  };
  tryNext();
}

start();
