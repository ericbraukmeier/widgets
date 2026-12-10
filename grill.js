/* grill-widget: renders one interview round as question cards inside a Claude inline widget.
   Usage: <div id="grill"></div><script src=".../grill.js"></script><script>GrillMe.render({...})</script>
   Data:
   { r: 2,                                   round number
     ax: [["n","Nutzen"],["a","Aufwand"]],   optional axes; default Nutzen, Aufwand, Last, Risiko
     q: [{ id:"q4", lv:"skim|check|careful|yours", lr:"reason",
           t:"title", b:"optional body",
           o:[["A","option text",{n:2,a:1}]], ratings 0 weak, 1 mixed, 2 good, missing = n/a
           m:false,                          true = several options, order irrelevant ("A, C");
                                             false = one option, or several tapped in order ("C → B → A")
           rec:"A" or ["A","C"], w:"why" }] }
*/
(function () {
  var DEFAX = [["n", "Nutzen"], ["a", "Aufwand"], ["l", "Last"], ["r", "Risiko"]];
  var LV = {
    careful: ["Sorgfältig entscheiden", "var(--bg-warning)", "var(--text-warning)"],
    yours: ["Deine Wahl", "var(--bg-accent)", "var(--text-accent)"]
  };
  var ORDER = { careful: 0, yours: 1, check: 2, skim: 3 };
  var COL = ["var(--text-danger)", "var(--text-warning)", "var(--text-success)"];
  var CSS =
    ".gm-q{background:var(--surface-2);border:0.5px solid var(--border);border-radius:12px;padding:1rem 1.1rem;margin:0 0 12px}" +
    ".gm-lv{font-size:12px;padding:2px 8px;border-radius:var(--radius);display:inline-block;margin-bottom:6px}" +
    ".gm-t{font-size:15px;font-weight:500;line-height:1.4}" +
    ".gm-b{font-size:13px;color:var(--text-secondary);margin:4px 0 0;line-height:1.5}" +
    ".gm-op{display:block;width:100%;text-align:left;padding:10px 12px;margin:8px 0 0;border-radius:var(--radius);height:auto;line-height:1.4}" +
    ".gm-op.rec{border:1.5px dashed var(--border-accent)}" +
    ".gm-op.sel{background:var(--bg-accent);border:1.5px solid var(--fill-accent)}" +
    ".gm-ch{font-size:11px;margin-right:8px;white-space:nowrap;display:inline-block}" +
    ".gm-w{font-size:13px;color:var(--text-secondary);margin:8px 0 0;line-height:1.5}" +
    ".gm-row{display:flex;gap:8px;align-items:center;margin-top:10px}" +
    ".gm-q textarea{width:100%;margin-top:10px;font-size:13px;min-height:38px;box-sizing:border-box}" +
    ".gm-def{font-size:12px;height:auto;padding:4px 10px}" +
    ".gm-def.on{background:var(--bg-neutral);border-color:var(--border-stronger)}";

  var BASE = {
    "gm-q": "background:var(--surface-2);border:0.5px solid var(--border);border-radius:12px;padding:1rem 1.1rem;margin:0 0 12px",
    "gm-lv": "font-size:12px;padding:2px 8px;border-radius:var(--radius);display:inline-block;margin-bottom:6px",
    "gm-t": "font-size:15px;font-weight:500;line-height:1.4",
    "gm-b": "font-size:13px;color:var(--text-secondary);margin:4px 0 0;line-height:1.5",
    "gm-op": "display:block;width:100%;text-align:left;padding:10px 12px;margin:8px 0 0;border-radius:var(--radius);height:auto;line-height:1.4",
    "gm-ch": "font-size:11px;margin-right:8px;white-space:nowrap;display:inline-block",
    "gm-w": "font-size:13px;color:var(--text-secondary);margin:8px 0 0;line-height:1.5",
    "gm-row": "display:flex;gap:8px;align-items:center;margin-top:10px",
    "gm-def": "font-size:12px;height:auto;padding:4px 10px"
  };
  var REC = "border:1.5px dashed var(--border-accent)";
  var SEL = "background:var(--bg-accent);border:1.5px solid var(--fill-accent)";
  var DEFON = "background:var(--bg-neutral);border-color:var(--border-stronger)";

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) {
      e.className = cls;
      cls.split(" ").forEach(function (c) { if (BASE[c]) e.style.cssText = BASE[c]; });
    }
    if (text != null) e.textContent = text;
    return e;
  }

  function render(data, rootId) {
    var root = document.getElementById(rootId || "grill");
    if (!root) { root = el("div"); document.body.appendChild(root); }
    if (!document.getElementById("gm-css")) {
      var s = el("style"); s.id = "gm-css"; s.textContent = CSS; document.head.appendChild(s);
    }
    var ax = data.ax || DEFAX;
    var qs = (data.q || []).slice().sort(function (a, b) {
      return (ORDER[a.lv] == null ? 2 : ORDER[a.lv]) - (ORDER[b.lv] == null ? 2 : ORDER[b.lv]);
    });
    var st = {}, defer = {}, notes = {};

    function recList(q) { return q.rec == null ? [] : (Array.isArray(q.rec) ? q.rec : [q.rec]); }

    var sr = el("h2", "sr-only", "Verhör-Runde " + (data.r || "") + " mit " + qs.length + " Fragen und einem Senden-Knopf");
    root.innerHTML = "";
    root.appendChild(sr);
    var list = el("div"); list.style.padding = "0.5rem 0"; root.appendChild(list);

    qs.forEach(function (q) {
      st[q.id] = [];
      var card = el("div", "gm-q");
      var L = LV[q.lv];
      if (L) {
        var lv = el("span", "gm-lv", L[0] + (q.lr ? " · " + q.lr : ""));
        lv.style.background = L[1]; lv.style.color = L[2];
        card.appendChild(lv);
      }
      card.appendChild(el("div", "gm-t", q.id.toUpperCase() + " " + q.t));
      if (q.b) card.appendChild(el("p", "gm-b", q.b));
      card.appendChild(el("p", "gm-b", q.m ? "Mehrfachauswahl möglich" : "Mehrere antippen kombiniert sie in dieser Reihenfolge"));
      var recs = recList(q), btns = [];
      (q.o || []).forEach(function (o) {
        var b = el("button", "gm-op" + (recs.indexOf(o[0]) >= 0 ? " rec" : ""));
        b.type = "button";
        var badge = el("span");
        badge.style.cssText = "font-size:11px;min-width:18px;height:18px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;margin-right:6px;background:var(--fill-accent);color:var(--on-accent)";
        badge.hidden = true;
        b.appendChild(badge);
        b.appendChild(el("span", null, o[0] + ": " + o[1]));
        if (recs.indexOf(o[0]) >= 0) {
          var tag = el("span", null, " " + (q.lv === "yours" ? "meine Tendenz" : "Empfehlung"));
          tag.style.fontSize = "11px"; tag.style.color = "var(--text-accent)";
          b.appendChild(tag);
        }
        if (o[2] && q.lv !== "yours") {
          var chips = el("div"); chips.style.marginTop = "4px";
          ax.forEach(function (a) {
            var v = o[2][a[0]];
            if (v === 0 || v === 1 || v === 2) {
              var c = el("span", "gm-ch", "● " + a[1]); c.style.color = COL[v]; chips.appendChild(c);
            }
          });
          b.appendChild(chips);
        }
        b.onclick = function () {
          var cur = st[q.id], i = cur.indexOf(o[0]);
          if (i >= 0) cur.splice(i, 1); else cur.push(o[0]);
          if (st[q.id].length) { defer[q.id] = false; }
          paint(); err.hidden = true;
        };
        btns.push([o[0], b, badge]);
        card.appendChild(b);
      });
      var ansRow = el("div", "gm-row");
      ansRow.style.justifyContent = "space-between";
      var ans = el("span"); ans.style.cssText = "font-size:13px";
      var rst = el("button", "gm-def"); rst.type = "button"; rst.setAttribute("aria-label", "Auswahl zurücksetzen");
      rst.textContent = "✕";
      rst.onclick = function () { st[q.id] = []; paint(); };
      ansRow.appendChild(ans); ansRow.appendChild(rst);
      if ((q.o || []).length) card.appendChild(ansRow);
      if (q.w) card.appendChild(el("p", "gm-w", q.w));
      var ta = el("textarea");
      ta.style.cssText = "width:100%;margin-top:10px;font-size:13px;min-height:38px;box-sizing:border-box";
      ta.placeholder = "Eigene Antwort, Rückfrage oder Anmerkung zu " + q.id.toUpperCase();
      ta.oninput = function () { notes[q.id] = ta.value; err.hidden = true; count(); };
      card.appendChild(ta);
      var row = el("div", "gm-row");
      var dbtn = el("button", "gm-def", "Zurückstellen"); dbtn.type = "button";
      dbtn.onclick = function () { defer[q.id] = !defer[q.id]; if (defer[q.id]) st[q.id] = []; paint(); err.hidden = true; };
      row.appendChild(dbtn); card.appendChild(row);
      q._paint = function () {
        var cur = st[q.id];
        btns.forEach(function (p) {
          var pos = cur.indexOf(p[0]), on = pos >= 0, isRec = recs.indexOf(p[0]) >= 0;
          p[1].style.cssText = BASE["gm-op"] + (on ? ";" + SEL : isRec ? ";" + REC : "");
          p[1].classList.toggle("sel", on);
          p[2].hidden = !(on && !q.m && cur.length > 1);
          p[2].textContent = String(pos + 1);
        });
        ans.textContent = "Deine Antwort: " + (cur.length ? cur.join(q.m ? ", " : " → ") : "–");
        rst.hidden = !cur.length;
        dbtn.style.cssText = BASE["gm-def"] + (defer[q.id] ? ";" + DEFON : "");
        dbtn.classList.toggle("on", !!defer[q.id]);
        dbtn.textContent = defer[q.id] ? "Zurückgestellt" : "Zurückstellen";
      };
      list.appendChild(card);
    });

    var legend = el("p");
    legend.style.cssText = "font-size:11px;color:var(--text-muted);margin:0 0 8px";
    [["● gut", 2], ["● gemischt", 1], ["● schwach", 0]].forEach(function (x) {
      var s = el("span", null, x[0] + "   "); s.style.color = COL[x[1]]; legend.appendChild(s);
    });
    legend.appendChild(el("span", null, "· gestrichelt = Empfehlung"));
    root.appendChild(legend);

    var bar = el("div"); bar.style.cssText = "display:flex;align-items:center;gap:12px;margin-top:4px";
    var send = el("button", null, "An Claude senden ↗"); send.type = "button";
    var cnt = el("span"); cnt.style.cssText = "font-size:13px;color:var(--text-secondary)";
    bar.appendChild(send); bar.appendChild(cnt); root.appendChild(bar);
    var err = el("p", null, "Beantworte, notiere oder stelle mindestens eine Frage zurück.");
    err.style.cssText = "font-size:13px;color:var(--text-danger);margin:6px 0 0"; err.hidden = true;
    root.appendChild(err);
    var fallback = el("textarea"); fallback.hidden = true; fallback.readOnly = true;
    fallback.style.cssText = "width:100%;margin-top:8px;font-size:13px;min-height:80px;box-sizing:border-box";
    root.appendChild(fallback);

    function count() {
      var n = 0, m = 0, d = 0;
      qs.forEach(function (q) {
        if (st[q.id].length) n++;
        if ((notes[q.id] || "").trim()) m++;
        if (defer[q.id]) d++;
      });
      cnt.textContent = n + " von " + qs.length + " beantwortet" +
        (m ? " · " + m + " Anmerkung" + (m > 1 ? "en" : "") : "") + (d ? " · " + d + " zurückgestellt" : "");
    }
    function paint() { qs.forEach(function (q) { q._paint(); }); count(); }

    function message() {
      var parts = [];
      qs.forEach(function (q) {
        var a = st[q.id], t = (notes[q.id] || "").trim(), s;
        if (!a.length && !t && !defer[q.id]) return;
        var recs = recList(q);
        if (defer[q.id]) s = "zurückgestellt";
        else if (a.length) {
          var same = a.length === recs.length && a.every(function (k, i) { return q.m ? recs.indexOf(k) >= 0 : recs[i] === k; });
          s = a.join(q.m ? ", " : " → ") + (same ? " (Empfehlung)" : "");
        } else s = "offen";
        if (t) s += " | Anmerkung: " + t.replace(/\s*\n\s*/g, " / ");
        parts.push(q.id.toUpperCase() + ": " + s);
      });
      return parts.length ? "Verhör-Runde " + (data.r || "") + " — " + parts.join(" · ") : "";
    }

    send.onclick = function () {
      var msg = message();
      if (!msg) { err.hidden = false; return; }
      if (typeof window.sendPrompt === "function") window.sendPrompt(msg);
      else {
        err.textContent = "Senden ist hier nicht verfügbar. Kopiere den Text unten in den Chat.";
        err.hidden = false; fallback.hidden = false; fallback.value = msg;
      }
    };
    paint();
    return { message: message, state: st };
  }

  window.GrillMe = { render: render };
})();
