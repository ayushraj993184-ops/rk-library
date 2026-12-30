/**
 * RK Library — Firebase & Runtime Configuration
 *
 * Out of the box, the application runs in LocalStorage Demo Mode so every
 * feature (live seat tracking, image uploads, student login, admin CMS) works
 * immediately without any backend setup.
 *
 * To connect live Firebase (Authentication + Cloud Firestore + Storage):
 * 1. Create a project at https://console.firebase.google.com/
 * 2. Enable Authentication -> Email/Password
 * 3. Enable Cloud Firestore (deploy firestore.rules included in this repo)
 * 4. Enable Firebase Storage (optional, for cloud-hosted image uploads)
 * 5. Create an admin document in Firestore: collection `admins`, doc ID = your admin UID, `{ role: "admin", email: "..." }`
 * 6. Replace the placeholder values below with your web app config.
 */

export const FIREBASE_CONFIG = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// Demo Admin credentials shown on the Admin Login screen in LocalStorage mode
export const DEMO_ADMIN = {
  email: "admin@rklibrary.in",
  password: "admin123"
};

// Demo Student credentials shown on the Student Portal login screen
export const DEMO_STUDENT = {
  email: "ananya.verma@rklibrary.in",
  password: "student123"
};

export function isFirebaseConfigured() {
  const { apiKey, projectId, authDomain } = FIREBASE_CONFIG;
  return Boolean(
    apiKey &&
    projectId &&
    authDomain &&
    !apiKey.startsWith("YOUR_") &&
    !projectId.startsWith("YOUR_") &&
    !authDomain.startsWith("YOUR_")
  );
}

// LocalStorage persistence keys
export const STORAGE_KEYS = {
  DB: "rk_library_db_v1",
  SESSION: "rk_library_session_v1",
  THEME: "rk_library_theme_v1"
};
