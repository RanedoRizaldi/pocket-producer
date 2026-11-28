// ─────────────────────────────────────────────────────────────────────────────
// Pocket Producer — UI wiring. Thin layer: reads the DOM, calls ai-logic /
// store / core, renders results. All badge text reflects the path that
// ACTUALLY produced a result (response.inferenceSource) or is explicitly
// labeled LOCAL DEMO. Nothing here calls any AI API directly.
// ─────────────────────────────────────────────────────────────────────────────

import { isFirebaseConfigured } from "./config.js";
import { analyzeLocally, rewriteLocally } from "./core.js";
import {
  analyzeWithAI,
  rewriteWithCloud,
  checkNanoAvailability,
  prepareOnDeviceModel,
} from "./ai-logic.js";
import { saveAnalysis, listAnalyses } from "./store.js";

const $ = (id) => document.getElementById(id);
const els = {
  modeChip: $("modeChip"),
  nanoChip: $("nanoChip"),
  prepBtn: $("prepBtn"),
  script: $("scriptInput"),
  charCount: $("charCount"),
  sampleBtn: $("sampleBtn"),
  clearBtn: $("clearBtn"),
  privateToggle: $("privateToggle"),
  analyzeBtn: $("analyzeBtn"),
  rewriteBtn: $("rewriteBtn"),
  status: $("statusLine"),
  resultCard: $("resultCard"),
  sourceBadge: $("sourceBadge"),
  hooksList: $("hooksList"),
  summaryText: $("summaryText"),
  fixText: $("fixText"),
  rawFallback: $("rawFallback"),
  saveBtn: $("saveBtn"),
  rewriteCard: $("rewriteCard"),
  rewriteBadge: $("rewriteBadge"),
  rewriteText: $("rewriteText"),
  historyList: $("historyList"),
  historyNote: $("historyNote"),
};

const SAMPLE_SCRIPT = [
  "I spent 47 days alone on a raft in the middle of the ocean.",
  "On day one I had a full bottle of water, a bag of rice, and a fishing line I did not know how to use.",
  "By day three the water was half gone and I started talking to a plastic bottle just to hear a voice.",
  "On day nine I caught my first fish and cried like it was a birthday cake.",
  "Nobody tells you the hardest part is not hunger. It is the silence.",
  "On day 47 a fishing boat found me, and the first thing I asked for was not food. It was a conversation.",
].join(" ");

let lastAnalysis = null; // { script, hooks, summary, openingFix, source }

function setStatus(msg) {
  els.status.textContent = msg ?? "";
}

function badgeFor(source) {
  switch (source) {
    case "on_device":
      return { cls: "badge badge-ondevice", text: "ON-DEVICE · Gemini Nano" };
    case "in_cloud":
      return { cls: "badge badge-cloud", text: "CLOUD · Gemini" };
    case "local":
      return {
        cls: "badge badge-local",
        text: "LOCAL DEMO · no AI model ran",
      };
    default:
      return { cls: "badge badge-unknown", text: "SOURCE UNKNOWN" };
  }
}

function renderBadge(el, source) {
  const b = badgeFor(source);
  el.className = b.cls;
  el.textContent = b.text;
}

function setBusy(busy) {
  els.analyzeBtn.disabled = busy;
  els.rewriteBtn.disabled = busy || els.privateToggle.checked;
}

function renderAnalysis({ hooks, summary, openingFix, source, rawText }) {
  renderBadge(els.sourceBadge, source);
  els.hooksList.innerHTML = "";
  for (const h of hooks) {
    const li = document.createElement("li");
    li.textContent = h;
    els.hooksList.appendChild(li);
  }
  els.summaryText.textContent = summary;
  els.fixText.textContent = openingFix;
  if (rawText) {
    els.rawFallback.hidden = false;
    els.rawFallback.querySelector("pre").textContent = rawText;
  } else {
    els.rawFallback.hidden = true;
  }
  els.resultCard.hidden = false;
}

async function onAnalyze() {
  const script = els.script.value.trim();
  if (!script) {
    setStatus("Paste a script draft first.");
    els.script.focus();
    return;
  }
  const privateMode = els.privateToggle.checked;
  setBusy(true);
  setStatus(
    privateMode
      ? "Private Mode: analyzing on-device only…"
      : "Analyzing… (on-device first, cloud fallback)"
  );
  try {
    const res = await analyzeWithAI(script, { privateMode });
    if (res.kind === "local") {
      const data = analyzeLocally(script);
      lastAnalysis = { script, ...data, source: "local" };
      renderAnalysis({ ...data, source: "local" });
      setStatus(
        "LOCAL DEMO MODE — Firebase is not configured, so a built-in sample engine answered. Nothing left this browser."
      );
      return;
    }
    if (res.data) {
      lastAnalysis = { script, ...res.data, source: res.source };
      renderAnalysis({ ...res.data, source: res.source });
      setStatus(
        res.source === "on_device"
          ? "Answered by Gemini Nano on this device."
          : "Answered by Gemini in the cloud (on-device unavailable or fallback)."
      );
    } else {
      // Model replied but ignored the JSON schema — show the raw text
      // honestly instead of pretending we parsed it.
      lastAnalysis = null;
      renderAnalysis({
        hooks: ["(model did not return structured hooks — see raw reply)"],
        summary: "",
        openingFix: "",
        source: res.source,
        rawText: res.rawText,
      });
      setStatus("The model replied in free text; showing the raw reply.");
    }
  } catch (err) {
    console.error(err);
    if (privateMode) {
      // HONEST Private Mode failure: never fall back to cloud silently.
      els.resultCard.hidden = true;
      setStatus(
        "Private Mode: on-device AI is not available in this browser, so nothing was analyzed and nothing was sent to the cloud. " +
          "Gemini Nano needs Chrome on desktop with the built-in AI flags enabled — or turn Private Mode off to use the cloud path."
      );
    } else {
      setStatus(
        "Analysis failed: " + (err?.message ?? err) +
          " — check the Firebase config and App Check setup, then try again."
      );
    }
  } finally {
    setBusy(false);
  }
}

async function onRewrite() {
  const script = els.script.value.trim();
  if (!script) {
    setStatus("Paste a script draft first.");
    els.script.focus();
    return;
  }
  if (els.privateToggle.checked) {
    setStatus(
      "Private Mode is on: the deep rewrite is a cloud feature and stays disabled so your script never leaves this device."
    );
    return;
  }
  setBusy(true);
  setStatus("Rewriting in the cloud…");
  try {
    const res = await rewriteWithCloud(script);
    if (res.kind === "local") {
      renderBadge(els.rewriteBadge, "local");
      els.rewriteText.textContent = rewriteLocally(script);
      setStatus(
        "LOCAL DEMO MODE — showing a structural reshuffle, not an AI rewrite."
      );
    } else {
      renderBadge(els.rewriteBadge, res.source);
      els.rewriteText.textContent = res.text;
      setStatus("Deep rewrite answered by the cloud model.");
    }
    els.rewriteCard.hidden = false;
  } catch (err) {
    console.error(err);
    setStatus("Rewrite failed: " + (err?.message ?? err));
  } finally {
    setBusy(false);
  }
}

async function onSave() {
  if (!lastAnalysis) return;
  els.saveBtn.disabled = true;
  try {
    const { where } = await saveAnalysis({
      scriptExcerpt: lastAnalysis.script.slice(0, 280),
      hooks: lastAnalysis.hooks,
      summary: lastAnalysis.summary,
      openingFix: lastAnalysis.openingFix,
      source: lastAnalysis.source,
    });
    setStatus(
      where === "firestore"
        ? "Saved to Firestore (anonymous account)."
        : "Saved locally in this browser (Firebase not configured)."
    );
    await renderHistory();
  } finally {
    els.saveBtn.disabled = false;
  }
}

async function renderHistory() {
  try {
    const { where, rows } = await listAnalyses(8);
    els.historyNote.textContent =
      where === "firestore"
        ? "Stored in Firestore under your anonymous account."
        : "Stored in this browser only (local demo mode).";
    els.historyList.innerHTML = "";
    if (!rows.length) {
      const li = document.createElement("li");
      li.className = "history-empty";
      li.textContent = "No saved analyses yet — run an analysis and press Save.";
      els.historyList.appendChild(li);
      return;
    }
    for (const r of rows) {
      const li = document.createElement("li");
      const badge = document.createElement("span");
      badge.textContent = badgeFor(r.source ?? "unknown").text;
      badge.className = "history-badge";
      const text = document.createElement("span");
      text.textContent = r.summary || r.scriptExcerpt || "";
      li.append(badge, text);
      els.historyList.appendChild(li);
    }
  } catch (err) {
    console.warn("history render failed", err);
  }
}

async function refreshNanoChip() {
  const a = await checkNanoAvailability();
  const label = {
    available: "Gemini Nano: available on this device",
    downloadable: "Gemini Nano: downloadable",
    downloading: "Gemini Nano: downloading…",
    unavailable: "Gemini Nano: unavailable in this browser",
    unsupported: "Gemini Nano: not supported here (needs Chrome desktop)",
  }[a];
  els.nanoChip.textContent = label;
  els.nanoChip.dataset.state = a;
  els.prepBtn.hidden = !(a === "downloadable" || a === "downloading");
}

function init() {
  const configured = isFirebaseConfigured();
  els.modeChip.textContent = configured
    ? "FIREBASE CONNECTED"
    : "LOCAL DEMO MODE — Firebase not configured";
  els.modeChip.dataset.state = configured ? "live" : "local";

  els.script.addEventListener("input", () => {
    els.charCount.textContent = `${els.script.value.length} characters`;
  });
  els.sampleBtn.addEventListener("click", () => {
    els.script.value = SAMPLE_SCRIPT;
    els.script.dispatchEvent(new Event("input"));
  });
  els.clearBtn.addEventListener("click", () => {
    els.script.value = "";
    els.script.dispatchEvent(new Event("input"));
    els.script.focus();
  });
  els.privateToggle.addEventListener("change", () => {
    els.rewriteBtn.disabled = els.privateToggle.checked;
    setStatus(
      els.privateToggle.checked
        ? "Private Mode ON — analysis runs on-device only. If Gemini Nano is unavailable here, Pocket Producer will tell you instead of using the cloud."
        : "Private Mode off — analysis prefers on-device and may fall back to the cloud."
    );
  });
  els.analyzeBtn.addEventListener("click", onAnalyze);
  els.rewriteBtn.addEventListener("click", onRewrite);
  els.saveBtn.addEventListener("click", onSave);
  els.prepBtn.addEventListener("click", async () => {
    els.prepBtn.disabled = true;
    setStatus("Preparing the on-device model (download may take a while)…");
    try {
      const r = await prepareOnDeviceModel((p) =>
        setStatus(`Downloading on-device model… ${Math.round((p ?? 0) * 100)}%`)
      );
      setStatus(
        r.ok
          ? "On-device model ready."
          : "Could not prepare the on-device model here (" + r.reason + ")."
      );
    } catch (err) {
      setStatus("On-device preparation failed: " + (err?.message ?? err));
    } finally {
      els.prepBtn.disabled = false;
      refreshNanoChip();
    }
  });

  refreshNanoChip();
  renderHistory();
}

init();
