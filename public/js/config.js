// ─────────────────────────────────────────────────────────────────────────────
// Pocket Producer — central configuration.
//
// THIS IS THE ONLY FILE YOU EDIT to connect the app to a real Firebase
// project. Paste the web config from Firebase Console → Project settings →
// "Your apps" → Web app. Until every value below is real (no "YOUR_"
// placeholders), the app runs in LOCAL DEMO MODE: the full UI flow works
// with a built-in sample engine, every result is badged "LOCAL DEMO", and
// nothing leaves the browser.
//
// SECURITY: the values below are Firebase *web* config identifiers, not
// secrets — they are safe to ship in client code. Real protection comes
// from App Check + Firestore security rules. NEVER put service-account
// keys, Gemini API keys, or App Check debug tokens in this file.
// ─────────────────────────────────────────────────────────────────────────────

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCCf_HJgZ27Dav6EUJi_qVhvYsCeoQ8VRI",
  authDomain: "pocket-producer-abccb.firebaseapp.com",
  projectId: "pocket-producer-abccb",
  storageBucket: "pocket-producer-abccb.firebasestorage.app",
  messagingSenderId: "616209164815",
  appId: "1:616209164815:web:f711c2a50be07db788117a",
};

// reCAPTCHA Enterprise site key for App Check (public site key, not a
// secret). Leave empty until App Check is enabled in the Firebase Console.
export const APPCHECK_SITE_KEY = "6LcnmTYuAAAAAHx2F5ASIkPVhmzmnMC4cYpA1mjJ";

// Cloud model used for the "Deep rewrite" path. "" = Firebase AI Logic SDK
// default (gemini-3.5-flash-lite in JS SDK v13). Set a larger model here
// once the project exists and the model is confirmed in the console.
export const CLOUD_MODEL = "";

// Firebase JS SDK version used by the import map in index.html.
// KEEP IN SYNC with the URLs in index.html.
export const SDK_VERSION = "13.3.0";

// True only when the placeholder config has been fully replaced.
export function isFirebaseConfigured(cfg = FIREBASE_CONFIG) {
  const filled = (v) =>
    typeof v === "string" && v.length > 0 && !v.startsWith("YOUR_");
  return filled(cfg.apiKey) && filled(cfg.projectId) && filled(cfg.appId);
}
