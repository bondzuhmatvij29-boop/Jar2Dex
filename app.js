'use strict';

// ---------- ZIP and DEX helpers (no DOM) ----------
function listZip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('This is not a valid JAR/ZIP archive.');
  const count = v.getUint16(end + 10, true);
  let p = v.getUint32(end + 16, true);
  const entries = [];
  for (let i = 0; i < count; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('The archive directory is damaged.');
    const nameLen = v.getUint16(p + 28, true);
    entries.push({
      name: new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLen)),
      method: v.getUint16(p + 10, true),
      size: v.getUint32(p + 20, true),
      offset: v.getUint32(p + 42, true)
    });
    p += 46 + nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return entries;
}

async function extract(bytes, e) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const start = e.offset + 30 + v.getUint16(e.offset + 26, true) + v.getUint16(e.offset + 28, true);
  const data = bytes.slice(start, start + e.size);
  if (e.method === 0) return data;
  if (e.method !== 8) throw new Error('Unsupported ZIP compression.');
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function checkDex(d) {
  const magic = String.fromCharCode(...d.subarray(0, 8));
  if (d.length < 112 || !/^dex\n\d{3}\0$/.test(magic)) throw new Error('Output is not a DEX file (bad header).');
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength);
  if (v.getUint32(32, true) !== d.length) throw new Error('DEX size does not match its header.');
  let a = 1, b = 0;
  for (let i = 12; i < d.length; i++) { a = (a + d[i]) % 65521; b = (b + a) % 65521; }
  if (v.getUint32(8, true) !== ((b << 16 | a) >>> 0)) throw new Error('DEX checksum is wrong.');
  return magic.slice(4, 7);
}

// ---------- UI ----------
if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  const RUNTIMES = { d8: ['D8', 'vendor/d8.jar'], dx: ['DX', 'vendor/dx.jar'] };
  let jar = null, sources = null, busy = false, booted = null, urls = [];

  const track = (action, detail = {}) => {
    window.dispatchEvent(new CustomEvent('jar2dex:activity', {
      detail: { action, ...detail }
    }));
  };

  const refresh = () => {
    const o = $('compiler').selectedOptions[0];
    $('convert').disabled = busy || !jar || (!sources && (!o || o.disabled));
    $('compiler').parentElement.hidden = !!sources;
    $('settings').disabled = $('file').disabled = busy;
  };
  const fail = msg => { $('error').textContent = msg; $('error').hidden = false; };
  const stage = (n, text) => { $('bar').value = n; $('stage').textContent = text; };
  const clear = () => {
    $('error').hidden = $('result').hidden = $('progress').hidden = true;
    urls.forEach(URL.revokeObjectURL); urls = [];
  };

  const engines = {};
  function enable(key) {
    const o = $('compiler').querySelector(`[value=${key}]`);
    o.disabled = false;
    o.textContent = RUNTIMES[key][0];
    if (!$('compiler').value || $('compiler').selectedOptions[0].disabled) o.selected = true;
  }

  async function fromVendor(...names) {
    for (const name of names) {
      const response = await fetch(`vendor/${name}`, { cache: 'no-store' });
      if (!response.ok) continue;
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes[0] === 0x50 && bytes[1] === 0x4b) return bytes;
    }
    return null;
  }

  async function assemble(api, step) {
    engines.asm = await fromVendor('smali.jar', 'smali-3.0.10-fat.jar', 'smali-2.5.2.jar');
    if (!engines.asm) throw new Error('Bundled Smali compiler is missing: expected vendor/smali.jar.');
    const smaliEntries = new Set(listZip(engines.asm).map(e => e.name));
    const smaliMain = smaliEntries.has('com/android/tools/smali/smali/Main.class')
      ? 'com.android.tools.smali.smali.Main'
      : smaliEntries.has('org/jf/smali/Main.class') ? 'org.jf.smali.Main' : null;
    if (!smaliMain) {
      throw new Error('The selected Smali JAR has no supported main class. Expected com.android.tools.smali.smali.Main (Smali 3.x) or org.jf.smali.Main (Smali 2.x).');
    }
    cheerpjAddStringFile('/str/smali.jar', engines.asm);
    step(2, `Unpacking ${sources.length} .smali files`);
    const run = Date.now(), paths = [];
    for (const [i, entry] of sources.entries()) {
      paths.push(`/str/${run}-${i}.smali`);
      cheerpjAddStringFile(paths[i], await extract(jar, entry));
    }
    step(2, 'Assembling with smali');
    const out = `/files/smali-${run}.dex`;
    const code = await cheerpjRunMain(smaliMain, '/str/smali.jar', 'a', '-a', api, '-o', out, ...paths);
    if (code !== 0) throw new Error(`smali failed (exit code ${code}). Open “Compiler log”, then reload the page.`);
    const blob = await cjFileBlob(out).catch(() => { throw new Error('smali produced no DEX. See “Compiler log” for the line with the error.'); });
    return [{ name: 'classes.dex', dex: new Uint8Array(await blob.arrayBuffer()) }];
  }

  async function detect() {
    for (const [key, [label]] of Object.entries(RUNTIMES)) {
      const o = $('compiler').querySelector(`[value=${key}]`);
      try {
        const bytes = await fromVendor(key === 'd8' ? 'd8.jar' : 'dx.jar');
        if (bytes) {
          engines[key] = bytes;
          enable(key);
        } else {
          o.disabled = true;
          o.textContent = `${label} (missing from package)`;
        }
      } catch (e) {
        o.disabled = true;
        o.textContent = `${label} (could not load)`;
        console.warn(e);
      }
    }
    refresh();
  }

  async function select(file) {
    if (!file || busy) return;
    clear(); jar = sources = null; $('info').hidden = true; refresh();
    try {
      if (!/\.(jar|zip)$/i.test(file.name)) throw new Error('Choose a file ending in .jar.');
      if (file.size > 100 * 1048576) throw new Error('The limit is 100 MB.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const entries = listZip(bytes);
      const smali = entries.filter(e => e.name.endsWith('.smali'));
      const classes = entries.filter(e => e.name.endsWith('.class')).length;
      if (!smali.length && !classes) throw new Error('This JAR has no .smali or .class files.');
      sources = smali.length ? smali : null;
      jar = bytes;
      $('info').textContent = `${file.name}, ${(file.size / 1024).toFixed(1)} KB, ${file.type || 'application/java-archive'}, ${sources ? `${smali.length} .smali files` : `${classes} classes`}`;
      $('info').hidden = false;
      track('file_selected');
    } catch (e) { fail(e.message); }
    refresh();
  }

  async function compile(key, api, step) {
    if (!engines[key]) throw new Error(`Bundled ${RUNTIMES[key][0]} compiler is unavailable. Check that ${RUNTIMES[key][1]} exists on GitHub Pages.`);
    cheerpjAddStringFile(`/str/${key}.jar`, engines[key]);
    const cp = `/str/${key}.jar`;
    step(2, `Compiling with ${RUNTIMES[key][0]}. The first run can take several minutes`);
    const out = '/files/out.zip';
    const code = key === 'd8'
      ? await cheerpjRunMain('com.android.tools.r8.D8', cp, '--release', '--min-api', api, '--output', out, '/str/input.jar')
      : await cheerpjRunMain('com.android.dx.command.Main', cp, '--dex', `--min-sdk-version=${api}`, '--multi-dex', `--output=${out}`, '/str/input.jar');
    if (code !== 0) throw new Error(`The compiler failed (exit code ${code}). Open “Compiler log”, then reload the page before retrying.`);
    const zip = new Uint8Array(await (await cjFileBlob(out)).arrayBuffer());
    const entries = listZip(zip).filter(e => /^classes\d*\.dex$/.test(e.name));
    return Promise.all(entries.map(async e => ({ name: e.name, dex: await extract(zip, e) })));
  }

  async function convert() {
    clear(); busy = true; refresh();
    $('progress').hidden = false; $('console').textContent = '';
    const key = $('compiler').value, api = $('api').value, began = Date.now();
    let current = '';
    const timer = setInterval(() => $('stage').textContent = `${current} (${Math.round((Date.now() - began) / 1000)} s)`, 1000);
    const step = (n, t) => { current = t; stage(n, t); };
    track('conversion_started', { compiler: sources ? 'smali' : key });
    try {
      step(1, 'Starting the Java runtime');
      if (typeof cheerpjInit !== 'function') throw new Error('CheerpJ did not load. Check your connection or ad blocker, then reload.');
      booted = booted || cheerpjInit({ version: 17 });
      await booted;
      cheerpjAddStringFile('/str/input.jar', jar);
      const outputs = sources ? await assemble(api, step) : await compile(key, api, step);
      step(3, 'Verifying the DEX output');
      if (!outputs.length) throw new Error('No DEX file was produced.');
      $('result').textContent = '';
      for (const e of outputs) {
        const dex = e.dex;
        const version = checkDex(dex);
        const p = document.createElement('p'), a = document.createElement('a');
        const dexBlob = new Blob([dex], { type: 'application/vnd.android.dex' });
        a.href = URL.createObjectURL(dexBlob); urls.push(a.href);
        a.download = e.name.toLowerCase().endsWith('.dex') ? e.name : `${e.name}.dex`;
        a.className = 'btn'; a.textContent = 'Download DEX';
        p.append(`${e.name}: ${(dex.length / 1024).toFixed(1)} KB, DEX ${version}, checksum OK `, a);
        $('result').append(p);
      }
      $('result').hidden = false;
      track('conversion_success', { compiler: sources ? 'smali' : key, files: outputs.length });
      clearInterval(timer); stage(4, 'Done');
    } catch (e) {
      console.error(e);
      track('conversion_failed', { compiler: sources ? 'smali' : key });
      clearInterval(timer); $('progress').hidden = true;
      fail(e.message || String(e));
    }
    busy = false; refresh();
  }

  $('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; select(f); };
  $('compiler').onchange = refresh;
  $('convert').onclick = convert;
  for (const type of ['dragover', 'dragleave', 'drop']) {
    $('drop').addEventListener(type, e => {
      e.preventDefault();
      $('drop').classList.toggle('over', type === 'dragover');
      if (type === 'drop') select(e.dataTransfer.files[0]);
    });
  }
  detect();
} else {
  module.exports = { listZip, extract, checkDex };
}
