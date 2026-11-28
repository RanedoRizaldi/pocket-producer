// ─────────────────────────────────────────────────────────────────────────────
// Pocket Producer — pure core logic (no imports, no DOM, no Firebase).
// Everything in this file also runs in Node for unit tests. It contains:
//   • the prompts sent to Firebase AI Logic (single source of truth),
//   • a defensive JSON parser for model replies,
//   • the LOCAL DEMO engine used when no Firebase project is configured.
// The local engine is a deterministic heuristic demo — it is NOT an AI
// model, and the UI always badges its output as "LOCAL DEMO".
// ─────────────────────────────────────────────────────────────────────────────

const MAX_SCRIPT_CHARS = 12000; // Gemini Nano context is small; keep prompts lean.

export function clampScript(script) {
  const s = String(script ?? "");
  return s.length > MAX_SCRIPT_CHARS ? s.slice(0, MAX_SCRIPT_CHARS) : s;
}

// ── Prompts ──────────────────────────────────────────────────────────────────

export function buildAnalyzePrompt(script) {
  return [
    "You are a script doctor for short-form videos (Shorts, Reels, TikTok).",
    "Analyze the draft script below and reply with ONLY a JSON object, no markdown, no extra text.",
    'Schema: {"hooks": ["hook 1", "hook 2", "hook 3"], "summary": "one sentence", "openingFix": "one concrete suggestion"}',
    "Rules:",
    "- Each hook is an alternative opening line, max 12 words, punchy, honest (no false claims).",
    "- summary is exactly one sentence describing what the video is about.",
    "- openingFix is one concrete, actionable suggestion to improve the first 3 seconds.",
    "",
    "SCRIPT:",
    clampScript(script),
  ].join("\n");
}

export function buildRewritePrompt(script) {
  return [
    "You are an expert short-form video scriptwriter.",
    "Rewrite the draft script below into a stronger full script for a 45–60 second vertical video.",
    "Keep the creator's facts and voice. Structure: (1) a scroll-stopping hook line,",
    "(2) a setup that raises a question, (3) the payoff, (4) a light closing line.",
    "After the rewritten script, add a section titled TITLE OPTIONS with 3 alternative titles.",
    "Reply in plain text only.",
    "",
    "DRAFT SCRIPT:",
    clampScript(script),
  ].join("\n");
}

// ── Defensive parsing of model replies ───────────────────────────────────────

export function parseModelJson(text) {
  if (!text) return null;
  const candidates = [];
  const trimmed = String(text).trim();
  candidates.push(trimmed);
  // Strip ```json fences if the model added them anyway.
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) candidates.push(fenced[1].trim());
  // Fall back to the first {...} block.
  const block = trimmed.match(/\{[\s\S]*\}/);
  if (block) candidates.push(block[0]);
  for (const c of candidates) {
    try {
      const obj = JSON.parse(c);
      if (obj && Array.isArray(obj.hooks) && typeof obj.summary === "string") {
        return {
          hooks: obj.hooks.map(String).slice(0, 3),
          summary: String(obj.summary),
          openingFix: String(obj.openingFix ?? ""),
        };
      }
    } catch {
      /* try next candidate */
    }
  }
  return null;
}

// ── LOCAL DEMO engine (deterministic heuristics — NOT AI) ────────────────────

const STOPWORDS = new Set(
  ("the a an and or but of to in on for with is was are be been it its this that i you he she we they my his her our their me him them so then than too very just as at by from day days one two three when what who how why not no yes had have has were will would could there here all any out up down over after before about into").split(" ")
);

function splitSentences(text) {
  return String(text)
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function topicWords(text, n = 3) {
  const counts = new Map();
  for (const w of String(text).toLowerCase().match(/[a-z']+/g) ?? []) {
    if (w.length < 4 || STOPWORDS.has(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([w]) => w);
}

export function analyzeLocally(script) {
  const sentences = splitSentences(script);
  const first = sentences[0] ?? String(script).trim();
  const topics = topicWords(script);
  const topic = topics.length ? topics.join(", ") : "this story";
  const firstShort =
    first.length > 90 ? first.slice(0, 87).trimEnd() + "…" : first;

  const hooks = [
    `What nobody tells you about ${topics[0] ?? "this"}`,
    `${firstShort.replace(/[.!?]+$/, "")} — but here's the twist`,
    `I wish I knew this sooner: ${topic}`,
  ];

  const summary =
    first.length > 140 ? first.slice(0, 137).trimEnd() + "…" : first;

  let openingFix;
  const firstWords = first.split(/\s+/).filter(Boolean).length;
  if (/^(hi|hello|hey|welcome)\b/i.test(first)) {
    openingFix =
      "You open with a greeting — viewers decide in the first 2 seconds. Move your strongest claim to the very first line and say hello later.";
  } else if (firstWords > 20) {
    openingFix = `Your first sentence runs ${firstWords} words. Cut it to under 12 so the hook lands before viewers swipe away.`;
  } else if (!/[?\d]/.test(first)) {
    openingFix =
      "Your opening is clear — now add a specific number or a question to raise curiosity in the first 3 seconds.";
  } else {
    openingFix =
      "Strong opening: it already carries a number or a question. Tighten any filler words and deliver it with energy.";
  }

  return { hooks, summary, openingFix };
}

export function rewriteLocally(script) {
  const sentences = splitSentences(script);
  if (!sentences.length) return "";
  const [first, ...rest] = sentences;
  return [
    "[LOCAL DEMO rewrite — structural reshuffle only, no AI model ran]",
    "",
    `HOOK: ${first}`,
    "",
    rest.join(" "),
    "",
    "TITLE OPTIONS",
    `1. What nobody tells you about ${topicWords(script)[0] ?? "this story"}`,
    "2. I tried this so you don't have to",
    "3. The part nobody talks about",
  ].join("\n");
}
