/* NONAME — Lua obfuscation engine (client-side, no network) */
(function (root) {
  'use strict';

  var KEYWORDS = {};
  ['and', 'break', 'do', 'else', 'elseif', 'end', 'false', 'for', 'function', 'goto', 'if', 'in', 'local', 'nil', 'not', 'or', 'repeat', 'return', 'then', 'true', 'until', 'while', 'continue'].forEach(function (k) { KEYWORDS[k] = 1; });
  var NEVER = { self: 1, _ENV: 1, _: 1 };
  var EXPR_PREV = { '=': 1, '(': 1, '[': 1, '{': 1, ',': 1, 'return': 1, 'and': 1, 'or': 1, 'not': 1, '+': 1, '-': 1, '*': 1, '/': 1, '//': 1, '%': 1, '^': 1, '..': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '==': 1, '~=': 1, '~': 1, '|': 1, '&': 1, '<<': 1, '>>': 1, 'elseif': 1, 'while': 1, 'until': 1 };
  var EXPR_END = { 'true': 1, 'false': 1, 'nil': 1, 'end': 1, ')': 1, ']': 1, '}': 1, '...': 1 };
  var STMT_KW = { local: 1, if: 1, for: 1, while: 1, repeat: 1, return: 1, function: 1, do: 1, break: 1, goto: 1, end: 1, else: 1, elseif: 1, until: 1, continue: 1 };
  var STMT_START = { local: 1, if: 1, for: 1, while: 1, repeat: 1, return: 1, function: 1, do: 1, break: 1, goto: 1, continue: 1 };

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.prototype.slice.call(new TextEncoder().encode(str));
    }
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c >= 0xD800 && c <= 0xDBFF && i + 1 < str.length) {
        var c2 = str.charCodeAt(i + 1);
        c = 0x10000 + ((c - 0xD800) << 10) + (c2 - 0xDC00);
        i++;
      }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xC0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xF0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }

  function longBracket(src, i) {
    if (src[i] !== '[') return null;
    var j = i + 1, eq = 0;
    while (src[j] === '=') { eq++; j++; }
    if (src[j] !== '[') return null;
    var close = ']' + new Array(eq + 1).join('=') + ']';
    var start = j + 1;
    var end = src.indexOf(close, start);
    if (end === -1) end = src.length;
    return { contentStart: start, contentEnd: end, closeEnd: Math.min(src.length, end + close.length) };
  }

  function tokenize(src) {
    var toks = [];
    var i = 0, n = src.length, line = 1;
    while (i < n) {
      var c = src[i];
      if (c === ' ' || c === '\t' || c === '\r' || c === '\n') {
        var j = i;
        while (j < n && (src[j] === ' ' || src[j] === '\t' || src[j] === '\r' || src[j] === '\n')) {
          if (src[j] === '\n') line++;
          j++;
        }
        toks.push({ t: 'ws', v: src.slice(i, j), line: line });
        i = j; continue;
      }
      if (c === '-' && src[i + 1] === '-') {
        var lb = longBracket(src, i + 2);
        if (lb) {
          var j2 = lb.closeEnd;
          for (var k = i; k < j2; k++) if (src[k] === '\n') line++;
          toks.push({ t: 'comment', v: src.slice(i, j2), line: line });
          i = j2; continue;
        }
        var j3 = i;
        while (j3 < n && src[j3] !== '\n') j3++;
        toks.push({ t: 'comment', v: src.slice(i, j3), line: line });
        i = j3; continue;
      }
      if (c === '[') {
        var lb2 = longBracket(src, i);
        if (lb2) {
          var raw2 = src.slice(i, lb2.closeEnd);
          for (var k2 = i; k2 < lb2.closeEnd; k2++) if (src[k2] === '\n') line++;
          toks.push({ t: 'string', v: raw2, line: line });
          i = lb2.closeEnd; continue;
        }
        toks.push({ t: 'op', v: '[', line: line });
        i++; continue;
      }
      if (c === '`') {
        var jb = i + 1;
        while (jb < n) {
          if (src[jb] === '\\') { jb += 2; continue; }
          if (src[jb] === '`') { jb++; break; }
          jb++;
        }
        toks.push({ t: 'rawstr', v: src.slice(i, jb), line: line });
        i = jb; continue;
      }
      if (c === '"' || c === "'") {
        var j4 = i + 1;
        while (j4 < n) {
          var d = src[j4];
          if (d === '\\') { j4 += 2; continue; }
          if (d === c) { j4++; break; }
          j4++;
        }
        var raw3 = src.slice(i, j4);
        for (var k3 = i; k3 < j4; k3++) if (src[k3] === '\n') line++;
        toks.push({ t: 'string', v: raw3, line: line });
        i = j4; continue;
      }
      if ((c >= '0' && c <= '9') || (c === '.' && src[i + 1] >= '0' && src[i + 1] <= '9')) {
        var j5 = i;
        if (c === '0' && (src[i + 1] === 'x' || src[i + 1] === 'X')) {
          j5 = i + 2;
          while (j5 < n && /[0-9a-fA-F.]/.test(src[j5])) j5++;
          if (src[j5] === 'p' || src[j5] === 'P') {
            j5++;
            if (src[j5] === '+' || src[j5] === '-') j5++;
            while (j5 < n && src[j5] >= '0' && src[j5] <= '9') j5++;
          }
        } else {
          while (j5 < n && src[j5] >= '0' && src[j5] <= '9') j5++;
          if (src[j5] === '.') { j5++; while (j5 < n && src[j5] >= '0' && src[j5] <= '9') j5++; }
          if (src[j5] === 'e' || src[j5] === 'E') {
            j5++;
            if (src[j5] === '+' || src[j5] === '-') j5++;
            while (j5 < n && src[j5] >= '0' && src[j5] <= '9') j5++;
          }
        }
        toks.push({ t: 'number', v: src.slice(i, j5), line: line });
        i = j5; continue;
      }
      if ((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || c === '_') {
        var j6 = i + 1;
        while (j6 < n && /[A-Za-z0-9_]/.test(src[j6])) j6++;
        toks.push({ t: 'name', v: src.slice(i, j6), line: line });
        i = j6; continue;
      }
      var ops = ['...', '..', '==', '~=', '<=', '>=', '//', '::', '<<', '>>'];
      var matched = false;
      for (var oi = 0; oi < ops.length; oi++) {
        if (src.substr(i, ops[oi].length) === ops[oi]) {
          toks.push({ t: 'op', v: ops[oi], line: line });
          i += ops[oi].length; matched = true; break;
        }
      }
      if (matched) continue;
      toks.push({ t: 'op', v: c, line: line });
      i++;
    }
    return toks;
  }

  function luaStringToBytes(raw) {
    if (raw[0] === '[') {
      var lb = longBracket(raw, 0);
      var content = raw.slice(lb.contentStart, lb.contentEnd);
      if (content[0] === '\n') content = content.slice(1);
      else if (content[0] === '\r' && content[1] === '\n') content = content.slice(2);
      return utf8Bytes(content);
    }
    var body = raw.slice(1, raw.length - 1);
    var bytes = [];
    for (var i = 0; i < body.length; i++) {
      var ch = body[i];
      if (ch !== '\\') {
        var cp = body.codePointAt(i);
        if (cp > 0xFFFF) { bytes = bytes.concat(utf8Bytes(body.slice(i, i + 2))); i++; }
        else bytes = bytes.concat(utf8Bytes(ch));
        continue;
      }
      i++;
      var e = body[i];
      if (e === 'n') bytes.push(10);
      else if (e === 't') bytes.push(9);
      else if (e === 'r') bytes.push(13);
      else if (e === 'a') bytes.push(7);
      else if (e === 'b') bytes.push(8);
      else if (e === 'f') bytes.push(12);
      else if (e === 'v') bytes.push(11);
      else if (e === '\\') bytes.push(92);
      else if (e === '"') bytes.push(34);
      else if (e === "'") bytes.push(39);
      else if (e === '\n') bytes.push(10);
      else if (e === 'x') {
        var hex = body.substr(i + 1, 2);
        var hv = parseInt(hex, 16);
        if (!isNaN(hv)) { bytes.push(hv & 255); i += 2; }
      } else if (e === 'z') {
        while (i + 1 < body.length && /\s/.test(body[i + 1])) i++;
      } else if (e === 'u') {
        if (body[i + 1] === '{') {
          var j = i + 2, hexs = '';
          while (j < body.length && body[j] !== '}') { hexs += body[j]; j++; }
          var cpx = parseInt(hexs, 16);
          if (!isNaN(cpx)) bytes = bytes.concat(utf8Bytes(String.fromCodePoint(cpx)));
          i = j;
        }
      } else if (e >= '0' && e <= '9') {
        var num = e, k = i + 1;
        while (k < body.length && num.length < 3 && body[k] >= '0' && body[k] <= '9') { num += body[k]; k++; }
        bytes.push(parseInt(num, 10) & 255);
        i = k - 1;
      } else if (e) {
        bytes = bytes.concat(utf8Bytes(e));
      }
    }
    return bytes;
  }

  /* Luau `if ... then ... else ...` expressions have no `end`, which makes
     token-level scoping ambiguous. Detect them and leave names alone. */
  function hasIfExpression(toks) {
    for (var i = 0; i < toks.length; i++) {
      if (toks[i].t !== 'name' || toks[i].v !== 'if') continue;
      for (var k = i - 1; k >= 0; k--) {
        if (toks[k].t === 'ws' || toks[k].t === 'comment') continue;
        if (EXPR_PREV[toks[k].v]) return true;
        break;
      }
    }
    return false;
  }

  function hasInterpString(toks) {
    for (var i = 0; i < toks.length; i++) {
      if (toks[i].t === 'rawstr') return true;
    }
    return false;
  }

  function renamePass(toks) {
    if (hasIfExpression(toks) || hasInterpString(toks)) return false;

    var scopes = [Object.create(null)];
    var blocks = [];
    var braces = [];
    var fnDepth = 0;
    var uid = 0;
    var tag = Math.random().toString(36).slice(2, 6);
    var n = toks.length;
    var pendingFor = null;
    var guard = null;
    var untilGuard = false;
    var declPrev = null;
    var used = Object.create(null);
    for (var ui = 0; ui < n; ui++) {
      if (toks[ui].t === 'name') used[toks[ui].v] = 1;
    }

    function top() { return scopes[scopes.length - 1]; }
    function newName() {
      var nn;
      do {
        uid++;
        nn = '_' + tag + uid.toString(36);
      } while (used[nn]);
      used[nn] = 1;
      return nn;
    }
    function rawLookup(name) {
      if (NEVER[name]) return null;
      for (var s = scopes.length - 1; s >= 0; s--) {
        if (name in scopes[s]) return scopes[s][name];
      }
      return null;
    }
    function declare(name) {
      if (NEVER[name]) return name;
      var nn = newName();
      if (declPrev) declPrev[name] = rawLookup(name);
      top()[name] = nn;
      return nn;
    }
    function lookup(name) {
      if (NEVER[name]) return null;
      if (guard && guard.names[name]) return guard.prev[name] || null;
      for (var s = scopes.length - 1; s >= 0; s--) {
        if (name in scopes[s]) return scopes[s][name];
      }
      return null;
    }
    function prevSig(idx) {
      for (var k = idx - 1; k >= 0; k--) {
        if (toks[k].t === 'ws' || toks[k].t === 'comment') continue;
        return k;
      }
      return -1;
    }
    function nextSig(idx) {
      for (var k = idx + 1; k < n; k++) {
        if (toks[k].t === 'ws' || toks[k].t === 'comment') continue;
        return k;
      }
      return -1;
    }
    function skipWs(j) {
      while (j < n && (toks[j].t === 'ws' || toks[j].t === 'comment')) j++;
      return j;
    }
    function skipType(j) {
      var depth = 0;
      while (j < n) {
        var t = toks[j];
        if (t.t === 'ws') {
          if (depth === 0 && t.v.indexOf('\n') !== -1) return j;
          j++; continue;
        }
        if (t.t === 'comment') { j++; continue; }
        var v = t.v;
        if (v === '(' || v === '[' || v === '{' || v === '<') { depth++; j++; continue; }
        if (v === ')' || v === ']' || v === '}' || v === '>') {
          if (depth === 0) return j;
          depth--; j++; continue;
        }
        if (depth === 0 && (v === ',' || v === '=')) return j;
        j++;
      }
      return j;
    }
    function newlineBefore(idx) {
      for (var k = idx - 1; k >= 0; k--) {
        if (toks[k].t === 'comment') continue;
        if (toks[k].t === 'ws') return toks[k].v.indexOf('\n') !== -1;
        return false;
      }
      return false;
    }
    function atStatementStart(idx, tok) {
      if (tok.t === 'op' && tok.v === ';') return true;
      if (tok.t === 'name' && STMT_START[tok.v]) return true;
      if (newlineBefore(idx)) {
        var ps = prevSig(idx);
        if (ps >= 0) {
          var p = toks[ps];
          if (p.t === 'name' && (EXPR_END[p.v] || !KEYWORDS[p.v])) return true;
          if (p.t === 'number' || p.t === 'string' || p.t === 'raw' || p.t === 'rawstr') return true;
          if (p.t === 'op' && EXPR_END[p.v]) return true;
        }
      }
      if (tok.t === 'name') {
        var ns = nextSig(idx);
        if (ns >= 0 && toks[ns].v === '=') return true;
      }
      return false;
    }
    function clearGuardMaybe(idx, tok) {
      if (!guard) return;
      if (tok.t === 'op' && tok.v === ';') { guard = null; return; }
      if (tok.t === 'name' && STMT_KW[tok.v]) { guard = null; return; }
      var inTable = braces.length > 0 && braces[braces.length - 1] === fnDepth;
      if (!inTable && tok.t === 'name') {
        var ns = nextSig(idx);
        if (ns >= 0 && toks[ns].v === '=') { guard = null; return; }
      }
      if (newlineBefore(idx)) {
        var ps = prevSig(idx);
        if (ps >= 0) {
          var p = toks[ps];
          var ends = (p.t === 'name' && (EXPR_END[p.v] || !KEYWORDS[p.v])) || p.t === 'number' || p.t === 'string' || p.t === 'raw' || p.t === 'rawstr' || (p.t === 'op' && EXPR_END[p.v]);
          if (ends) guard = null;
        }
      }
    }

    var i = 0;
    while (i < n) {
      var tok = toks[i];
      if (tok.t === 'ws' || tok.t === 'comment') { i++; continue; }

      clearGuardMaybe(i, tok);

      if (untilGuard && atStatementStart(i, tok)) {
        if (scopes.length > 1) scopes.pop();
        blocks.pop();
        untilGuard = false;
      }

      if (tok.t === 'name' && KEYWORDS[tok.v]) {
        var kw = tok.v;

        if (kw === 'function') {
          var j = skipWs(i + 1);
          if (j < n && toks[j].t === 'name' && !KEYWORDS[toks[j].v]) {
            var base = lookup(toks[j].v);
            if (base) toks[j].v = base;
            while (j < n && toks[j].v !== '(') j++;
          }
          scopes.push(Object.create(null));
          blocks.push({ type: 'function' });
          fnDepth++;
          if (j < n) {
            j++;
            while (j < n) {
              j = skipWs(j);
              if (j >= n) break;
              if (toks[j].v === ')') { j++; break; }
              if (toks[j].v === ',') { j++; continue; }
              if (toks[j].v === '...') {
                j = skipWs(j + 1);
                if (j < n && toks[j].v === ':') j = skipType(j + 1);
                continue;
              }
              if (toks[j].t === 'name' && !KEYWORDS[toks[j].v]) {
                var po = toks[j].v;
                var pn = declare(po);
                toks[j].v = pn;
                j = skipWs(j + 1);
                if (j < n && toks[j].v === ':') j = skipType(j + 1);
                continue;
              }
              j++;
            }
            j = skipWs(j);
            if (j < n && toks[j].v === ':') j = skipType(j + 1);
          }
          i = j;
          continue;
        }

        if (kw === 'if') { blocks.push({ type: 'if' }); i++; continue; }
        if (kw === 'then') { scopes.push(Object.create(null)); i++; continue; }
        if (kw === 'elseif') { if (scopes.length > 1) scopes.pop(); i++; continue; }
        if (kw === 'else') { if (scopes.length > 1) scopes.pop(); scopes.push(Object.create(null)); i++; continue; }
        if (kw === 'end') {
          var b = blocks.pop();
          if (b && b.type === 'function') fnDepth = Math.max(0, fnDepth - 1);
          if (b && (b.type === 'function' || b.type === 'if' || b.type === 'do')) {
            if (scopes.length > 1) scopes.pop();
          }
          i++; continue;
        }
        if (kw === 'do') {
          scopes.push(Object.create(null));
          blocks.push({ type: 'do' });
          if (pendingFor) {
            for (var q = 0; q < pendingFor.length; q++) top()[pendingFor[q][0]] = pendingFor[q][1];
            pendingFor = null;
          }
          i++; continue;
        }
        if (kw === 'for') {
          var k = i + 1;
          var vars = [];
          while (k < n) {
            k = skipWs(k);
            if (k >= n) break;
            if (toks[k].v === '=' || toks[k].v === 'in') break;
            if (toks[k].v === ',') { k++; continue; }
            if (toks[k].t === 'name' && !KEYWORDS[toks[k].v]) {
              var o = toks[k].v;
              var vn = newName();
              toks[k].v = vn;
              if (!NEVER[o]) vars.push([o, vn]);
              k = skipWs(k + 1);
              if (k < n && toks[k].v === ':') k = skipType(k + 1);
              continue;
            }
            k++;
          }
          pendingFor = vars;
          i = k;
          continue;
        }
        if (kw === 'repeat') {
          scopes.push(Object.create(null));
          blocks.push({ type: 'repeat' });
          i++; continue;
        }
        if (kw === 'until') { untilGuard = true; i++; continue; }

        if (kw === 'local') {
          var m = i + 1;
          var mm = skipWs(m);
          if (mm < n && toks[mm].v === 'function') {
            var nmIdx = nextSig(mm);
            if (nmIdx !== -1 && toks[nmIdx].t === 'name' && !KEYWORDS[toks[nmIdx].v]) {
              var o2 = toks[nmIdx].v;
              var n2 = declare(o2);
              toks[nmIdx].v = n2;
            }
            i = mm;
            continue;
          }
          var decls = [];
          var expectName = true;
          declPrev = Object.create(null);
          while (m < n) {
            m = skipWs(m);
            if (m >= n) break;
            var dt = toks[m];
            if (expectName) {
              if (dt.t === 'name' && !KEYWORDS[dt.v]) {
                var o3 = dt.v;
                var n3 = declare(o3);
                dt.v = n3;
                decls.push([o3, n3]);
                m = skipWs(m + 1);
                if (m < n && toks[m].v === '<') {
                  while (m < n && toks[m].v !== '>') m++;
                  if (m < n) m++;
                  m = skipWs(m);
                }
                if (m < n && toks[m].v === ':') m = skipType(m + 1);
                expectName = false;
              } else break;
            } else {
              if (dt.v === ',') { m++; expectName = true; continue; }
              break;
            }
          }
          if (decls.length) {
            var gnames = Object.create(null);
            for (var d = 0; d < decls.length; d++) gnames[decls[d][0]] = 1;
            guard = { names: gnames, prev: declPrev };
          }
          declPrev = null;
          i = m;
          continue;
        }

        i++; continue;
      }

      if (tok.t === 'name') {
        var ps = prevSig(i);
        var ns = nextSig(i);
        var isLabel = (ps >= 0 && (toks[ps].v === 'goto' || toks[ps].v === '::'));
        if (!isLabel && ps >= 0 && !(toks[ps].v === '.' || toks[ps].v === ':')) {
          var inTable = braces.length > 0 && braces[braces.length - 1] === fnDepth;
          var keySkip = inTable && ns >= 0 && toks[ns].v === '=' && !(ps >= 0 && toks[ps].v === '[');
          if (!keySkip) {
            var ln = lookup(tok.v);
            if (ln) tok.v = ln;
          }
        }
        i++; continue;
      }

      if (tok.t === 'op') {
        if (tok.v === '{') braces.push(fnDepth);
        else if (tok.v === '}') braces.pop();
      }
      i++;
    }
    return true;
  }

  function needsSpace(a, b) {
    var av = a.v, bv = b.v;
    var last = av[av.length - 1], first = bv[0];
    if (/[A-Za-z0-9_]/.test(last) && /[A-Za-z0-9_]/.test(first)) return true;
    if (last === '-' && first === '-') return true;
    if (a.t === 'number' && first === '.') return true;
    if (last === '.' && (first === '.' || b.t === 'number')) return true;
    if (last === '[' && (first === '[' || first === '=')) return true;
    if (/[<>=~\/:]/.test(last) && /[<>=~\/:]/.test(first)) return true;
    return false;
  }

  function render(toks) {
    var out = [];
    for (var i = 0; i < toks.length; i++) out.push(toks[i].v);
    return out.join('');
  }

  function minify(toks) {
    var out = [];
    var prev = null;
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i];
      if (t.t === 'ws' || t.t === 'comment') continue;
      if (prev && needsSpace(prev, t)) out.push(' ');
      out.push(t.v);
      prev = t;
    }
    return out.join('');
  }

  function obfuscate(src, opts) {
    opts = opts || {};
    var toks = tokenize(src);
    var usedNames = Object.create(null);
    for (var ti = 0; ti < toks.length; ti++) {
      if (toks[ti].t === 'name') usedNames[toks[ti].v] = 1;
    }
    function prefixFree(prefix) {
      for (var key in usedNames) {
        if (key.indexOf(prefix) === 0) return false;
      }
      return true;
    }
    var rand;
    do {
      rand = Math.random().toString(36).slice(2, 8);
    } while (!prefixFree('_N' + rand));
    var key = 1 + Math.floor(Math.random() * 254);
    var dname = '_N' + rand + 'd';
    var sname = '_N' + rand + 's';
    var kname = '_N' + rand + 'k';
    var cname = '_N' + rand + 'c';
    var tname = '_N' + rand + 't';
    var pool = [];

    if (opts.strings !== false) {
      for (var i = 0; i < toks.length; i++) {
        if (toks[i].t === 'string') {
          var bytes = luaStringToBytes(toks[i].v);
          var enc = bytes.map(function (b) { return (b + key) % 256; });
          pool.push(enc);
          toks[i].t = 'raw';
          toks[i].v = dname + '(' + pool.length + ')';
        }
      }
    }

    if (opts.rename !== false) renamePass(toks);

    var body = opts.minify === false ? render(toks) : minify(toks);
    var pre = '';
    if (pool.length) {
      var arrs = pool.map(function (a) { return '{' + a.join(',') + '}'; });
      pre += 'local ' + kname + '=' + key + '\n';
      pre += 'local ' + sname + '={' + arrs.join(',') + '}\n';
      pre += 'local ' + cname + '=string.char\n';
      pre += 'local ' + tname + '=table.concat\n';
      pre += 'local function ' + dname + '(i)local t=' + sname + '[i]local o={}for j=1,#t do o[j]=' + cname + '((t[j]-' + kname + ')%256)end return ' + tname + '(o)end\n';
    }
    if (opts.junk !== false) {
      var jn = '_N' + rand + 'j';
      var in_ = '_N' + rand + 'i';
      pre += 'local ' + jn + '={}\n';
      pre += 'for ' + in_ + '=1,0 do ' + jn + '[#' + jn + '+1]=' + in_ + ' end\n';
    }
    return pre + body;
  }

  var api = { obfuscate: obfuscate, tokenize: tokenize, hasIfExpression: hasIfExpression, hasInterpString: hasInterpString, keywords: KEYWORDS, _luaStringToBytes: luaStringToBytes };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.NonameObf = api;
})(typeof window !== 'undefined' ? window : globalThis);
