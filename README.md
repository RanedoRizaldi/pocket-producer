# Pocket Producer — Hybrid Script Doctor for Short-Form Creators

**#BuildHybridAI 2026 · Web / Chrome entry**

Solo short-form creators (Shorts, Reels, TikTok) lose viewers in the first
three seconds. Pocket Producer is a script doctor that reads a draft script
and returns **3 hook alternatives, a one-line summary, and one concrete fix
for the opening** — instantly, privately, and even offline — plus a
**deep rewrite** mode for longer drafts.

## How Firebase AI Logic hybrid inference is used

Every AI request in this app goes through **Firebase AI Logic** (Gemini
Developer API backend). No other model API is called. Each feature uses the
inference mode that fits its product shape:

| Feature | Inference mode | Why |
|---|---|---|
| Script analysis (hooks, summary, opening fix) | `PREFER_ON_DEVICE` | Short, single-turn prompts: Gemini Nano answers on-device — fast, free, private, works offline. Falls back to a cloud Gemini model automatically when Nano is unavailable. |
| Private Mode (toggle) | `ONLY_ON_DEVICE` | Sensitive drafts (journals, unreleased scripts) must never leave the device. If Nano is unavailable, the app says so honestly and runs **nothing** — it never silently falls back to the cloud. |
| Deep rewrite | `ONLY_IN_CLOUD` | Long-form restructuring belongs on a cloud Gemini model. Disabled while Private Mode is on. |

**Honest badge:** every result carries a large badge — `ON-DEVICE · Gemini
Nano`, `CLOUD · Gemini`, or `LOCAL DEMO` — read from the Firebase AI Logic
property `response.inferenceSource` (JS SDK ≥ v12.5), i.e. the path that
*actually* served the response. It is never guessed or hardcoded.

Other Firebase products: **App Check** (required by AI Logic), **Anonymous
Auth** + **Firestore** for saving analyses, **Firebase Hosting** for
delivery.

## Run it locally (no Firebase project needed)

With the placeholder config the app runs in **LOCAL DEMO MODE**: the whole
UI flow works with a built-in deterministic sample engine (clearly badged
`LOCAL DEMO · no AI model ran`), and saved analyses go to `localStorage`.

```bash
cd app/public
python3 -m http.server 8080
# open http://localhost:8080  (any static server works — e.g. npx serve .)
```

> ES modules + import maps require serving over http(s); opening
> `index.html` as a `file://` will not work.

## Owner setup checklist (one-time, ~15 minutes, $0)

Do these in the project owner's own Google account. **Never enable
billing** — text inference is free-tier.

1. **Create the Firebase project** — [Firebase Console](https://console.firebase.google.com)
   → Add project (name e.g. `pocket-producer`). Google Analytics optional.
2. **Register a Web app** — Project overview → `</>` → nickname
   `Pocket Producer Web` → copy the `firebaseConfig` object.
3. **Paste the config** into `app/public/js/config.js` (replace every
   `YOUR_...` value) and set the project id in `app/.firebaserc`.
   The header chip flips from `LOCAL DEMO MODE` to `FIREBASE CONNECTED`.
4. **Enable AI Logic** — Console → Build → **AI Logic** → Get started →
   choose the **Gemini Developer API** (free tier, no billing account).
5. **Enable App Check** (required by AI Logic) — Console → Build →
   **App Check** → register the Web app with **reCAPTCHA Enterprise** →
   copy the site key into `APPCHECK_SITE_KEY` in `js/config.js`.
   - For local testing / the hackathon submission, a **debug token** is
     accepted: Console → App Check → Manage debug tokens → add token,
     then in the browser console run
     `localStorage.setItem('pp_appcheck_debug_token', '<token>')` and
     reload. The app reads it from there — debug tokens are **never**
     committed to this repo.
6. **Enable Anonymous Auth** — Console → Build → Authentication →
   Sign-in method → **Anonymous** → Enable.
7. **Create Firestore** — Console → Build → Firestore Database → Create
   database (production mode). Suggested starter rules for the `scripts`
   collection (tighten before any public launch):
   ```
   match /scripts/{id} {
     allow read, write: if request.auth != null
       && request.resource.data.uid == request.auth.uid;
   }
   ```
8. **Deploy Hosting**
   ```bash
   npm install -g firebase-tools   # once
   firebase login
   cd app && firebase deploy --only hosting
   ```
9. **Public repo** — push this folder to a public GitHub/GitLab repo
   (this `LICENSE`, Apache-2.0, is detected by GitHub automatically).
10. **Devpost** — create the owner's Devpost account and start the
    #BuildHybridAI 2026 submission (description, repo URL, Hosting URL,
    YouTube demo video ≤ 3 min).

## Recording the on-device demo (Chrome desktop)

On-device inference needs **Chrome on desktop** with Gemini Nano:

1. `chrome://flags` → enable **Prompt API for Gemini Nano** and set
   **Optimization Guide On Device Model** to
   *Enabled BypassPerfRequirement* → Relaunch.
2. Open the deployed app — the header chip shows Nano availability.
   If it says *downloadable*, press **Prepare on-device model** and wait
   for the download to finish **before** recording.
3. Demo beats: paste script → Analyze → badge shows `ON-DEVICE`;
   turn Wi-Fi **off** → Analyze again → still works; turn Wi-Fi on →
   Deep rewrite → badge shows `CLOUD`.

## Project layout

```
app/
  firebase.json        Hosting config (public dir = public/)
  .firebaserc          project placeholder
  public/
    index.html         page + Firebase SDK import map (v13.3.0)
    styles.css
    js/
      config.js        THE file to edit: Firebase config + App Check key
      firebase-init.js lazy Firebase bootstrap (no-op in local demo mode)
      ai-logic.js      all Firebase AI Logic calls + honest source badge
      core.js          prompts, JSON parsing, LOCAL DEMO engine (pure, tested)
      store.js         Firestore / localStorage saved analyses
      main.js          UI wiring
```

## Cost & privacy notes

- Text inference via the Gemini Developer API backend is free within
  limits; this app never enables billing and never calls paid models.
- In Private Mode the script is processed only by Gemini Nano on the
  device; the app proves it by refusing to run when Nano is unavailable.
- Firebase web config values in `config.js` are identifiers, not secrets.
  Protection comes from App Check + Firestore rules.
