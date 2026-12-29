
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getDatabase,
  ref,
  set,
  update,
  onDisconnect
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";
import {
  getAuth,
  signInAnonymously
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyAj0gnsJag631_LtCNQ4RVkLuE6CtFVTN8",
  authDomain: "jar2dex.firebaseapp.com",
  databaseURL: "https://jar2dex-default-rtdb.firebaseio.com",
  projectId: "jar2dex",
  storageBucket: "jar2dex.firebasestorage.app",
  messagingSenderId: "709207407198",
  appId: "1:709207407198:web:762890971db29c08fed2cf",
  measurementId: "G-LJLMREGW8K"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);

let uid = null;

async function startAnalytics() {
  try {
    const credentials = await signInAnonymously(auth);
    uid = credentials.user.uid;

    const presence = ref(db, "presence/" + uid);
    const visit = ref(db, "visits/" + uid);

    await set(visit, {
      lastVisit: Date.now()
    });

    await onDisconnect(presence).set({
      online: false,
      lastSeen: Date.now()
    });

    await set(presence, {
      online: true,
      lastSeen: Date.now()
    });

    setInterval(function () {
      update(presence, {
        online: true,
        lastSeen: Date.now()
      }).catch(console.error);
    }, 30000);

  } catch (error) {
    console.warn("Jar2Dex analytics:", error);
  }
}

function track(type, details) {
  if (!uid) return;

  const allowed = [
    "file_selected",
    "conversion_started",
    "conversion_success",
    "conversion_failed"
  ];

  if (allowed.indexOf(type) === -1) return;

  set(ref(db, "activity/" + uid), {
    type: type,
    timestamp: Date.now(),
    details: details || {}
  }).catch(console.error);
}

window.addEventListener("jar2dex:activity", function (event) {
  const data = event.detail || {};
  track(data.type, data.details);
});

window.Jar2DexAnalytics = {
  track: track
};

startAnalytics();
