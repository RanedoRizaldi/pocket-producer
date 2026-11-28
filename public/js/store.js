// ─────────────────────────────────────────────────────────────────────────────
// Pocket Producer — saved analyses.
//
// With a real Firebase config: Anonymous Auth + Firestore (collection
// "scripts"). Without config (LOCAL DEMO MODE): localStorage, and the UI
// says so. This module is the ONLY place that touches Firestore.
// ─────────────────────────────────────────────────────────────────────────────

import { initFirebase } from "./firebase-init.js";

const LS_KEY = "pp_history_v1";
const MAX_LOCAL = 20;

function loadLocal() {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveLocal(entry) {
  const list = loadLocal();
  list.unshift({ ...entry, createdAt: Date.now() });
  localStorage.setItem(LS_KEY, JSON.stringify(list.slice(0, MAX_LOCAL)));
}

// Returns { where: "firestore" | "local" }.
export async function saveAnalysis(entry) {
  const st = await initFirebase();
  if (st.configured && st.auth && st.db && !st.initError) {
    try {
      const { signInAnonymously } = await import("firebase/auth");
      if (!st.auth.currentUser) await signInAnonymously(st.auth);
      const { collection, addDoc, serverTimestamp } =
        await import("firebase/firestore");
      await addDoc(collection(st.db, "scripts"), {
        ...entry,
        uid: st.auth.currentUser?.uid ?? null,
        createdAt: serverTimestamp(),
      });
      return { where: "firestore" };
    } catch (err) {
      console.warn(
        "[PocketProducer] Firestore save failed, keeping a local copy:",
        err
      );
    }
  }
  saveLocal(entry);
  return { where: "local" };
}

// Newest first. Falls back to local entries whenever Firestore is
// unavailable or empty.
export async function listAnalyses(limit = 10) {
  const st = await initFirebase();
  if (st.configured && st.auth && st.db && !st.initError) {
    try {
      const { signInAnonymously } = await import("firebase/auth");
      if (!st.auth.currentUser) await signInAnonymously(st.auth);
      const {
        collection,
        query,
        orderBy,
        limit: fsLimit,
        getDocs,
      } = await import("firebase/firestore");
      const q = query(
        collection(st.db, "scripts"),
        orderBy("createdAt", "desc"),
        fsLimit(limit)
      );
      const snap = await getDocs(q);
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      if (rows.length) return { where: "firestore", rows };
    } catch (err) {
      console.warn("[PocketProducer] Firestore list failed:", err);
    }
  }
  return { where: "local", rows: loadLocal().slice(0, limit) };
}
