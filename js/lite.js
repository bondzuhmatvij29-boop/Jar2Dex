// Jar2Dex Lite. ES5 syntax, no fetch, no async, no DecompressionStream.
// Old browsers check the archive; browsers that can run CheerpJ also convert it.
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function text(id, value) { $(id).innerHTML = ''; $(id).appendChild(document.createTextNode(value)); }
  function fail(message) { text('error', message); $('error').hidden = false; $('error').style.display = 'block'; }
  function hide(id) { $(id).hidden = true; $(id).style.display = 'none'; }
  function show(id) { $(id).hidden = false; $(id).style.display = 'block'; }

  var canConvert = !!(window.Promise && window.WebAssembly && window.Blob &&
    window.URL && typeof window.cheerpjInit === 'function');
  var engines = {}, jar = null, entries = [], smali = [], busy = false, booted = null;

  // ---------- ZIP ----------
  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return u16(b, o) + u16(b, o + 2) * 65536; }

  function listZip(b) {
    var end = b.length - 22, list = [], i, j, p, len, name;
    while (end >= 0 && u32(b, end) !== 0x06054b50) end--;
    if (end < 0) throw new Error('This is not a valid JAR/ZIP archive.');
    p = u32(b, end + 16);
    for (i = 0; i < u16(b, end + 10); i++) {
      if (u32(b, p) !== 0x02014b50) throw new Error('The archive directory is damaged.');
      len = u16(b, p + 28);
      name = '';
      for (j = 0; j < len; j++) name += String.fromCharCode(b[p + 46 + j]);
      list.push({ name: name, method: u16(b, p + 10), packed: u32(b, p + 20), size: u32(b, p + 24), offset: u32(b, p + 42) });
      p += 46 + len + u16(b, p + 30) + u16(b, p + 32);
    }
    return list;
  }

  // Small DEFLATE decoder (RFC 1951)
  function inflate(src, size) {
    var out = new Uint8Array(size), n = 0, pos = 0, buf = 0, cnt = 0, last, type, i;

    function bits(need) {
      while (cnt < need) {
        if (pos >= src.length) throw new Error('The archive is damaged.');
        buf |= src[pos++] << cnt;
        cnt += 8;
      }
      var v = buf & ((1 << need) - 1);
      buf >>>= need;
      cnt -= need;
      return v;
    }
    function tree(lengths) {
      var count = [], offs = [], symbol = [], i;
      for (i = 0; i < 16; i++) count[i] = 0;
      for (i = 0; i < lengths.length; i++) count[lengths[i]]++;
      count[0] = 0;
      offs[1] = 0;
      for (i = 1; i < 15; i++) offs[i + 1] = offs[i] + count[i];
      for (i = 0; i < lengths.length; i++) if (lengths[i]) symbol[offs[lengths[i]]++] = i;
      return { count: count, symbol: symbol };
    }
    function decode(t) {
      var code = 0, first = 0, index = 0, len;
      for (len = 1; len < 16; len++) {
        code |= bits(1);
        if (code - first < t.count[len]) return t.symbol[index + code - first];
        index += t.count[len];
        first = (first + t.count[len]) << 1;
        code <<= 1;
      }
      throw new Error('The archive is damaged.');
    }

    var LB = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
    var LE = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
    var DB = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
    var DE = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
    var ORDER = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];

    do {
      last = bits(1);
      type = bits(2);
      if (type === 0) {
        buf = 0; cnt = 0;
        var len = u16(src, pos);
        pos += 4;
        for (i = 0; i < len; i++) out[n++] = src[pos++];
        continue;
      }
      if (type === 3) throw new Error('The archive is damaged.');
      var lengths = [], lit, dist, hl, hd, hc, code, sym, repeat, value;
      if (type === 1) {
        for (i = 0; i < 288; i++) lengths[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8;
        lit = tree(lengths);
        lengths = [];
        for (i = 0; i < 30; i++) lengths[i] = 5;
        dist = tree(lengths);
      } else {
        hl = bits(5) + 257; hd = bits(5) + 1; hc = bits(4) + 4;
        for (i = 0; i < 19; i++) lengths[i] = 0;
        for (i = 0; i < hc; i++) lengths[ORDER[i]] = bits(3);
        code = tree(lengths);
        lengths = [];
        while (lengths.length < hl + hd) {
          sym = decode(code);
          if (sym < 16) { lengths.push(sym); continue; }
          value = sym === 16 ? lengths[lengths.length - 1] : 0;
          repeat = sym === 16 ? 3 + bits(2) : sym === 17 ? 3 + bits(3) : 11 + bits(7);
          while (repeat--) lengths.push(value);
        }
        lit = tree(lengths.slice(0, hl));
        dist = tree(lengths.slice(hl));
      }
      for (;;) {
        sym = decode(lit);
        if (sym === 256) break;
        if (sym < 256) { out[n++] = sym; continue; }
        var length = LB[sym - 257] + bits(LE[sym - 257]);
        var d = decode(dist);
        var from = n - DB[d] - bits(DE[d]);
        while (length--) out[n++] = out[from++];
      }
    } while (!last);
    if (n !== size) throw new Error('The archive is damaged.');
    return out;
  }

  function extract(bytes, e) {
    var start = e.offset + 30 + u16(bytes, e.offset + 26) + u16(bytes, e.offset + 28);
    var data = bytes.subarray(start, start + e.packed);
    if (e.method === 0) return data;
    if (e.method !== 8) throw new Error('Unsupported ZIP compression.');
    return inflate(data, e.size);
  }

  // ---------- UI ----------
  function refresh() {
    var o = $('compiler').options[$('compiler').selectedIndex];
    $('convert').disabled = busy || !canConvert || !jar || (!smali.length && (!o || o.disabled));
    $('file').disabled = busy;
  }

  function loadEngine(key, label, attempt) {
    var option = $('compiler').options[key === 'd8' ? 0 : 1];
    var xhr = new XMLHttpRequest();
    function again(reason) {
      if (attempt < 3) return setTimeout(function () { loadEngine(key, label, attempt + 1); }, 2000);
      option.text = label + ' (could not load)';
      fail(label + ' load error: ' + reason);
    }
    xhr.open('GET', 'vendor/' + key + '.jar', true);
    xhr.responseType = 'arraybuffer';
    xhr.onprogress = function (e) {
      if (e.lengthComputable) option.text = label + ' (loading ' + Math.round(e.loaded / e.total * 100) + '%)';
    };
    xhr.onload = function () {
      if (xhr.status !== 200 || !xhr.response) return again('HTTP ' + xhr.status);
      engines[key] = new Uint8Array(xhr.response);
      option.text = label;
      option.disabled = false;
      if (!engines[$('compiler').value]) option.selected = true;
      refresh();
    };
    xhr.onerror = function () { again('network error'); };
    xhr.send(null);
  }

  function choose() {
    var file = $('file').files && $('file').files[0];
    jar = null; smali = []; entries = [];
    hide('error'); hide('info'); hide('result'); show('settings'); refresh();
    if (!file) return;
    if (!window.FileReader || !window.Uint8Array) return fail('This browser cannot read local files.');
    if (!/\.(jar|zip)$/i.test(file.name)) return fail('Choose a .jar or .zip file.');
    if (file.size > 100 * 1048576) return fail('The limit is 100 MB.');
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var bytes = new Uint8Array(reader.result), classes = 0, i;
        entries = listZip(bytes);
        for (i = 0; i < entries.length; i++) {
          if (/\.smali$/.test(entries[i].name)) smali.push(entries[i]);
          if (/\.class$/.test(entries[i].name)) classes++;
        }
        if (!smali.length && !classes) throw new Error('This JAR has no .smali or .class files.');
        jar = bytes;
        text('info', file.name + ': ' + classes + ' .class, ' + smali.length + ' .smali' +
          (canConvert ? '' : '. This browser cannot convert (CheerpJ is not available), only check.'));
        show('info');
        if (smali.length) hide('settings');
      } catch (e) { fail(e.message); }
      refresh();
    };
    reader.onerror = function () { fail('Could not read the file.'); };
    reader.readAsArrayBuffer(file);
  }

  function addDownload(name, data) {
    var p = document.createElement('p'), a = document.createElement('a');
    a.href = window.URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }));
    a.download = name;
    a.appendChild(document.createTextNode('Download ' + name));
    p.appendChild(a);
    $('result').appendChild(p);
    show('result');
  }

  function readBlob(blob) {
    return new Promise(function (resolve) {
      var reader = new FileReader();
      reader.onload = function () { resolve(new Uint8Array(reader.result)); };
      reader.readAsArrayBuffer(blob);
    });
  }

  function run() {
    var key = smali.length ? 'smali' : $('compiler').value;
    var stamp = new Date().getTime(), api = $('api').value;
    var out = '/files/' + stamp + (key === 'smali' ? '.dex' : '.zip');
    var path = '/str/' + key + '.jar';
    var args;
    cheerpjAddStringFile(path, engines[key]);
    if (key === 'smali') {
      var list = listZip(engines.smali), main = 'org.jf.smali.Main', i;
      for (i = 0; i < list.length; i++) {
        if (list[i].name === 'com/android/tools/smali/smali/Main.class') main = 'com.android.tools.smali.smali.Main';
      }
      args = [main, path, 'a', '-a', api, '-o', out];
      for (i = 0; i < smali.length; i++) {
        var source = '/str/' + stamp + '-' + i + '.smali';
        cheerpjAddStringFile(source, extract(jar, smali[i]));
        args.push(source);
      }
    } else {
      cheerpjAddStringFile('/str/input.jar', jar);
      args = key === 'd8'
        ? ['com.android.tools.r8.D8', path, '--release', '--min-api', api, '--output', out, '/str/input.jar']
        : ['com.android.dx.command.Main', path, '--dex', '--output=' + out, '/str/input.jar'];
    }
    return cheerpjRunMain.apply(null, args).then(function (code) {
      if (code !== 0) throw new Error('Compiler failed (exit code ' + code + '). See Compiler Log.');
      return cjFileBlob(out);
    }).then(readBlob).then(function (bytes) {
      if (key === 'smali') return addDownload('classes.dex', bytes);
      var list = listZip(bytes), found = 0, i;
      for (i = 0; i < list.length; i++) {
        if (/^classes\d*\.dex$/.test(list[i].name)) {
          addDownload(list[i].name, extract(bytes, list[i]));
          found++;
        }
      }
      if (!found) throw new Error('No DEX file was produced.');
    });
  }

  function loadSmali() {
    if (!smali.length || engines.smali) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', 'vendor/smali.jar', true);
      xhr.responseType = 'arraybuffer';
      xhr.onload = function () {
        if (xhr.status !== 200) return reject(new Error('smali.jar: HTTP ' + xhr.status));
        engines.smali = new Uint8Array(xhr.response);
        resolve();
      };
      xhr.onerror = function () { reject(new Error('smali.jar: network error')); };
      xhr.send(null);
    });
  }

  function finish(message) {
    busy = false;
    text('stage', message);
    refresh();
  }

  function convert() {
    busy = true; refresh();
    hide('error'); $('result').innerHTML = ''; hide('result'); text('console', '');
    show('progress');
    text('stage', 'Working. The first run can take several minutes...');
    booted = booted || cheerpjInit({ version: 17 });
    booted.then(loadSmali).then(run).then(function () {
      finish('Done');
    }, function (e) {
      fail((e && e.message) || String(e));
      finish('Failed');
    });
  }

  $('file').onchange = choose;
  $('compiler').onchange = refresh;
  $('convert').onclick = convert;
  if (canConvert) {
    loadEngine('d8', 'D8', 1);
    loadEngine('dx', 'DX', 1);
  } else {
    hide('settings');
    fail('This browser cannot run the converter. You can still check an archive.');
  }

  if (window.jar2dexTest) window.jar2dexTest(listZip, extract, inflate);
}());
