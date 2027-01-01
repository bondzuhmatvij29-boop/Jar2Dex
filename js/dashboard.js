
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getDatabase,
  ref,
  get
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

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

const $ = id => document.getElementById(id);

function display(id, value) {
  const element = $(id);
  if (element) element.textContent = String(value);
}

function count(data) {
  return data && typeof data === "object"
    ? Object.keys(data).length
    : 0;
}

function formatDate(timestamp) {
  const date = new Date(Number(timestamp));
  return isNaN(date.getTime()) ? "Unknown time" : date.toLocaleString();
}

async function refreshDashboard() {
  try {
    const [visitsSnapshot, presenceSnapshot, activitySnapshot] =
      await Promise.all([
        get(ref(db, "visits")),
        get(ref(db, "presence")),
        get(ref(db, "activity"))
      ]);

    const visits = visitsSnapshot.val() || {};
    const presence = presenceSnapshot.val() || {};
    const activity = activitySnapshot.val() || {};

    const now = Date.now();
    let online = 0;
    let success = 0;
    let failed = 0;
    let latest = null;

    Object.keys(presence).forEach(uid => {
      const item = presence[uid];

      if (
        item &&
        item.status === "online" &&
        now - Number(item.lastSeen || 0) < 90000
      ) {
        online++;
      }
    });

    Object.keys(activity).forEach(uid => {
      const item = activity[uid];
      if (!item) return;

      if (item.action === "conversion_success") success++;
      if (item.action === "conversion_failed") failed++;

      if (
        !latest ||
        Number(item.timestamp || 0) > Number(latest.timestamp || 0)
      ) {
        latest = item;
      }
    });

    display("visitors", count(visits));
    display("online", online);
    display("success", success);
    display("failed", failed);

    if (latest) {
      display(
        "activity",
        latest.action.replace(/_/g, " ") +
        " — " +
        formatDate(latest.timestamp)
      );
    } else {
      display("activity", "No activity yet.");
    }

    display("dashboardStatus", "Updated: " + new Date().toLocaleTimeString());

  } catch (error) {
    console.error("Dashboard error:", error);
    display("dashboardStatus", "Firebase connection failed.");
  }
}

refreshDashboard();
window.setInterval(refreshDashboard, 15000);
