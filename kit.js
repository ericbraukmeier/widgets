/* widgets/kit.js: Eingabeformen als Inline-Widgets in Claude. Nur Code, keine Inhalte.
   Einbindung: <div id="kit"></div><script src=".../kit.js"></script><script>Kit.eimer({...})</script>
   Alle Formen: Kit.<form>(daten, rootId?) ; rootId Standard "kit". t = Überschrift, n = Präfix der Rückmeldung.
   stapel    {t,n, o:["rein","raus","unklar"], g:{raus:["Thema","Methode"]}, f:"Platzhalter"|false, i:[[id,titel,unterzeile]]}
              f: Textfeld unter jedem Eintrag (Standard an); Knopf "Anders" nimmt nur den Text, sonst geht der Text als Notiz mit;
                 im Grund-Schritt zusätzlich Freitext "Anderer Grund".
   Einbinden über den aktuellen Commit von main (beim Anzeigen per git ls-remote auflösen), weil jsDelivr @main bis 12 h und Browser bis 7 Tage cachen.
   streichen {t,n, s:"raus", i:[[id,titel,unterzeile]]}
   eimer     {t,n, b:["Must","Should","Could"], p:"Must", max:3, i:[[id,titel]]}   p/max: zu voller Eimer -> Paarvergleich
   paar      {t,n, i:[[id,titel]]}
   markieren {t,n, m:["unklar","streichen","belegen"], s:["Satz 1","Satz 2"]}
   aenderungen {t,n, c:[[id,vorher,nachher]]}
   punkte    {t,n, z:10, i:[[id,titel]]}
   matrix    {t,n, o:[[id,option]], k:[[id,kriterium,gewicht,[punkte je option]]], wmax:10, smax:5, s:"Übernehmen", key:"speicherschlüssel"}
              Regler je Gewicht (0..wmax) und Punkt (1..smax), Rangfolge als Balken rechnet live. Knopf nur, wo sendPrompt existiert (Chat);
              auf Artefakt-Seiten ohne Knopf. key: Werte im Browser speichern (nur Artefakt-Seiten). Vermutungen als Vorbelegung in gewicht/punkte.
   termine   {t,n, i:[[id,titel,"2027-03-15"]]}   Datumsfeld je Meilenstein, Abstand in Tagen
   luecke    {t,n, x:"Hallo {Name},\nTermin am {Datum:date} in {Ort?|Raum}"}   Platzhalter {key[:type][?][=vorbelegung][|hinweis]}, ? = optional; mit Vorbelegung kommen nur Änderungen zurück
             frei:true -> ganzer Text editierbar, Lücken bleiben Eingabefelder, an:"empfaenger@…", Knöpfe "In Mail öffnen" (mailto, Zeile "Betreff: …" wird Betreff)
                und "Text kopieren"; Lücke mit :date = Datumsauswahl des Geräts, im Text als "Do., 10.12." (Jahr nur, wenn nicht das laufende); Senden: nur Lücken geändert -> "key=wert", sonst "n: Volltext\n<text>"
   start     {t, s:"Weiter", q:[{k,l,f:"upload|karten|pills|kacheln|regler|datum|text", v:vorbelegung, m:mehrfach, other:true,
              o:["Text"] | [["Titel","tabler-icon","Unterzeile"]] | [["Titel","doc|slides|table|chart"]], min,max,step,a:["links","rechts"], ph}]}
              Start-Formular im Kit-Stil; upload = Hinweis auf normalen Chat-Anhang plus Textfeld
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
    var r = root(id), i = 0, R = [], T = [], o = d.o || ["rein", "raus"], g = d.g || {}, ta = null;
    var feld = d.f !== false;
    function note() { if (ta) T[i] = ta.value.trim().replace(/;/g, ","); return T[i] || ""; }
    function pick(v) { note(); R[i] = v; i++; draw(); }
    function label(k) {
      if (R[k] === "anders") return "anders: " + T[k];
      return R[k] + (T[k] ? " (Notiz: " + T[k] + ")" : "");
    }
    function backBtn(fn) { btn(r, "← Zurück", fn, S.back); }
    function draw() {
      r.innerHTML = ""; head(r, d); ta = null;
      if (i >= d.i.length) {
        var res = d.i.map(function (e, k) { return e[0] + "=" + label(k); }).join("; ");
        r.appendChild(el("p", S.t, "Fertig: " + res));
        backBtn(function () { i--; draw(); });
        sendBtn(r, function () { send((d.n || "Stapel") + ": " + res); });
        return;
      }
      var e = d.i[i];
      r.appendChild(el("p", S.s + ";margin-bottom:8px", (i + 1) + " von " + d.i.length));
      var c = el("div", S.card); c.appendChild(textBlock(e)); r.appendChild(c);
      if (feld) {
        ta = el("textarea", "width:100%;min-height:60px;font-size:14px;box-sizing:border-box;margin-top:8px");
        ta.placeholder = typeof d.f === "string" ? d.f : "Soll es anders werden? Dann hier beschreiben";
        ta.value = T[i] || "";
        ta.oninput = function () { var x = r.querySelector("[data-err]"); if (x) x.textContent = ""; };
        r.appendChild(ta);
      }
      var gr = el("div", S.grid);
      o.forEach(function (v) {
        btn(gr, v, function () { if (g[v]) { note(); reason(v); } else pick(v); }, S.big);
      });
      r.appendChild(gr);
      if (feld) btn(r, "Anders, wie im Textfeld", function () {
        if (!note()) { err(r, "Erst ins Textfeld schreiben, wie es anders sein soll"); return; }
        R[i] = "anders"; i++; draw();
      }, S.big + ";margin-top:12px");
      if (i) backBtn(function () { note(); i--; draw(); });
    }
    function reason(v) {
      r.innerHTML = ""; head(r, d); ta = null;
      r.appendChild(el("p", S.t + ";font-weight:500", v + ": warum?"));
      var gr = el("div", S.grid);
      g[v].forEach(function (x) { btn(gr, x, function () { R[i] = v + " (" + x + ")"; i++; draw(); }, S.big); });
      r.appendChild(gr);
      if (feld) {
        var tg = el("textarea", "width:100%;min-height:60px;font-size:14px;box-sizing:border-box;margin-top:12px");
        tg.placeholder = "Anderer Grund";
        tg.oninput = function () { var x = r.querySelector("[data-err]"); if (x) x.textContent = ""; };
        r.appendChild(tg);
        btn(r, "Mit diesem Grund", function () {
          var x = tg.value.trim().replace(/;/g, ",");
          if (!x) { err(r, "Erst einen Grund eintragen"); return; }
          R[i] = v + " (" + x + ")"; i++; draw();
        }, S.big + ";margin-top:8px");
      }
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

  function matrix(d, id) {
    var r = root(id), O = d.o, K = d.k, WM = d.wmax || 10, SM = d.smax || 5, line = "var(--border,#ddd)";
    var W = K.map(function (k) { return k[2] != null ? k[2] : 0; });
    var P = K.map(function (k) { return O.map(function (o, j) { return k[3] && k[3][j] != null ? k[3][j] : Math.ceil(SM / 2); }); });
    if (d.key) {
      try {
        var x = JSON.parse(localStorage.getItem(d.key));
        if (x && x.w && x.w.length === K.length && x.p && x.p.length === K.length) { W = x.w; P = x.p; }
      } catch (e) {}
    }
    function total(a) { return a.reduce(function (s, v) { return s + v; }, 0); }
    function f2(v) { return v.toFixed(2).replace(".", ","); }
    function sums() {
      var tw = total(W);
      return O.map(function (o, j) { return tw ? K.reduce(function (s, k, i) { return s + W[i] * P[i][j]; }, 0) / tw : 0; });
    }
    head(r, d);
    var res = el("div", "display:grid;gap:10px"), note = el("p", S.s + ";margin:8px 0 4px");
    r.appendChild(res); r.appendChild(note);
    var bars = O.map(function (o) {
      var row = el("div", "display:grid;grid-template-columns:minmax(0,1fr) 3.4em;gap:4px 10px;align-items:center");
      var val = el("span", "font-size:16px;font-weight:500;text-align:right;white-space:nowrap");
      var tr = el("div", "grid-column:1/-1;height:10px;border-radius:5px;overflow:hidden;background:" + line);
      var b = el("div", "height:100%;width:0;border-radius:5px;transition:width .3s");
      tr.appendChild(b); row.appendChild(el("p", S.t, o[1])); row.appendChild(val); row.appendChild(tr); res.appendChild(row);
      return { row: row, val: val, bar: b };
    });
    var pct = [];
    function slider(box, label, min, max, v, fn, strong) {
      var row = el("div", "display:grid;grid-template-columns:minmax(0,8.5em) minmax(0,1fr) 3.4em;gap:10px;align-items:center;min-height:40px");
      var rg = el("input", "width:100%"), out = el("span", "text-align:right;font-size:14px;font-weight:500;white-space:nowrap", String(v));
      rg.type = "range"; rg.min = min; rg.max = max; rg.step = 1; rg.value = v; rg.setAttribute("aria-label", label);
      rg.oninput = function () { fn(+rg.value); out.textContent = rg.value; paint(); };
      row.appendChild(el("span", strong ? S.t : S.s, label)); row.appendChild(rg); row.appendChild(out); box.appendChild(row);
      return out;
    }
    K.forEach(function (k, i) {
      var box = el("div", "border-top:0.5px solid " + line + ";padding:10px 0 4px;margin-top:10px");
      box.appendChild(el("p", S.t + ";font-weight:500;margin-bottom:2px", k[1]));
      pct.push(slider(box, "Gewicht", 0, WM, W[i], function (v) { W[i] = v; }, true));
      O.forEach(function (o, j) { slider(box, o[1], 1, SM, P[i][j], function (v) { P[i][j] = v; }); });
      r.appendChild(box);
    });
    function paint() {
      var s = sums(), tw = total(W), ord = O.map(function (o, j) { return j; }).sort(function (a, b) { return s[b] - s[a]; });
      ord.forEach(function (j, n) {
        var b = bars[j]; res.appendChild(b.row);
        b.val.textContent = f2(s[j]); b.bar.style.width = (s[j] / SM * 100).toFixed(1) + "%";
        b.bar.style.background = n === 0 && tw ? "var(--text-accent,#0d7680)" : "var(--text-muted,#9a9a9a)";
      });
      pct.forEach(function (p, i) { p.textContent = W[i] + " · " + (tw ? Math.round(W[i] / tw * 100) : 0) + " %"; });
      if (!tw) note.textContent = "Mindestens ein Gewicht über 0 setzen";
      else if (O.length > 1) {
        var a = ord[0], b2 = ord[1], g = s[a] - s[b2];
        note.textContent = g < 0.005 ? O[a][1] + " und " + O[b2][1] + " liegen gleichauf" : O[a][1] + " liegt " + f2(g) + " Punkte vor " + O[b2][1];
      }
      if (d.key) { try { localStorage.setItem(d.key, JSON.stringify({ w: W, p: P })); } catch (e) {} }
    }
    paint();
    if (typeof window.sendPrompt === "function") {
      btn(r, (d.s || "Übernehmen") + " ↗", function () {
        var s = sums();
        send((d.n || "Matrix") + ": Gewichte " + K.map(function (k, i) { return k[1] + "=" + W[i]; }).join(", ") +
          " | Punkte " + O.map(function (o, j) { return o[1] + ": " + K.map(function (k, i) { return k[1] + "=" + P[i][j]; }).join(", "); }).join(" / ") +
          " | Summen " + O.map(function (o, j) { return o[1] + "=" + f2(s[j]); }).join(", "));
      });
    }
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

  function lueckeFrei(d, id) {
    var r = root(id), F = [], parts = [];
    var IST = "display:inline-block;width:auto;height:30px;font-size:15px;padding:0 6px;margin:0 2px;vertical-align:baseline";
    var DASH = ";border-style:dashed;border-color:var(--border-accent)";
    function gapStyle(f) { return IST + (f.v && f.i.value === f.v ? DASH : ""); }
    var WT = ["So.", "Mo.", "Di.", "Mi.", "Do.", "Fr.", "Sa."];
    function gv(inp) {
      var v = inp.value, m = inp.type === "date" && /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
      if (!m) return v;
      var wd = WT[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()];
      return wd + ", " + m[3] + "." + m[2] + "." + (+m[1] === new Date().getFullYear() ? "" : m[1]);
    }
    head(r, d);
    r.appendChild(el("p", S.s + ";margin-bottom:8px", "Ganzer Text editierbar · Felder: gestrichelt = meine Vermutung"));
    var box = el("div", S.card + ";font-size:15px;line-height:2.1;white-space:pre-wrap;outline:none");
    try { box.contentEditable = "plaintext-only"; } catch (e) { box.contentEditable = "true"; }
    if (box.contentEditable !== "plaintext-only") box.contentEditable = "true";
    box.setAttribute("data-frei", "");
    box.spellcheck = true;
    d.x.split(/\{([^}]+)\}/).forEach(function (part, k) {
      if (k % 2 === 0) { if (part) box.appendChild(document.createTextNode(part)); parts.push(part); return; }
      var hp = part.split("|"), vp = hp[0].split("="), spec = vp[0], val = vp[1] || "";
      var opt = /\?$/.test(spec), kt = spec.replace(/\?$/, "").split(":");
      var w = el("span"), inp = el("input");
      w.contentEditable = "false"; w.setAttribute("data-gap", kt[0]);
      inp.type = kt[1] || "text"; inp.placeholder = hp[1] || kt[0]; inp.value = val;
      if (inp.type === "text") inp.size = Math.max(6, (val || hp[1] || kt[0]).length + 2);
      var f = { k: kt[0], v: val, o: opt, s: w, i: inp };
      inp.style.cssText = gapStyle(f);
      w.appendChild(inp); box.appendChild(w); F.push(f); parts.push(f);
    });
    function plain(n) {
      var out = "";
      for (var c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) out += c.nodeValue;
        else if (c.nodeType === 1 && c.hasAttribute("data-gap")) { var gi = c.querySelector("input"); out += gi ? gv(gi) : ""; }
        else if (c.nodeName === "BR") out += "\n";
        else if (c.nodeName === "DIV" || c.nodeName === "P") { if (out && !/\n$/.test(out)) out += "\n"; out += plain(c); }
        else out += plain(c);
      }
      return out;
    }
    function norm(t) { return t.replace(/ /g, " ").replace(/\r/g, "").replace(/[ \t]+$/gm, "").replace(/\s+$/, ""); }
    function text() { return norm(plain(box)); }
    function live(f) { return f.s.isConnected && box.contains(f.s); }
    function onlyGaps() {
      if (F.some(function (f) { return !live(f); })) return false;
      var tpl = parts.map(function (p) { return typeof p === "string" ? p : gv(p.i); }).join("");
      return norm(tpl) === text();
    }
    function missing() {
      return F.filter(function (f) {
        if (f.o || !live(f)) return false;
        return !f.i.value.trim();
      }).map(function (f) { return f.k; });
    }
    function split() {
      var t = text(), m = t.match(/^Betreff:[ \t]*(.*)\n?/);
      return m ? { an: d.an || "", sub: m[1].trim(), body: t.slice(m[0].length).replace(/^\n+/, "") } : { an: d.an || "", sub: "", body: t };
    }
    var msg = el("p", S.s + ";margin:8px 0 0");
    function note(t, bad) { msg.textContent = t; msg.style.color = bad ? "var(--text-danger)" : "var(--text-secondary)"; }
    box.oninput = function () { F.forEach(function (f) { if (live(f)) f.i.style.cssText = gapStyle(f); }); note(""); };
    r.appendChild(box);
    var row = el("div", "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px");
    var mail = el("button", "width:100%", "In Mail öffnen");
    var copy = el("button", "width:100%", "Text kopieren");
    row.appendChild(mail); row.appendChild(copy); r.appendChild(row);
    function guard() { var miss = missing(); if (miss.length) { note("Noch leer: " + miss.join(", "), true); return false; } return true; }
    mail.onclick = function () {
      if (!guard()) return;
      var p = split(), q = [];
      if (p.sub) q.push("subject=" + encodeURIComponent(p.sub));
      q.push("body=" + encodeURIComponent(p.body));
      var url = "mailto:" + encodeURIComponent(p.an).replace(/%40/g, "@") + "?" + q.join("&");
      try {
        if (typeof window.openLink === "function") window.openLink(url);
        else if (!window.open(url, "_blank")) window.location.href = url;
        note("Mail-App angefragt. Öffnet sich nichts: Text kopieren.");
      } catch (e) { note("Mail-App lässt sich hier nicht öffnen: Text kopieren.", true); }
    };
    function fallbackCopy(t) {
      var ta = el("textarea", "position:absolute;left:-9999px;top:0");
      ta.value = t; r.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      r.removeChild(ta);
      return ok;
    }
    copy.onclick = function () {
      if (!guard()) return;
      var p = split(), t = p.body;
      var done = function () { note(p.sub ? "Text kopiert (ohne Betreff). Betreff: " + p.sub : "Text kopiert."); };
      var fail = function () { if (fallbackCopy(t)) done(); else note("Kopieren blockiert: Text im Feld markieren und kopieren.", true); };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, fail);
        else fail();
      } catch (e) { fail(); }
    };
    r.appendChild(msg);
    sendBtn(r, function () {
      if (!guard()) return;
      var n = d.n || "Lückentext";
      if (!onlyGaps()) { send(n + ": Volltext\n" + text()); return; }
      var pre = F.some(function (f) { return f.v; });
      var ch = F.filter(function (f) { return !pre || f.i.value.trim() !== f.v; });
      send(n + ": " + (ch.length ? ch.map(function (f) { return f.k + "=" + (gv(f.i).trim() || "–"); }).join("; ") : "nichts geändert") + (pre ? "; Rest wie vorbelegt" : ""));
    });
  }

  function luecke(d, id) {
    if (d.frei) return lueckeFrei(d, id);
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

  var TILE = {
    doc: '<rect x="8" y="3" width="32" height="30" rx="2"/><line x1="14" y1="11" x2="34" y2="11"/><line x1="14" y1="17" x2="34" y2="17"/><line x1="14" y1="23" x2="28" y2="23"/>',
    slides: '<rect x="3" y="6" width="26" height="18" rx="2"/><rect x="19" y="14" width="26" height="18" rx="2"/>',
    table: '<rect x="4" y="4" width="40" height="28" rx="2"/><line x1="4" y1="13" x2="44" y2="13"/><line x1="4" y1="22" x2="44" y2="22"/><line x1="18" y1="4" x2="18" y2="32"/><line x1="31" y1="4" x2="31" y2="32"/>',
    chart: '<rect x="6" y="20" width="7" height="12"/><rect x="17" y="12" width="7" height="20"/><rect x="28" y="6" width="7" height="26"/><line x1="3" y1="33" x2="45" y2="33"/>'
  };
  function start(d, id) {
    var r = root(id), get = [];
    var CARD = "border-radius:12px;padding:12px 14px;display:flex;gap:10px;align-items:flex-start;text-align:left;height:auto;width:100%";
    var TL = "width:100px;border-radius:12px;padding:12px 8px;display:flex;flex-direction:column;align-items:center;gap:6px;height:auto";
    var box = el("div", S.card + ";padding:1rem 1.1rem");
    if (d.t) box.appendChild(el("p", "font-size:15px;font-weight:500;margin:0 0 4px", d.t));
    d.q.forEach(function (q) {
      var g = el("div", "margin-top:16px");
      g.appendChild(el("p", "font-size:14px;font-weight:500;margin:0 0 8px", q.l));
      if (q.f === "karten" || q.f === "pills" || q.f === "kacheln") {
        var wrap = el("div", q.f === "karten" ? "display:grid;gap:8px" : "display:flex;flex-wrap:wrap;gap:8px"), sel = {}, bs = [];
        [].concat(q.v == null ? [] : q.v).forEach(function (v) { sel[v] = true; });
        var opts = q.o.slice(); if (q.other) opts.push(["Andere"]);
        var oth = el("input", "width:100%;margin-top:8px;display:none"); oth.placeholder = "Was genau?";
        opts.forEach(function (o) {
          o = typeof o === "string" ? [o] : o;
          var v = o[0], st = q.f === "pills" ? S.chip : q.f === "karten" ? CARD : TL, b = el("button", st);
          if (q.f === "karten") {
            if (o[1]) { var ic = el("i"); ic.className = "ti ti-" + o[1]; ic.style.cssText = "font-size:20px"; ic.setAttribute("aria-hidden", "true"); b.appendChild(ic); }
            var tx = el("span"); tx.appendChild(el("span", "display:block;font-size:14px;font-weight:500", v));
            if (o[2]) tx.appendChild(el("span", "display:block;font-size:12px;color:var(--text-muted)", o[2]));
            b.appendChild(tx);
          } else if (q.f === "kacheln") {
            var sv = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            sv.setAttribute("width", "48"); sv.setAttribute("height", "36"); sv.setAttribute("viewBox", "0 0 48 36");
            sv.setAttribute("fill", "none"); sv.setAttribute("stroke", "currentColor"); sv.setAttribute("stroke-width", "1.5");
            sv.innerHTML = TILE[o[1]] || TILE.doc; b.appendChild(sv); b.appendChild(el("span", "font-size:13px;font-weight:500", v));
          } else b.textContent = v;
          b.onclick = function () {
            if (!q.m) { var was = sel[v]; sel = {}; if (!was) sel[v] = true; } else sel[v] = !sel[v];
            paint();
          };
          bs.push([v, b, st]); wrap.appendChild(b);
        });
        function paint() {
          bs.forEach(function (x) { x[1].style.cssText = x[2] + (sel[x[0]] ? S.on : ""); });
          oth.style.display = sel.Andere ? "block" : "none";
        }
        paint(); g.appendChild(wrap); if (q.other) g.appendChild(oth);
        get.push([q.k, function () { return Object.keys(sel).filter(function (k) { return sel[k]; }).map(function (k) { return k === "Andere" ? "Andere: " + oth.value.trim() : k; }).join(", "); }]);
      } else if (q.f === "regler") {
        var row = el("div", "display:flex;align-items:center;gap:8px"), rg = el("input", "flex:1"), out = el("span", "min-width:24px;text-align:right;font-weight:500;font-size:14px");
        rg.type = "range"; rg.min = q.min || 0; rg.max = q.max || 10; rg.step = q.step || 1; rg.value = q.v != null ? q.v : rg.min;
        out.textContent = rg.value; rg.oninput = function () { out.textContent = rg.value; };
        row.appendChild(el("span", "font-size:12px;color:var(--text-muted)", (q.a || [])[0] || rg.min)); row.appendChild(rg);
        row.appendChild(el("span", "font-size:12px;color:var(--text-muted)", (q.a || [])[1] || rg.max)); row.appendChild(out);
        g.appendChild(row); get.push([q.k, function () { return rg.value; }]);
      } else if (q.f === "datum") {
        var dt = el("input", "width:170px"); dt.type = "date"; dt.value = q.v || ""; g.appendChild(dt);
        get.push([q.k, function () { return dt.value; }]);
      } else {
        if (q.f === "upload") g.appendChild(el("p", S.s + ";margin-bottom:6px", "Datei bitte normal im Chat anhängen, oder Text hier einfügen."));
        var ta = el("textarea", "width:100%;min-height:60px;font-size:14px;box-sizing:border-box"); ta.placeholder = q.ph || ""; ta.value = q.v || "";
        g.appendChild(ta); get.push([q.k, function () { return ta.value.trim(); }]);
      }
      box.appendChild(g);
    });
    r.appendChild(box);
    var foot = el("div", "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px");
    btn(foot, "Überspringen", function () { send("(" + (d.t || "Formular") + " übersprungen – mit Standardwerten weiter)"); }, "width:100%");
    btn(foot, (d.s || "Weiter") + " ↗", function () {
      var parts = get.map(function (x) { var v = x[1](); return v ? x[0].charAt(0).toUpperCase() + x[0].slice(1) + ": " + v : ""; }).filter(Boolean);
      send((d.t || "Details") + " — " + (parts.join(" · ") || "keine Angaben"));
    }, "width:100%" + S.on);
    r.appendChild(foot);
  }

  window.Kit = { stapel: stapel, streichen: streichen, eimer: eimer, paar: paar, markieren: markieren, aenderungen: aenderungen, punkte: punkte, matrix: matrix, termine: termine, luecke: luecke, start: start };
})();
