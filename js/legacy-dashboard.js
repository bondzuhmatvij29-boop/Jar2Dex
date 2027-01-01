// Legacy dashboard: plain XMLHttpRequest to the Firebase REST API, no modules.
(function () {
  var BASE = 'https://jar2dex-default-rtdb.firebaseio.com/';

  function show(id, value) {
    var el = document.getElementById(id);
    if (el) el.innerHTML = String(value);
  }

  function load(path, done) {
    var xhr = new XMLHttpRequest();
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      if (xhr.status !== 200) return done(null);
      try { done(JSON.parse(xhr.responseText) || {}); }
      catch (e) { done(null); }
    };
    xhr.open('GET', BASE + path + '.json?t=' + new Date().getTime(), true);
    xhr.send(null);
  }

  function failed() { show('status', 'Connection failed.'); }

  function refresh() {
    load('visits', function (visits) {
      if (!visits) return failed();
      var n = 0;
      for (var k in visits) n++;
      show('visitors', n);
    });

    load('presence', function (presence) {
      if (!presence) return failed();
      var now = new Date().getTime(), n = 0;
      for (var k in presence) {
        var p = presence[k];
        if (p && p.status === 'online' && now - p.lastSeen < 90000) n++;
      }
      show('online', n);
    });

    load('activity', function (activity) {
      if (!activity) return failed();
      var ok = 0, bad = 0, latest = null;
      for (var k in activity) {
        var a = activity[k];
        if (!a || !a.action) continue;
        if (a.action === 'conversion_success') ok++;
        if (a.action === 'conversion_failed') bad++;
        if (!latest || a.timestamp > latest.timestamp) latest = a;
      }
      show('success', ok);
      show('failed', bad);
      show('activity', latest
        ? String(latest.action).replace(/[^a-z_]/g, '').replace(/_/g, ' ') + ' - ' + new Date(latest.timestamp).toLocaleString()
        : 'No activity yet.');
      show('status', 'Updated: ' + new Date().toLocaleTimeString());
    });
  }

  refresh();
  setInterval(refresh, 15000);
}());
