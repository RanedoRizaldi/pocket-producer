// ─────────────────────────────────────────────────────────────────────────────
// Pocket Producer — ALL AI inference goes through Firebase AI Logic.
// No other model API is called anywhere in this app (hackathon rule).
//
// Three paths, each with a product reason:
//   • analyze  → PREFER_ON_DEVICE  fast, private, offline-capable analysis
//                (Gemini Nano in Chrome), automatic cloud fallback.
//   • private  → ONLY_ON_DEVICE    Private Mode: the script must never
//                leave the device. If Nano is unavailable this THROWS /
//                reports honestly — it never silently falls back to cloud.
//   • rewrite  → ONLY_IN_CLOUD     long, deep rewrite belongs on a cloud
//                Gemini model.
//
// HONEST BADGE: the UI badge is read from `response.inferenceSource`
// (Firebase JS SDK ≥ v12.5), which reports the path that ACTUALLY served
// the response ("ON_DEVICE" or "IN_CLOUD"). It is never guessed.
// ─────────────────────────────────────────────────────────────────────────────

import { initFirebase } from "./firebase-init.js";
import { CLOUD_MODEL } from "./config.js";
import {
  buildAnalyzePrompt,
  buildRewritePrompt,
  parseModelJson,
} from "./core.js";

// Normalize inferenceSource across SDK versions ("ON_DEVICE" / "on_device").
export function sourceFromResponse(response) {
  const raw = response?.inferenceSource;
  if (!raw) return "unknown";
  const s = String(raw).toUpperCase();
  if (s.includes("ON_DEVICE")) return "on_device";
  if (s.includes("CLOUD")) return "in_cloud";
  return "unknown";
}

// What does Chrome itself say about the on-device model (Prompt API)?
// Returns: "available" | "downloadable" | "downloading" | "unavailable"
//          | "unsupported" (API missing — not Chrome desktop, etc.)
export async function checkNanoAvailability() {
  try {
    if (typeof LanguageModel === "undefined") return "unsupported";
    return await LanguageModel.availability();
  } catch {
    return "unsupported";
  }
}

// Trigger the Gemini Nano download ahead of time (e.g. before filming the
// demo), reporting progress 0..1 via onProgress when the SDK supports it.
export async function prepareOnDeviceModel(onProgress) {
  const st = await initFirebase();
  if (!st.configured || !st.ai) return { ok: false, reason: "not_configured" };
  const { getGenerativeModel, InferenceMode } = await import("firebase/ai");
  const model = getGenerativeModel(st.ai, {
    mode: InferenceMode.PREFER_ON_DEVICE,
  });
  if (typeof model.initializeDeviceModel !== "function") {
    return { ok: false, reason: "sdk_unsupported" };
  }
  await model.initializeDeviceModel((p) => {
    if (typeof onProgress === "function") onProgress(p);
  });
  return { ok: true };
}

// Hybrid (or Private-Mode) analysis: 3 hooks + 1-line summary + opening fix.
// Returns { kind: "local" } when no Firebase project is configured, so the
// caller can run the LOCAL DEMO engine instead.
// Throws on Private-Mode failure — the caller shows the honest message.
export async function analyzeWithAI(script, { privateMode = false } = {}) {
  const st = await initFirebase();
  if (!st.configured) return { kind: "local" };
  if (!st.ai) throw st.initError ?? new Error("Firebase AI Logic unavailable");

  if (privateMode) {
    // Pre-check so the user gets a clear, honest message instead of a raw
    // SDK error when Nano cannot run in this browser at all.
    const availability = await checkNanoAvailability();
    if (availability === "unavailable" || availability === "unsupported") {
      const err = new Error("ON_DEVICE_UNAVAILABLE");
      err.availability = availability;
      throw err;
    }
  }

  const { getGenerativeModel, InferenceMode } = await import("firebase/ai");
  // Created inside the click-driven call path: hybrid modes require the
  // model to be created after a user interaction.
  const model = getGenerativeModel(st.ai, {
    mode: privateMode
      ? InferenceMode.ONLY_ON_DEVICE
      : InferenceMode.PREFER_ON_DEVICE,
  });
  const result = await model.generateContent(buildAnalyzePrompt(script));
  const text = result.response.text();
  return {
    kind: "ai",
    source: sourceFromResponse(result.response),
    data: parseModelJson(text), // null if the model ignored the JSON schema
    rawText: text,
  };
}

// Cloud-only deep rewrite for longer drafts.
export async function rewriteWithCloud(script) {
  const st = await initFirebase();
  if (!st.configured) return { kind: "local" };
  if (!st.ai) throw st.initError ?? new Error("Firebase AI Logic unavailable");

  const { getGenerativeModel, InferenceMode } = await import("firebase/ai");
  const params = { mode: InferenceMode.ONLY_IN_CLOUD };
  if (CLOUD_MODEL) params.inCloudParams = { model: CLOUD_MODEL };
  const model = getGenerativeModel(st.ai, params);
  const result = await model.generateContent(buildRewritePrompt(script));
  return {
    kind: "ai",
    source: sourceFromResponse(result.response),
    text: result.response.text(),
  };
}
