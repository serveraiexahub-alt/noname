/* NONAME — interface logic */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  var inCode = $('inCode');
  var outCode = $('outCode');
  var inHl = $('inHl');
  var outHl = $('outHl');
  var inGutter = $('inGutter');
  var outGutter = $('outGutter');
  var inWrap = inCode.parentNode;
  var outWrap = outCode.parentNode;
  var inMeta = $('inMeta');
  var outMeta = $('outMeta');
  var runBtn = $('runBtn');
  var statusText = $('statusText');
  var statusDot = $('statusDot');
  var statIn = $('statIn');
  var statOut = $('statOut');
  var statTime = $('statTime');
  var toast = $('toast');
  var toastText = $('toastText');
  var toastIcon = $('toastIcon');
  var optNote = $('optNote');

  var KEYWORDS = (window.NonameObf && window.NonameObf.keywords) || {};
  var BUILTINS = {};
  ('print pairs ipairs next select type typeof tostring tonumber rawget rawset rawequal setmetatable ' +
    'getmetatable unpack pcall xpcall error assert require load loadstring collectgarbage warn wait spawn ' +
    'delay tick time task string table math os io coroutine utf8 bit32 debug game workspace script shared ' +
    'Instance Vector2 Vector3 CFrame Color3 BrickColor UDim UDim2 Enum Ray Region3 Rect TweenInfo ' +
    'NumberRange NumberSequence ColorSequence Random DateTime Font OverlapParams RaycastParams ' +
    'TweenService RunService Players ReplicatedStorage ServerStorage ServerScriptService StarterGui ' +
    'Lighting UserInputService ContextActionService HttpService MarketplaceService DataStoreService ' +
    'TextService GuiService SoundService Debris CollectionService PhysicsService TeleportService ' +
    'PathfindingService Chat LocalizationService ContentProvider PolicyService AssetService ' +
    'InsertService BadgeService MessagingService SocialService Teams TextChatService VRService ' +
    'HapticService UserGameSettings StudioService LogService Selection CommandBar CoreGui ' +
    'ScriptContext SecurityCapabilities EditableImage EditableMesh').split(/\s+/).forEach(function (b) {
    if (b) BUILTINS[b] = 1;
  });

  var SAMPLE = [
    '-- NONAME / Lua obfuscator',
    'local function fib(n)',
    '  if n < 2 then return n end',
    '  return fib(n - 1) + fib(n - 2)',
    'end',
    '',
    'for i = 1, 10 do',
    '  print(i, fib(i))',
    'end',
    ''
  ].join('\n');

  var opts = { strings: true, rename: true, junk: true, minify: true };
  var toastTimer = 0;
  var hlTimer = 0;
  var busy = false;
  var sourceName = 'script';

  /* ---------- helpers ---------- */
  function byteLength(str) {
    if (!str) return 0;
    try { return new TextEncoder().encode(str).length; } catch (e) { return str.length; }
  }

  function formatBytes(n) {
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
    return (n / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function lineCount(str) {
    if (!str) return 1;
    var n = 1;
    for (var i = 0; i < str.length; i++) if (str.charCodeAt(i) === 10) n++;
    return n;
  }

  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function store(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* private mode */ }
  }
  function read(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }

  function setStatus(text, state) {
    statusText.textContent = text;
    statusDot.classList.toggle('is-busy', state === 'busy');
    statusDot.classList.toggle('is-error', state === 'error');
  }

  function showToast(text, kind) {
    toastText.textContent = text;
    var isError = kind === 'error';
    toast.classList.toggle('is-error', isError);
    toastIcon.querySelector('use').setAttribute('href', isError ? '#i-alert' : '#i-check');
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.classList.remove('is-visible');
    }, isError ? 3400 : 2200);
  }

  /* ---------- syntax highlight ---------- */
  function paint(pre, wrap, source) {
    if (!source) {
      pre.textContent = '';
      wrap.classList.add('hl-on');
      return;
    }
    if (source.length > 260000) {
      wrap.classList.remove('hl-on');
      pre.textContent = '';
      return;
    }
    var toks;
    try {
      toks = window.NonameObf.tokenize(source);
    } catch (e) {
      wrap.classList.remove('hl-on');
      pre.textContent = '';
      return;
    }
    var out = [];
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i];
      var v = escapeHtml(t.v);
      var cls = '';
      if (t.t === 'comment') cls = 'tok-c';
      else if (t.t === 'string' || t.t === 'rawstr') cls = 'tok-s';
      else if (t.t === 'number') cls = 'tok-n';
      else if (t.t === 'name') {
        if (KEYWORDS[t.v]) cls = 'tok-k';
        else if (BUILTINS[t.v]) cls = 'tok-b';
      } else if (t.t === 'op') cls = 'tok-o';
      out.push(cls ? '<span class="' + cls + '">' + v + '</span>' : v);
    }
    pre.innerHTML = out.join('');
    wrap.classList.add('hl-on');
  }

  function schedulePaint() {
    window.clearTimeout(hlTimer);
    hlTimer = window.setTimeout(function () {
      paint(inHl, inWrap, inCode.value);
      syncScroll();
    }, 80);
  }

  function paintOutput() {
    paint(outHl, outWrap, outCode.value);
    syncScroll();
  }

  /* ---------- gutter & scroll ---------- */
  function updateGutter(gutter, ta) {
    var n = lineCount(ta.value);
    var parts = new Array(n);
    for (var i = 0; i < n; i++) parts[i] = i + 1;
    var text = parts.join('\n');
    if (gutter.textContent !== text) gutter.textContent = text;
    gutter.scrollTop = ta.scrollTop;
  }

  function syncScroll() {
    inHl.scrollTop = inCode.scrollTop;
    inHl.scrollLeft = inCode.scrollLeft;
    outHl.scrollTop = outCode.scrollTop;
    outHl.scrollLeft = outCode.scrollLeft;
    inGutter.scrollTop = inCode.scrollTop;
    outGutter.scrollTop = outCode.scrollTop;
  }

  /* ---------- stats ---------- */
  function updateMeta(ta, meta) {
    var v = ta.value;
    meta.textContent = formatBytes(byteLength(v)) + ' \u00b7 ' + lineCount(v) + 'L';
  }

  function updateStats() {
    var inB = byteLength(inCode.value);
    var outB = byteLength(outCode.value);
    statIn.textContent = 'IN ' + formatBytes(inB);
    statOut.textContent = 'OUT ' + formatBytes(outB);
  }

  /* ---------- options ---------- */
  function optLabel() {
    var on = [];
    if (opts.strings) on.push('STR');
    if (opts.rename) on.push('REN');
    if (opts.junk) on.push('JNK');
    if (opts.minify) on.push('MIN');
    return on.length ? on.join(' \u00b7 ') : 'OFF';
  }

  function saveOpts() {
    store('noname.opts', JSON.stringify(opts));
  }

  function syncOptButtons() {
    [['optStrings', 'strings'], ['optRename', 'rename'], ['optJunk', 'junk'], ['optMinify', 'minify']].forEach(function (pair) {
      var el = $(pair[0]);
      var on = !!opts[pair[1]];
      el.classList.toggle('is-on', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    optNote.textContent = optLabel();
  }

  function bindOpt(id, key) {
    $(id).addEventListener('click', function () {
      opts[key] = !opts[key];
      syncOptButtons();
      saveOpts();
    });
  }
  bindOpt('optStrings', 'strings');
  bindOpt('optRename', 'rename');
  bindOpt('optJunk', 'junk');
  bindOpt('optMinify', 'minify');

  $('resetBtn').addEventListener('click', function () {
    opts = { strings: true, rename: true, junk: true, minify: true };
    syncOptButtons();
    saveOpts();
    showToast('รีเซ็ตตัวเลือกแล้ว');
  });

  /* ---------- editor events ---------- */
  function onInput() {
    updateGutter(inGutter, inCode);
    updateMeta(inCode, inMeta);
    updateStats();
    if (!busy) setStatus('READY');
    schedulePaint();
  }

  inCode.addEventListener('input', onInput);
  inCode.addEventListener('scroll', syncScroll, { passive: true });
  outCode.addEventListener('scroll', syncScroll, { passive: true });

  inCode.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      run();
      return;
    }
    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      var ok = false;
      try { ok = document.execCommand('insertText', false, '  '); } catch (err) { ok = false; }
      if (!ok) {
        var start = inCode.selectionStart;
        var end = inCode.selectionEnd;
        inCode.value = inCode.value.slice(0, start) + '  ' + inCode.value.slice(end);
        inCode.selectionStart = inCode.selectionEnd = start + 2;
        onInput();
      }
    }
  });

  var composing = false;
  inCode.addEventListener('compositionstart', function () { composing = true; });
  inCode.addEventListener('compositionend', function () { composing = false; schedulePaint(); });
  var origSchedule = schedulePaint;
  schedulePaint = function () {
    if (composing) return;
    origSchedule();
  };

  /* ---------- run ---------- */
  function setBusy(on) {
    busy = on;
    runBtn.disabled = on;
    runBtn.classList.toggle('is-busy', on);
    if (on) setStatus('WORKING', 'busy');
  }

  function run() {
    if (busy) return;
    var src = inCode.value;
    if (!src.trim()) {
      showToast('ยังไม่มีโค้ด Lua', 'error');
      setStatus('READY');
      inCode.focus();
      return;
    }
    setBusy(true);
    window.requestAnimationFrame(function () {
      window.setTimeout(function () {
        var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
        try {
          var out = window.NonameObf.obfuscate(src, opts);
          var t1 = (window.performance && performance.now) ? performance.now() : Date.now();
          outCode.value = out;
          outCode.scrollTop = 0;
          outCode.scrollLeft = 0;
          try { outCode.setSelectionRange(0, 0); } catch (e) { /* readonly */ }
          updateGutter(outGutter, outCode);
          updateMeta(outCode, outMeta);
          updateStats();
          paintOutput();
          statTime.textContent = Math.max(0, Math.round(t1 - t0)) + ' MS';
          setBusy(false);
          setStatus('DONE');
          showToast('Obfuscate สำเร็จ');
        } catch (err) {
          setBusy(false);
          setStatus('ERROR', 'error');
          showToast(err && err.message ? err.message : 'เกิดข้อผิดพลาด', 'error');
        }
      }, 30);
    });
  }

  runBtn.addEventListener('click', run);

  /* ---------- copy / download ---------- */
  function copyOutput() {
    var text = outCode.value;
    if (!text) {
      showToast('ยังไม่มีผลลัพธ์', 'error');
      return;
    }
    function fallback() {
      try {
        outCode.focus();
        outCode.select();
        outCode.setSelectionRange(0, text.length);
        var ok = document.execCommand('copy');
        outCode.setSelectionRange(0, 0);
        outCode.blur();
        showToast(ok ? 'คัดลอกแล้ว' : 'คัดลอกไม่สำเร็จ', ok ? '' : 'error');
      } catch (e) {
        showToast('คัดลอกไม่สำเร็จ', 'error');
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('คัดลอกแล้ว');
      }, fallback);
    } else {
      fallback();
    }
  }

  function stamp() {
    var d = new Date();
    function p(n) { return n < 10 ? '0' + n : '' + n; }
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes());
  }

  function downloadOutput() {
    var text = outCode.value;
    if (!text) {
      showToast('ยังไม่มีผลลัพธ์', 'error');
      return;
    }
    var base = (sourceName || 'script').replace(/\.(lua|luau|txt)$/i, '').replace(/[^\w\-]+/g, '_') || 'script';
    var name = 'noname_' + base + '_' + stamp() + '.lua';
    try {
      var blob = new Blob([text], { type: 'text/x-lua;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      showToast('ดาวน์โหลดแล้ว');
    } catch (e) {
      showToast('ดาวน์โหลดไม่สำเร็จ', 'error');
    }
  }

  $('copyBtn').addEventListener('click', copyOutput);
  $('downloadBtn').addEventListener('click', downloadOutput);

  /* ---------- upload / paste / clear ---------- */
  var fileInput = $('fileInput');
  $('uploadBtn').addEventListener('click', function () { fileInput.click(); });

  function loadFile(file) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      showToast('ไฟล์ใหญ่เกิน 4 MB', 'error');
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      inCode.value = String(reader.result || '');
      sourceName = file.name || 'script';
      onInput();
      updateGutter(inGutter, inCode);
      paint(inHl, inWrap, inCode.value);
      showToast('โหลด ' + (file.name || 'ไฟล์') + ' แล้ว');
      setStatus('READY');
    };
    reader.onerror = function () { showToast('อ่านไฟล์ไม่สำเร็จ', 'error'); };
    reader.readAsText(file);
  }

  fileInput.addEventListener('change', function () {
    if (fileInput.files && fileInput.files[0]) loadFile(fileInput.files[0]);
    fileInput.value = '';
  });

  $('pasteBtn').addEventListener('click', function () {
    if (navigator.clipboard && navigator.clipboard.readText) {
      navigator.clipboard.readText().then(function (text) {
        if (!text) {
          showToast('คลิปบอร์ดว่าง', 'error');
          return;
        }
        inCode.value = text;
        onInput();
        paint(inHl, inWrap, inCode.value);
        showToast('วางโค้ดแล้ว');
      }, function () {
        showToast('อนุญาตคลิปบอร์ดก่อน หรือแตะค้างในช่องเพื่อวาง', 'error');
        inCode.focus();
      });
    } else {
      showToast('แตะค้างในช่องแล้วเลือก Paste', 'error');
      inCode.focus();
    }
  });

  $('clearBtn').addEventListener('click', function () {
    if (!inCode.value && !outCode.value) return;
    inCode.value = '';
    outCode.value = '';
    sourceName = 'script';
    updateGutter(inGutter, inCode);
    updateGutter(outGutter, outCode);
    updateMeta(inCode, inMeta);
    updateMeta(outCode, outMeta);
    updateStats();
    statTime.textContent = '0 MS';
    paint(inHl, inWrap, '');
    paint(outHl, outWrap, '');
    setStatus('READY');
    inCode.focus();
    showToast('ล้างแล้ว');
  });

  /* drag & drop */
  ['inPane', 'outPane'].forEach(function (id) {
    var pane = $(id);
    ['dragenter', 'dragover'].forEach(function (ev) {
      pane.addEventListener(ev, function (e) {
        e.preventDefault();
        e.stopPropagation();
        pane.classList.add('is-drop');
      });
    });
    ['dragleave', 'dragend'].forEach(function (ev) {
      pane.addEventListener(ev, function (e) {
        if (!pane.contains(e.relatedTarget)) pane.classList.remove('is-drop');
      });
    });
    pane.addEventListener('drop', function (e) {
      e.preventDefault();
      e.stopPropagation();
      pane.classList.remove('is-drop');
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) loadFile(f);
    });
  });
  window.addEventListener('dragover', function (e) { e.preventDefault(); });
  window.addEventListener('drop', function (e) { e.preventDefault(); });

  /* ---------- info dialog ---------- */
  var infoDialog = $('infoDialog');
  $('infoBtn').addEventListener('click', function () {
    if (typeof infoDialog.showModal === 'function') infoDialog.showModal();
    else infoDialog.setAttribute('open', '');
  });
  $('closeInfo').addEventListener('click', function () { infoDialog.close(); });
  infoDialog.addEventListener('click', function (e) {
    if (e.target === infoDialog) infoDialog.close();
  });

  /* ---------- install ---------- */
  var installEvent = null;
  var installBtn = $('installBtn');
  var standalone = false;
  try {
    standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  } catch (e) { standalone = false; }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    installEvent = e;
    if (!standalone) installBtn.hidden = false;
  });

  installBtn.addEventListener('click', function () {
    if (!installEvent) return;
    installEvent.prompt();
    installEvent.userChoice.then(function (choice) {
      if (choice && choice.outcome === 'accepted') installBtn.hidden = true;
      installEvent = null;
    }, function () { installEvent = null; });
  });

  window.addEventListener('appinstalled', function () {
    installBtn.hidden = true;
    showToast('ติดตั้ง NONAME แล้ว');
  });

  /* ---------- boot ---------- */
  function boot() {
    var savedOpts = read('noname.opts');
    if (savedOpts) {
      try {
        var parsed = JSON.parse(savedOpts);
        ['strings', 'rename', 'junk', 'minify'].forEach(function (k) {
          if (typeof parsed[k] === 'boolean') opts[k] = parsed[k];
        });
      } catch (e) { /* ignore */ }
    }
    syncOptButtons();

    inCode.value = SAMPLE;
    inCode.scrollTop = 0;
    inCode.scrollLeft = 0;
    try { inCode.setSelectionRange(0, 0); } catch (e) { /* ignore */ }

    updateGutter(inGutter, inCode);
    updateGutter(outGutter, outCode);
    updateMeta(inCode, inMeta);
    updateMeta(outCode, outMeta);
    updateStats();
    paint(inHl, inWrap, inCode.value);
    paint(outHl, outWrap, '');
    syncScroll();
    setStatus('READY');

    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache unavailable */ });
      });
    }
  }

  boot();
})();
