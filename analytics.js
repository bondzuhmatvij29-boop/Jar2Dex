// Jar2Dex anonymous analytics. Loads after Firebase config is supplied below.
(() => {
  'use strict';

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

  const status = (message) => {
    window.jar2dexAnalyticsStatus = message;
    console.info('[Jar2Dex analytics]', message);
  };

  Promise.all([
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js')
  ]).then(async ([appMod, authMod, dbMod]) => {
    const app = appMod.initializeApp(firebaseConfig);
    const auth = authMod.getAuth(app);
    const db = dbMod.getDatabase(app);
    const credential = await authMod.signInAnonymously(auth);
    const uid = credential.user.uid;
    const now = () => Date.now();

    const visitRef = dbMod.ref(db, `visits/${uid}`);
    const oldVisit = await dbMod.get(visitRef);
    await dbMod.set(visitRef, {
      firstVisit: oldVisit.exists() ? oldVisit.val().firstVisit : now(),
      lastVisit: now()
    });

    const presenceRef = dbMod.ref(db, `presence/${uid}`);
    await dbMod.onDisconnect(presenceRef).remove();
    await dbMod.set(presenceRef, { lastSeen: now(), status: 'online' });
    const heartbeat = setInterval(() => {
      dbMod.update(presenceRef, { lastSeen: now(), status: 'online' }).catch(() => {});
    }, 30000);

    const activityRef = dbMod.ref(db, `activity/${uid}`);
    const log = async (action, extra = {}) => {
      const allowed = ['file_selected', 'conversion_started', 'conversion_success', 'conversion_failed'];
      if (!allowed.includes(action)) return;
      const safe = {
        action,
        timestamp: now(),
        compiler: ['d8', 'dx', 'smali'].includes(extra.compiler) ? extra.compiler : null,
        files: Number.isInteger(extra.files) ? Math.min(Math.max(extra.files, 0), 100) : null
      };
      await dbMod.set(activityRef, safe);
    };

    window.addEventListener('jar2dex:activity', event => {
      const d = event.detail || {};
      log(d.action, d).catch(error => status(`Analytics event failed: ${error.message}`));
    });

    window.addEventListener('pagehide', () => clearInterval(heartbeat));
    status('Connected');
  }).catch(error => status(`Unavailable: ${error.message}`));
})();
