// Sprache merken, Filter in der Übersicht, „vorbei"-Ansicht ohne Neuaufbau, eingebettete Links.
(function () {
  var params = new URLSearchParams(location.search);
  var embed = params.get("embed") === "1";

  // Sprachwahl merken und Filter/embed beim Wechsel mitnehmen
  document.querySelectorAll(".sprache a").forEach(function (a) {
    a.addEventListener("click", function () {
      try { localStorage.setItem("lang", a.dataset.l); } catch (e) {}
      if (location.search) a.href = a.getAttribute("href") + location.search;
    });
  });
  if (embed) document.querySelectorAll("a.karte").forEach(function (a) { a.target = "_top"; });

  // Seite einer Veranstaltung: nach dem Ende Anmeldung ausblenden
  var v = document.querySelector(".veranstaltung");
  if (v && new Date(v.dataset.ende) < new Date()) v.classList.add("vorbei");

  // Übersicht: abgelaufene Karten aus „Demnächst" entfernen, Filter aufbauen
  var datenEl = document.getElementById("filterdaten");
  if (!datenEl) return;
  var d = JSON.parse(datenEl.textContent);
  var karten = Array.prototype.slice.call(document.querySelectorAll("#kommend .karte"));
  var jetzt = new Date();
  karten = karten.filter(function (k) {
    if (new Date(k.dataset.ende) < jetzt) { k.remove(); return false; }
    return true;
  });

  var auswahl = { projekt: params.get("projekt") || "", ort: params.get("ort") || "", typ: params.get("typ") || "" };
  var werte = {
    projekt: uniq(karten.flatMap(function (k) { return k.dataset.projekte.split(" ").filter(Boolean); })),
    ort: uniq(karten.map(function (k) { return k.dataset.ort; }).filter(Boolean)),
    typ: uniq(karten.map(function (k) { return k.dataset.typ; }).filter(Boolean)),
  };
  function uniq(a) { return Array.from(new Set(a)).sort(); }
  function label(key, v) {
    if (!v) return d.t.alle;
    if (key === "projekt") return d.projekte[v] || v;
    if (key === "typ") return d.typen[v] || v;
    return v;
  }

  var box = document.getElementById("filter");
  function zeichnen() {
    box.innerHTML = "";
    var sichtbar = false;
    ["projekt", "ort", "typ"].forEach(function (key) {
      if (werte[key].length < 2 && !auswahl[key]) return;
      sichtbar = true;
      var g = document.createElement("div"); g.className = "gruppe";
      var b = document.createElement("b"); b.textContent = d.t[key]; g.appendChild(b);
      [""].concat(werte[key]).forEach(function (v) {
        var c = document.createElement("button");
        c.type = "button"; c.className = "chip"; c.textContent = label(key, v);
        c.setAttribute("aria-pressed", String(auswahl[key] === v));
        c.onclick = function () { auswahl[key] = v; urlSetzen(); zeichnen(); };
        g.appendChild(c);
      });
      box.appendChild(g);
    });
    box.hidden = !sichtbar;
    var n = 0;
    karten.forEach(function (k) {
      var ok = (!auswahl.projekt || k.dataset.projekte.split(" ").indexOf(auswahl.projekt) >= 0) &&
        (!auswahl.ort || k.dataset.ort === auswahl.ort) && (!auswahl.typ || k.dataset.typ === auswahl.typ);
      k.hidden = !ok; if (ok) n++;
    });
    document.getElementById("leer").hidden = n > 0;
  }
  function urlSetzen() {
    var q = new URLSearchParams();
    if (embed) q.set("embed", "1");
    Object.keys(auswahl).forEach(function (k) { if (auswahl[k]) q.set(k, auswahl[k]); });
    history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : ""));
  }
  zeichnen();
})();
