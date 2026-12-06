/* widgets/kit.js: Eingabeformen als Inline-Widgets in Claude. Nur Code, keine Inhalte.
   Einbindung: <div id="kit"></div><script src=".../kit.js"></script><script>Kit.eimer({...})</script>
   Alle Formen: Kit.<form>(daten, rootId?) ; rootId Standard "kit". t = Überschrift, n = Präfix der Rückmeldung.
   stapel    {t,n, o:["rein","raus","unklar"], g:{raus:["Thema","Methode"]}, i:[[id,titel,unterzeile]]}
   streichen {t,n, s:"raus", i:[[id,titel,unterzeile]]}
   eimer     {t,n, b:["Must","Should","Could"], p:"Must", max:3, i:[[id,titel]]}   p/max: zu voller Eimer -> Paarvergleich
   paar      {t,n, i:[[id,titel]]}
   markieren {t,n, m:["unklar","streichen","belegen"], s:["Satz 1","Satz 2"]}
   aenderungen {t,n, c:[[id,vorher,nachher]]}
   punkte    {t,n, z:10, i:[[id,titel]]}
   termine   {t,n, i:[[id,titel,"2027-03-15"]]}   Datumsfeld je Meilenstein, Abstand in Tagen
   luecke    {t,n, x:"Hallo {Name},\nTermin am {Datum:date} in {Ort?|Raum}"}   Platzhalter {key[:type][?][=vorbelegung][|hinweis]}, ? = optional; mit Vorbelegung kommen nur Änderungen zurück
   start     {t, s:"Weiter", q:[{k,l,f:"upload|karten|pills|kacheln|regler|datum|text", v:vorbelegung, m:mehrfach, other:true,
              o:["Text"] | [["Titel","tabler-icon","Unterzeile"]] | [["Titel","doc|slides|table|chart"]], min,max,step,a:["links","rechts"], ph}]}
              Start-Formular in der Elicitation-Hülle der App; verdrahtet sich selbst, falls die App es nicht tut
   Stile nur inline (Klassen aus eingefügten Stylesheets greifen im Widget nicht verlässlich). */
(function () {
  var S = {
    h: "font-size:13px;color:var(--text-secondary);margin:0 0 8px",
    t: "font-size:15px;line-height:1.4;margin:0",
    s: "font-size:13px;color:var(--text-secondary);line-height:1.4;margin:0",
    card: "background:var(--surface-2);border:0.5px solid var(--border);border-radius:12px;padding:1rem 1.1rem",
    row: "display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 4px;border-top:0.5px solid var(--border);cursor:pointer",
    big: "height:auto;min-height:52px;font-size:16px;width:100%",
    send: "width:100%;margin-top:12px",
    back: "margin-top:8px;border:none;color:var(--text-secondary);font-size:13px;height:auto;padding:4px 0",
    chip: "font-size:13px;padding:6px 12px;border-radius:999px;height:auto",
    on: ";background:var(--bg-accent);color:var(--text-accent);border-color:var(--border-accent)",
    tag: "font-size:12px;white-space:nowrap;color:var(--text-danger)",
    err: "font-size:13px;color:var(--text-danger);margin:8px 0 0",
    grid: "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px",
    x: ";text-decoration:line-through;color:var(--text-muted)"
  };

  function el(tag, st, text) {
    var e = document.createElement(tag);
    if (st) e.style.cssText = st;
    if (text != null) e.textContent = text;
    return e;
  }
  function root(id) {
    var r = document.getElementById(id || "kit");
    if (!r) { r = el("div"); r.id = id || "kit"; document.body.appendChild(r); }
    r.innerHTML = "";
    return r;
  }
  function send(m) { if (typeof window.sendPrompt === "function") window.sendPrompt(m); }
  function head(r, d) { if (d.t) r.appendChild(el("p", S.h, d.t)); }
  function btn(r, label, fn, st) { var b = el("button", st || S.send, label); b.onclick = fn; r.appendChild(b); return b; }
  function sendBtn(r, fn) { return btn(r, "Senden ↗", fn); }
  function err(r, msg) {
    var e = r.querySelector("[data-err]");
    if (!e) { e = el("p", S.err); e.setAttribute("data-err", ""); r.appendChild(e); }
    e.textContent = msg;
  }
  function textBlock(e) {
    var d = el("div");
    d.appendChild(el("p", S.t, e[1]));
    if (e[2]) d.appendChild(el("p", S.s, e[2]));
    return d;
  }

  function stapel(d, id) {
    var r = root(id), i = 0, R = [], o = d.o || ["rein", "raus"], g = d.g || {};
    function backBtn(fn) { btn(r, "← Zurück", fn, S.back); }
    function draw() {
      r.innerHTML = ""; head(r, d);
      if (i >= d.i.length) {
        var res = d.i.map(function (e, k) { return e[0] + "=" + R[k]; }).join("; ");
        r.appendChild(el("p", S.t, "Fertig: " + res));
        backBtn(function () { i--; draw(); });
        sendBtn(r, function () { send((d.n || "Stapel") + ": " + res); });
        return;
      }
      var e = d.i[i];
      r.appendChild(el("p", S.s + ";margin-bottom:8px", (i + 1) + " von " + d.i.length));
      var c = el("div", S.card); c.appendChild(textBlock(e)); r.appendChild(c);
      var gr = el("div", S.grid);
      o.forEach(function (v) {
        btn(gr, v, function () { if (g[v]) reason(v); else { R[i] = v; i++; draw(); } }, S.big);
      });
      r.appendChild(gr);
      if (i) backBtn(function () { i--; draw(); });
    }
    function reason(v) {
      r.innerHTML = ""; head(r, d);
      r.appendChild(el("p", S.t + ";font-weight:500", v + ": warum?"));
      var gr = el("div", S.grid);
      g[v].forEach(function (x) { btn(gr, x, function () { R[i] = v + " (" + x + ")"; i++; draw(); }, S.big); });
      r.appendChild(gr);
      backBtn(draw);
    }
    draw();
  }

  function streichen(d, id) {
    var r = root(id), X = {}, tag = d.s || "raus";
    head(r, d);
    d.i.forEach(function (e, k) {
      var row = el("div", S.row), tb = textBlock(e), g = el("span", S.tag);
      row.setAttribute("role", "button");
      row.appendChild(tb); row.appendChild(g);
      row.onclick = function () {
        X[k] = !X[k];
        [].forEach.call(tb.children, function (p, j) { p.style.cssText = (j ? S.s : S.t) + (X[k] ? S.x : ""); });
        g.textContent = X[k] ? tag : "";
      };
      r.appendChild(row);
    });
    sendBtn(r, function () {
      var o = d.i.filter(function (e, k) { return X[k]; }).map(function (e) { return e[0]; });
      send((d.n || "Streichen") + ": " + tag + " = " + (o.join(", ") || "keine") + "; Rest bleibt");
    });
  }

  function paarRun(r, items, title, done) {
    var P = [], W = {}, H = {}, n = 0, hist = [];
    for (var a = 0; a < items.length; a++) for (var b = a + 1; b < items.length; b++) P.push([a, b]);
    P.sort(function () { return 0.5 - Math.random(); });
    items.forEach(function (e, k) { W[k] = 0; });
    function beats(a, b) { return H[Math.min(a, b) + "-" + Math.max(a, b)] === a; }
    function step() {
      r.innerHTML = "";
      if (title) r.appendChild(el("p", S.h, title));
      if (n >= P.length) {
        var ord = items.map(function (e, k) { return k; })
          .sort(function (a, b) { return W[b] - W[a] || (beats(a, b) ? -1 : 1); });
        done(ord.map(function (k) { return items[k]; }));
        return;
      }
      var p = P[n];
      r.appendChild(el("p", S.s, "Vergleich " + (n + 1) + " von " + P.length));
      r.appendChild(el("p", S.t + ";font-weight:500;margin:4px 0 12px", "Was ist wichtiger?"));
      p.forEach(function (k, j) {
        if (j) r.appendChild(el("p", S.s + ";text-align:center;margin:8px 0", "oder"));
        btn(r, items[k][1], function () { W[k]++; H[p[0] + "-" + p[1]] = k; hist.push(k); n++; step(); },
          "width:100%;text-align:left;padding:12px 16px;height:auto;min-height:56px;font-size:15px;border-radius:12px");
      });
      if (n) btn(r, "← Zurück", function () {
        n--; var k = hist.pop(); W[k]--; delete H[P[n][0] + "-" + P[n][1]]; step();
      }, S.back);
    }
    step();
  }
  function rankList(r, ord) {
    ord.forEach(function (e, p) { r.appendChild(el("div", S.row + ";cursor:default", (p + 1) + ". " + e[1])); });
  }
  function paar(d, id) {
    var r = root(id);
    paarRun(r, d.i, d.t, function (ord) {
      r.innerHTML = ""; head(r, d);
      r.appendChild(el("p", S.t + ";font-weight:500;margin-bottom:4px", "Deine Rangfolge"));
      rankList(r, ord);
      sendBtn(r, function () { send((d.n || "Paarvergleich") + ": " + ord.map(function (e, p) { return (p + 1) + ". " + e[1]; }).join("; ")); });
    });
  }

  function eimer(d, id) {
    var r = root(id), A = {}, sel = null, B = d.b || ["Must", "Should", "Could"];
    function inB(b) { return d.i.filter(function (e) { return A[e[0]] === b; }); }
    function summary() { return B.map(function (b) { return b + " = " + (inB(b).map(function (e) { return e[1]; }).join(", ") || "–"); }).join("; "); }
    function chip(e, on) { return el("button", S.chip + (on ? S.on : ""), e[1]); }
    function draw() {
      r.innerHTML = ""; head(r, d);
      r.appendChild(el("p", S.s + ";margin-bottom:8px", "Offen · erst Eintrag, dann Eimer antippen"));
      var op = el("div", "display:flex;flex-wrap:wrap;gap:8px;min-height:36px");
      d.i.forEach(function (e) {
        if (A[e[0]]) return;
        var c = chip(e, sel === e[0]);
        c.onclick = function () { sel = sel === e[0] ? null : e[0]; draw(); };
        op.appendChild(c);
      });
      if (!op.children.length) op.appendChild(el("span", "font-size:13px;color:var(--text-muted)", "Alles zugeordnet"));
      r.appendChild(op);
      var bk = el("div", "display:grid;gap:8px;margin-top:16px");
      B.forEach(function (b) {
        var its = inB(b), box = el("div", "border:0.5px solid " + (sel ? "var(--border-accent)" : "var(--border)") + ";border-radius:12px;padding:10px 12px;cursor:pointer;background:var(--surface-2)");
        box.setAttribute("role", "button");
        box.appendChild(el("div", "font-size:14px;font-weight:500;margin-bottom:6px", b + " (" + its.length + ")"));
        var w = el("div", "display:flex;flex-wrap:wrap;gap:6px");
        its.forEach(function (e) {
          var c = chip(e); c.style.fontSize = "12px";
          c.onclick = function (ev) { ev.stopPropagation(); delete A[e[0]]; draw(); };
          w.appendChild(c);
        });
        box.appendChild(w);
        box.onclick = function () { if (sel) { A[sel] = b; sel = null; draw(); } };
        bk.appendChild(box);
      });
      r.appendChild(bk);
      sendBtn(r, function () {
        var open = d.i.filter(function (e) { return !A[e[0]]; });
        if (open.length) { err(r, "Noch offen: " + open.map(function (e) { return e[1]; }).join(", ")); return; }
        var full = d.p ? inB(d.p) : [];
        if (d.p && d.max && full.length > d.max) return overfull(full);
        send((d.n || "Eimer") + ": " + summary());
      });
    }
    function overfull(full) {
      r.innerHTML = ""; head(r, d);
      r.appendChild(el("p", S.t, d.p + " ist voll (" + full.length + " statt höchstens " + d.max + "). Rangfolge darin festlegen?"));
      btn(r, "Rangfolge festlegen", function () {
        paarRun(r, full, d.t, function (ord) {
          r.innerHTML = ""; head(r, d);
          r.appendChild(el("p", S.t + ";font-weight:500;margin-bottom:4px", "Rangfolge in " + d.p));
          rankList(r, ord);
          sendBtn(r, function () {
            send((d.n || "Eimer") + ": " + summary() + " | Rangfolge " + d.p + ": " + ord.map(function (e, p) { return (p + 1) + ". " + e[1]; }).join("; "));
          });
        });
      });
      btn(r, "Ohne Rangfolge senden ↗", function () { send((d.n || "Eimer") + ": " + summary()); }, S.back + ";width:100%");
      btn(r, "← Zurück zu den Eimern", draw, S.back);
    }
    draw();
  }

  function markieren(d, id) {
    var r = root(id), M = d.m || ["unklar", "streichen", "belegen"], pen = M[0], X = {}, rows = [];
    head(r, d);
    r.appendChild(el("p", S.s + ";margin-bottom:8px", "Stift wählen, dann Sätze antippen"));
    var pens = el("div", "display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px"), pb = [];
    M.forEach(function (m) {
      var b = el("button", S.chip, m);
      b.onclick = function () { pen = m; paint(); };
      pens.appendChild(b); pb.push([m, b]);
    });
    r.appendChild(pens);
    d.s.forEach(function (s, k) {
      var row = el("div", S.row), tx = el("p", S.t, s), g = el("span", S.tag);
      row.setAttribute("role", "button");
      row.appendChild(tx); row.appendChild(g);
      row.onclick = function () { X[k] = X[k] === pen ? null : pen; paint(); };
      r.appendChild(row); rows.push([tx, g]);
    });
    function paint() {
      pb.forEach(function (p) { p[1].style.cssText = S.chip + (p[0] === pen ? S.on : ""); });
      rows.forEach(function (p, k) {
        p[0].style.cssText = S.t + (X[k] ? ";background:var(--bg-warning);border-radius:4px;padding:0 2px" : "");
        p[1].textContent = X[k] || "";
      });
    }
    paint();
    sendBtn(r, function () {
      var o = []; d.s.forEach(function (s, k) { if (X[k]) o.push("Satz " + (k + 1) + "=" + X[k]); });
      send((d.n || "Markiert") + ": " + (o.join("; ") || "nichts markiert"));
    });
  }

  function aenderungen(d, id) {
    var r = root(id), X = {};
    head(r, d);
    r.appendChild(el("p", S.s + ";margin-bottom:4px", "Alles gilt als angenommen · antippen lehnt ab"));
    d.c.forEach(function (c, k) {
      var row = el("div", S.row), box = el("div"), v = el("p"), nn = el("p"), g = el("span", S.tag);
      row.setAttribute("role", "button");
      v.textContent = c[1]; nn.textContent = c[2];
      box.appendChild(v); box.appendChild(nn); row.appendChild(box); row.appendChild(g);
      function paint() {
        v.style.cssText = S.s + (X[k] ? "" : S.x);
        nn.style.cssText = S.t + ";margin-top:2px" + (X[k] ? S.x : "");
        g.textContent = X[k] ? "abgelehnt" : "";
      }
      row.onclick = function () { X[k] = !X[k]; paint(); };
      paint(); r.appendChild(row);
    });
    sendBtn(r, function () {
      var o = d.c.filter(function (c, k) { return X[k]; }).map(function (c) { return c[0]; });
      send((d.n || "Änderungen") + ": abgelehnt = " + (o.join(", ") || "keine") + "; Rest angenommen");
    });
  }

  function punkte(d, id) {
    var r = root(id), Z = d.z || 10, P = {}, out;
    d.i.forEach(function (e) { P[e[0]] = 0; });
    function left() { var s = 0; for (var k in P) s += P[k]; return Z - s; }
    head(r, d);
    out = el("p", S.s + ";margin-bottom:4px"); r.appendChild(out);
    var vals = [];
    d.i.forEach(function (e) {
      var row = el("div", S.row + ";cursor:default"), ctl = el("div", "display:flex;align-items:center;gap:8px"), v = el("span", "min-width:24px;text-align:center;font-size:16px;font-weight:500");
      row.appendChild(el("p", S.t, e[1]));
      var minus = el("button", "width:36px;height:36px;padding:0", "−"), plus = el("button", "width:36px;height:36px;padding:0", "+");
      minus.setAttribute("aria-label", "Punkt weg"); plus.setAttribute("aria-label", "Punkt dazu");
      minus.onclick = function () { if (P[e[0]] > 0) { P[e[0]]--; paint(); } };
      plus.onclick = function () { if (left() > 0) { P[e[0]]++; paint(); } };
      ctl.appendChild(minus); ctl.appendChild(v); ctl.appendChild(plus); row.appendChild(ctl);
      r.appendChild(row); vals.push([e[0], v]);
    });
    function paint() {
      vals.forEach(function (p) { p[1].textContent = P[p[0]]; });
      out.textContent = "Noch " + left() + " von " + Z + " Punkten";
      var e = r.querySelector("[data-err]"); if (e) e.textContent = "";
    }
    paint();
    sendBtn(r, function () {
      if (left() > 0) { err(r, "Noch " + left() + " Punkte verteilen"); return; }
      send((d.n || "Punkte") + ": " + d.i.map(function (e) { return e[1] + "=" + P[e[0]]; }).join("; "));
    });
  }

  function termine(d, id) {
    var r = root(id), V = {}, rows = [];
    d.i.forEach(function (e) { V[e[0]] = e[2]; });
    function fmt(x) { return x ? x.slice(8, 10) + "." + x.slice(5, 7) + "." + x.slice(2, 4) : "–"; }
    function days(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); }
    head(r, d);
    r.appendChild(el("p", S.s + ";margin-bottom:4px", "Datum antippen zum Ändern"));
    d.i.forEach(function (e) {
      var row = el("div", S.row + ";cursor:default"), tb = el("div"), info = el("p", S.s), inp = el("input", "width:150px;flex:none");
      tb.appendChild(el("p", S.t, e[1])); tb.appendChild(info);
      inp.type = "date"; inp.value = e[2];
      inp.oninput = function () { V[e[0]] = inp.value; paint(); };
      row.appendChild(tb); row.appendChild(inp); r.appendChild(row); rows.push([e, info]);
    });
    function paint() {
      rows.forEach(function (x, k) {
        var e = x[0], t = [], bad = false;
        if (k && V[e[0]] && V[d.i[k - 1][0]]) {
          var dd = days(V[d.i[k - 1][0]], V[e[0]]);
          bad = dd < 0; t.push(bad ? "liegt vor dem vorigen Meilenstein" : "+" + dd + " Tage");
        }
        if (V[e[0]] !== e[2]) t.push("vorher " + fmt(e[2]));
        x[1].textContent = t.join(" · ");
        x[1].style.cssText = S.s + (bad ? ";color:var(--text-danger)" : V[e[0]] !== e[2] ? ";color:var(--text-accent)" : "");
      });
      var er = r.querySelector("[data-err]"); if (er) er.textContent = "";
    }
    paint();
    sendBtn(r, function () {
      if (d.i.some(function (e) { return !V[e[0]]; })) { err(r, "Jeder Meilenstein braucht ein Datum"); return; }
      var ch = d.i.filter(function (e) { return V[e[0]] !== e[2]; });
      send((d.n || "Termine") + ": " + (ch.length ? ch.map(function (e) { return e[1] + " " + fmt(e[2]) + " → " + fmt(V[e[0]]); }).join("; ") : "keine Änderung"));
    });
  }

  function luecke(d, id) {
    var r = root(id), F = [], DASH = ";border-style:dashed;border-color:var(--border-accent)";
    head(r, d);
    if (/\{[^}]*=/.test(d.x)) r.appendChild(el("p", S.s + ";margin-bottom:8px", "Gestrichelt = meine Vermutung · nur Falsches ändern"));
    var box = el("div", S.card + ";font-size:15px;line-height:2.1;white-space:pre-wrap");
    var IST = "display:inline-block;width:auto;height:30px;font-size:15px;padding:0 6px;margin:0 2px;vertical-align:baseline";
    d.x.split(/\{([^}]+)\}/).forEach(function (part, k) {
      if (k % 2 === 0) { if (part) box.appendChild(document.createTextNode(part)); return; }
      var hp = part.split("|"), vp = hp[0].split("="), spec = vp[0], val = vp[1] || "";
      var opt = /\?$/.test(spec), kt = spec.replace(/\?$/, "").split(":");
      var inp = el("input", IST + (val ? DASH : ""));
      inp.type = kt[1] || "text"; inp.placeholder = hp[1] || kt[0]; inp.value = val;
      if (inp.type === "text") inp.size = Math.max(6, (val || hp[1] || kt[0]).length + 2);
      inp.oninput = function () {
        inp.style.cssText = IST + (val && inp.value === val ? DASH : "");
        var e = r.querySelector("[data-err]"); if (e) e.textContent = "";
      };
      box.appendChild(inp); F.push([kt[0], inp, opt, val]);
    });
    r.appendChild(box);
    sendBtn(r, function () {
      var miss = F.filter(function (f) { return !f[2] && !f[1].value.trim(); }).map(function (f) { return f[0]; });
      if (miss.length) { err(r, "Noch leer: " + miss.join(", ")); return; }
      var pre = F.some(function (f) { return f[3]; });
      var ch = F.filter(function (f) { return !pre || f[1].value.trim() !== f[3]; });
      send((d.n || "Lückentext") + ": " + (ch.length ? ch.map(function (f) { return f[0] + "=" + (f[1].value.trim() || "–"); }).join("; ") : "nichts geändert") + (pre ? "; Rest wie vorbelegt" : ""));
    });
  }

  var HSVG = '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M11.586 2a1.5 1.5 0 0 1 1.06.44l2.914 2.914a1.5 1.5 0 0 1 .44 1.06V16.5a1.5 1.5 0 0 1-1.5 1.5h-9a1.5 1.5 0 0 1-1.492-1.347L4 16.5v-13A1.5 1.5 0 0 1 5.5 2zM5.5 3a.5.5 0 0 0-.5.5v13a.5.5 0 0 0 .5.5h9a.5.5 0 0 0 .5-.5V7h-2.5A1.5 1.5 0 0 1 11 5.5V3zm7.04 10.304a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696m0-4a.5.5 0 0 1 .92.392c-.295.69-.871 1.304-1.66 1.304-.487 0-.892-.234-1.2-.574-.309.34-.713.574-1.2.574-.486 0-.892-.233-1.2-.574-.31.34-.714.574-1.2.574a.5.5 0 0 1 0-1c.212 0 .52-.18.74-.696l.034-.067a.5.5 0 0 1 .886.067c.221.516.528.696.74.696.213 0 .52-.18.74-.696l.035-.067a.5.5 0 0 1 .885.067c.22.516.527.696.74.696s.519-.18.74-.696M12 5.5a.5.5 0 0 0 .5.5h2.293L12 3.207z"/></svg>', USVG = '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M16.5 13a.5.5 0 0 1 .5.5v2a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 15.5v-2a.5.5 0 0 1 1 0v2a.5.5 0 0 0 .5.5h11a.5.5 0 0 0 .5-.5v-2a.5.5 0 0 1 .5-.5M10 3a.5.5 0 0 1 .374.168l4 4.5.059.082a.5.5 0 0 1-.732.65l-.075-.068L10.5 4.814V13.5a.5.5 0 0 1-1 0V4.814L6.374 8.332a.5.5 0 0 1-.748-.664l4-4.5.08-.071A.5.5 0 0 1 10 3"/></svg>';
  var TILE = {
    doc: '<rect x="8" y="3" width="32" height="30" rx="2"/><line x1="14" y1="11" x2="34" y2="11"/><line x1="14" y1="17" x2="34" y2="17"/><line x1="14" y1="23" x2="28" y2="23"/>',
    slides: '<rect x="3" y="6" width="26" height="18" rx="2"/><rect x="19" y="14" width="26" height="18" rx="2"/>',
    table: '<rect x="4" y="4" width="40" height="28" rx="2"/><line x1="4" y1="13" x2="44" y2="13"/><line x1="4" y1="22" x2="44" y2="22"/><line x1="18" y1="4" x2="18" y2="32"/><line x1="31" y1="4" x2="31" y2="32"/>',
    chart: '<rect x="6" y="20" width="7" height="12"/><rect x="17" y="12" width="7" height="20"/><rect x="28" y="6" width="7" height="26"/><line x1="3" y1="33" x2="45" y2="33"/>'
  };
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function start(d, id) {
    var r = root(id), sent = false, orig = window.sendPrompt;
    if (typeof orig === "function") window.sendPrompt = function (m) { sent = true; return orig.apply(this, arguments); };
    var CARD = "border-radius:12px;padding:14px 16px;display:flex;gap:12px;align-items:flex-start;text-align:left;min-width:160px;box-shadow:0 1px 2px rgba(0,0,0,0.04)";
    var TST = "width:110px;border-radius:12px;padding:14px 10px;display:flex;flex-direction:column;align-items:center;gap:8px;box-shadow:0 1px 2px rgba(0,0,0,0.04)";
    function pressed(q, v) { var dv = q.v == null ? [] : [].concat(q.v); return dv.indexOf(v) >= 0 ? "true" : "false"; }
    var h = '<form class="elicit"><div class="elicit-header">' + HSVG + '<span>' + esc(d.t || "Details") + '</span></div><div class="elicit-body">';
    d.q.forEach(function (q) {
      h += '<div class="elicit-group"><label class="elicit-question">' + esc(q.l) + '</label>';
      if (q.f === "upload") {
        h += '<div class="elicit-files" data-name="' + esc(q.k) + '"><label class="elicit-dropzone">' + USVG + '<span>Datei wählen</span><input type="file" multiple></label></div>' +
          '<textarea class="elicit-textarea" data-name="' + esc(q.k) + '_text" placeholder="' + esc(q.ph || "oder Text einfügen") + '">' + esc(q.v || "") + '</textarea>';
      } else if (q.f === "karten" || q.f === "pills" || q.f === "kacheln") {
        h += '<div class="elicit-pills" data-name="' + esc(q.k) + '" data-multi="' + (q.m ? "true" : "false") + '">';
        q.o.forEach(function (o) {
          var v = typeof o === "string" ? o : o[0];
          var a = ' type="button" class="elicit-pill" data-value="' + esc(v) + '" aria-pressed="' + pressed(q, v) + '"';
          if (q.f === "pills") h += '<button' + a + '>' + esc(v) + '</button>';
          else if (q.f === "karten") h += '<button' + a + ' style="' + CARD + '">' + (o[1] ? '<i class="ti ti-' + esc(o[1]) + '" style="font-size:20px" aria-hidden="true"></i>' : "") + '<span><span style="font-size:13px;font-weight:500">' + esc(v) + '</span>' + (o[2] ? '<br><span style="font-size:11px;color:var(--text-muted)">' + esc(o[2]) + '</span>' : "") + '</span></button>';
          else h += '<button' + a + ' style="' + TST + '"><svg width="48" height="36" viewBox="0 0 48 36" fill="none" stroke="currentColor" stroke-width="1.5">' + (TILE[o[1]] || TILE.doc) + '</svg><span style="font-size:13px;font-weight:500">' + esc(v) + '</span></button>';
        });
        if (q.other) h += '<button type="button" class="elicit-pill" data-value="Andere" data-other aria-pressed="false">Andere</button>';
        h += '</div>';
        if (q.other) h += '<input type="text" class="elicit-other" data-for="' + esc(q.k) + '" placeholder="Was genau?" hidden>';
      } else if (q.f === "regler") {
        h += '<div style="display:flex;align-items:center;gap:8px"><span style="font-size:12px;color:var(--text-muted)">' + esc((q.a || [])[0] || q.min) + '</span><input type="range" data-name="' + esc(q.k) + '" min="' + (q.min || 0) + '" max="' + (q.max || 10) + '" step="' + (q.step || 1) + '" value="' + (q.v != null ? q.v : q.min || 0) + '" style="flex:1"><span style="font-size:12px;color:var(--text-muted)">' + esc((q.a || [])[1] || q.max) + '</span></div>';
      } else if (q.f === "datum") {
        h += '<input type="date" class="elicit-date" data-name="' + esc(q.k) + '" value="' + esc(q.v || "") + '">';
      } else {
        h += '<textarea class="elicit-textarea" data-name="' + esc(q.k) + '" placeholder="' + esc(q.ph || "") + '">' + esc(q.v || "") + '</textarea>';
      }
      h += '</div>';
    });
    h += '</div><div class="elicit-footer"><button type="button" class="elicit-skip">Überspringen</button><button type="button" class="elicit-submit">' + esc(d.s || "Weiter") + '</button></div></form>';
    r.innerHTML = h;
    function later(fn) { setTimeout(fn, 60); }
    [].forEach.call(r.querySelectorAll(".elicit-pill"), function (p) {
      p.addEventListener("click", function () {
        var before = p.getAttribute("aria-pressed");
        later(function () {
          if (p.getAttribute("aria-pressed") !== before) return;
          var grp = p.parentNode, multi = grp.getAttribute("data-multi") === "true", on = before !== "true";
          if (!multi && on) [].forEach.call(grp.querySelectorAll(".elicit-pill"), function (x) { x.setAttribute("aria-pressed", "false"); });
          p.setAttribute("aria-pressed", on ? "true" : "false");
          if (p.hasAttribute("data-other")) { var o = r.querySelector('.elicit-other[data-for="' + grp.getAttribute("data-name") + '"]'); if (o) o.hidden = !on; }
        });
      });
    });
    function label(k) { k = k.replace(/_text$/, ""); return k.charAt(0).toUpperCase() + k.slice(1).replace(/_/g, " "); }
    function collect() {
      var parts = [];
      d.q.forEach(function (q) {
        var v = "";
        if (q.f === "upload") {
          var f = r.querySelector('.elicit-files[data-name="' + q.k + '"] input[type=file]'), t = r.querySelector('[data-name="' + q.k + '_text"]');
          var names = f && f.files ? [].map.call(f.files, function (x) { return x.name; }) : [];
          v = [names.length ? names.join(", ") + " (Datei)" : "", t && t.value.trim()].filter(Boolean).join(" · ");
        } else if (q.f === "karten" || q.f === "pills" || q.f === "kacheln") {
          var sel = [].filter.call(r.querySelectorAll('.elicit-pills[data-name="' + q.k + '"] .elicit-pill'), function (p) { return p.getAttribute("aria-pressed") === "true"; })
            .map(function (p) { if (p.hasAttribute("data-other")) { var o = r.querySelector('.elicit-other[data-for="' + q.k + '"]'); return "Andere: " + (o ? o.value.trim() : ""); } return p.getAttribute("data-value"); });
          v = sel.join(", ");
        } else { var e = r.querySelector('[data-name="' + q.k + '"]'); v = e ? e.value.trim() : ""; }
        if (v) parts.push(label(q.k) + ": " + v);
      });
      return (d.t || "Details") + " — " + (parts.join(" · ") || "keine Angaben");
    }
    function own(btn, msg) {
      btn.addEventListener("click", function () { sent = false; later(function () { if (!sent && typeof orig === "function") orig(msg() + " [kit]"); }); });
    }
    own(r.querySelector(".elicit-submit"), collect);
    own(r.querySelector(".elicit-skip"), function () { return "(Formular übersprungen – mit Standardwerten weiter)"; });
  }

  window.Kit = { stapel: stapel, streichen: streichen, eimer: eimer, paar: paar, markieren: markieren, aenderungen: aenderungen, punkte: punkte, termine: termine, luecke: luecke, start: start };
})();
