/* MasrGuide v2 — Firebase config (project: al-falaky-erp, shared with the ERP).
   These are public client keys (same as the ERP web app uses) — they are NOT
   secrets. Firestore rules (mg_* collections) allow public READ of published
   content and restrict WRITE to admins (see firestore-mg-rules.txt).
   The app works fully WITHOUT Firebase: bundled data-v2.js + localStorage. */
window.MG_FIREBASE_CONFIG = {
  apiKey: "AIzaSyAwjkKIi1IhOuKaMSFc9FdF5nT5adFuHG0",
  authDomain: "al-falaky-erp.firebaseapp.com",
  projectId: "al-falaky-erp",
  storageBucket: "al-falaky-erp.firebasestorage.app",
  messagingSenderId: "36476864001",
  appId: "1:36476864001:web:9e105f9dd07acfa74ee200"
};
