// ── APP CONFIG ──
const API_BASE = (() => {
  const port = window.location.port;
  if (port === '8000' || port === '8010') return window.location.origin;
  return 'http://localhost:8000';
})();

// ── FIREBASE CONFIG (optional) ──
// Uncomment and fill in your Firebase project config to enable cross-device doctor lookup.
// Without this, the app uses localStorage (same-device only).
//
// const FIREBASE_CONFIG = {
//   apiKey: "YOUR_API_KEY",
//   authDomain: "YOUR_PROJECT.firebaseapp.com",
//   projectId: "YOUR_PROJECT_ID",
//   storageBucket: "YOUR_PROJECT.appspot.com",
//   messagingSenderId: "YOUR_SENDER_ID",
//   appId: "YOUR_APP_ID"
// };
