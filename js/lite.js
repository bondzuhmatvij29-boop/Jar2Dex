// Jar2Dex Lite: checks a JAR/ZIP archive. ES5 only, for older browsers.
(function () {
  'use strict';

  var form = document.getElementById('liteForm');
  var input = document.getElementById('liteFile');
  var button = document.getElementById('liteConvert');
  var statusBox = document.getElementById('liteStatus');
  var result = document.getElementById('liteResult');

  function setStatus(text) {
    statusBox.innerHTML = '';
    statusBox.appendChild(document.createTextNode(text));
  }

  function addLine(text) {
    var p = document.createElement('p');
    p.appendChild(document.createTextNode(text));
    result.appendChild(p);
  }

  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return (u16(b, o) + u16(b, o + 2) * 65536); }

  function inspect(b) {
    var end = b.length - 22;
    while (end >= 0 && u32(b, end) !== 0x06054b50) end--;
    if (end < 0) throw new Error('This is not a valid JAR/ZIP archive.');

    var count = u16(b, end + 10);
    var p = u32(b, end + 16);
    var info = { total: 0, classes: 0, smali: 0, dex: 0 };

    for (var i = 0; i < count; i++) {
      if (p + 46 > b.length || u32(b, p) !== 0x02014b50) {
        throw new Error('The archive directory is damaged.');
      }
      var length = u16(b, p + 28);
      var name = '';
      for (var j = 0; j < length; j++) name += String.fromCharCode(b[p + 46 + j]);

      if (name.charAt(name.length - 1) !== '/') info.total++;
      if (/\.class$/.test(name)) info.classes++;
      if (/\.smali$/.test(name)) info.smali++;
      if (/\.dex$/.test(name)) info.dex++;

      p += 46 + length + u16(b, p + 30) + u16(b, p + 32);
    }
    return info;
  }

  form.onsubmit = function (event) {
    if (event && event.preventDefault) event.preventDefault();
    result.innerHTML = '';

    if (!window.FileReader || !window.Uint8Array || !input.files) {
      setStatus('This browser cannot read local files.');
      return false;
    }

    var file = input.files[0];
    if (!file) { setStatus('Select a file first.'); return false; }
    if (!/\.(jar|zip)$/i.test(file.name)) { setStatus('Choose a .jar or .zip file.'); return false; }
    if (file.size > 100 * 1048576) { setStatus('The limit is 100 MB.'); return false; }

    button.disabled = true;
    setStatus('Reading...');

    var reader = new FileReader();
    reader.onload = function () {
      try {
        var info = inspect(new Uint8Array(reader.result));
        addLine('File: ' + file.name + ' (' + (file.size / 1024).toFixed(1) + ' KB)');
        addLine('Files in archive: ' + info.total);
        addLine('.class: ' + info.classes + ', .smali: ' + info.smali + ', .dex: ' + info.dex);
        if (info.classes || info.smali) {
          addLine('The archive can be converted. Use the Full Converter to get the DEX.');
        } else {
          addLine('Nothing to convert: no .class or .smali files.');
        }
        setStatus('Done.');
      } catch (e) {
        setStatus(e.message);
      }
      button.disabled = false;
    };
    reader.onerror = function () {
      setStatus('Could not read the file.');
      button.disabled = false;
    };
    reader.readAsArrayBuffer(file);
    return false;
  };
}());
