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
   zeitstrahl {t,n, von:"2027-01", bis:"2027-06", i:[[id,titel,"2027-03"]]}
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
  var MON = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];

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

  function zeitstrahl(d, id) {
    var r = root(id), M = [], sel = null, pos = {};
    var y = +d.von.slice(0, 4), m = +d.von.slice(5, 7) - 1, ey = +d.bis.slice(0, 4), em = +d.bis.slice(5, 7) - 1;
    while (y < ey || (y === ey && m <= em)) { M.push(y + "-" + (m < 9 ? "0" : "") + (m + 1)); m++; if (m > 11) { m = 0; y++; } }
    d.i.forEach(function (e) { pos[e[0]] = e[2]; });
    function lab(k) { return MON[+k.slice(5, 7) - 1] + " " + k.slice(2, 4); }
    function draw() {
      r.innerHTML = ""; head(r, d);
      r.appendChild(el("p", S.s + ";margin-bottom:8px", "Meilenstein antippen, dann Monat"));
      var bar = el("div", "display:grid;grid-template-columns:repeat(" + M.length + ",minmax(0,1fr));gap:4px;margin-bottom:12px");
      M.forEach(function (k) {
        var cnt = d.i.filter(function (e) { return pos[e[0]] === k; }).length;
        var c = el("button", "height:auto;padding:6px 0;font-size:11px;line-height:1.3;border-radius:6px" + (cnt ? S.on : "") + (sel ? ";border-color:var(--border-accent)" : ""));
        c.appendChild(el("div", "", MON[+k.slice(5, 7) - 1]));
        c.appendChild(el("div", "font-weight:500", cnt ? String(cnt) : "·"));
        c.onclick = function () { if (sel) { pos[sel] = k; sel = null; draw(); } };
        bar.appendChild(c);
      });
      r.appendChild(bar);
      d.i.forEach(function (e) {
        var moved = pos[e[0]] !== e[2];
        var row = el("div", S.row + (sel === e[0] ? ";background:var(--bg-accent)" : ""));
        row.setAttribute("role", "button");
        row.appendChild(el("p", S.t, e[1]));
        row.appendChild(el("span", "font-size:13px;white-space:nowrap;" + (moved ? "color:var(--text-accent);font-weight:500" : "color:var(--text-secondary)"), lab(pos[e[0]]) + (moved ? " (vorher " + lab(e[2]) + ")" : "")));
        row.onclick = function () { sel = sel === e[0] ? null : e[0]; draw(); };
        r.appendChild(row);
      });
      sendBtn(r, function () {
        var ch = d.i.filter(function (e) { return pos[e[0]] !== e[2]; });
        send((d.n || "Zeitstrahl") + ": " + (ch.length ? ch.map(function (e) { return e[1] + " " + e[2] + " → " + pos[e[0]]; }).join("; ") : "keine Änderung"));
      });
    }
    draw();
  }

  window.Kit = { stapel: stapel, streichen: streichen, eimer: eimer, paar: paar, markieren: markieren, aenderungen: aenderungen, punkte: punkte, zeitstrahl: zeitstrahl };
})();
