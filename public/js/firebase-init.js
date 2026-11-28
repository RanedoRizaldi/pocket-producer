// ─────────────────────────────────────────────────────────────────────────────
// Pocket Producer — Firebase bootstrap.
//
// Lazy + guarded: nothing is initialized until the first user action, and
// ONLY when js/config.js contains a real project config. With placeholder
// config the app stays in LOCAL DEMO MODE and this module is a no-op, so
// development and UI testing never need a Firebase project.
//
// App Check: initialized only when APPCHECK_SITE_KEY is set in config.js.
// A debug token (for local dev / hackathon submission) is read from
// localStorage key "pp_appcheck_debug_token" so it is NEVER committed to
// source control.
// ─────────────────────────────────────────────────────────────────────────────

import {
  FIREBASE_CONFIG,
  APPCHECK_SITE_KEY,
  isFirebaseConfigured,
} from "./config.js";

const state = {
  configured: isFirebaseConfigured(),
  app: null,
  auth: null,
  db: null,
  ai: null,
  appCheck: null,
  initError: null,
};

export function getFirebaseState() {
  return state;
}

export async function initFirebase() {
  if (!state.configured) return state; // LOCAL DEMO MODE — nothing to init.
  if (state.app || state.initError) return state;
  try {
    const { initializeApp } = await import("firebase/app");
    state.app = initializeApp(FIREBASE_CONFIG);

    // App Check (required by Firebase AI Logic in production).
    const debugToken = localStorage.getItem("pp_appcheck_debug_token");
    if (debugToken) {
      // Must be set BEFORE initializeAppCheck. Token lives only in this
      // browser's localStorage — never in the repo.
      self.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken;
    }
    if (APPCHECK_SITE_KEY) {
      const { initializeAppCheck, ReCaptchaEnterpriseProvider } =
        await import("firebase/app-check");
      state.appCheck = initializeAppCheck(state.app, {
        provider: new ReCaptchaEnterpriseProvider(APPCHECK_SITE_KEY),
        isTokenAutoRefreshEnabled: true,
      });
    }

    const { getAuth } = await import("firebase/auth");
    state.auth = getAuth(state.app);

    const { getFirestore } = await import("firebase/firestore");
    state.db = getFirestore(state.app);

    // Firebase AI Logic — Gemini Developer API backend (free tier, no
    // billing required for text inference).
    const { getAI, GoogleAIBackend } = await import("firebase/ai");
    state.ai = getAI(state.app, { backend: new GoogleAIBackend() });
  } catch (err) {
    state.initError = err;
    console.error("[PocketProducer] Firebase init failed:", err);
  }
  return state;
}
