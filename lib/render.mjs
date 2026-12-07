// HTML-Vorlagen: Übersicht je Sprache und eine Seite je Veranstaltung und Sprache.

import { T, SPRACHEN, typName, sprachenName, preisName } from "./i18n.mjs";
import { formate, gross, icsZeit } from "./zeit.mjs";

export const BASIS_URL = "https://veranstaltungen.lab-wir.de";
const LOGO = "https://static.tildacdn.com/tild6430-3130-4730-a365-623561343538/noroot.png";
const FONT = "https://static.tildacdn.com/css/fonts-tildasans.css";

export const esc = (s = "") => String(s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Fließtext aus dem Register → Absätze, Zeilenumbrüche, Links
export function absaetze(text = "") {
  return String(text).replace(/\r/g, "").trim().split(/\n\s*\n/).map((abs) => {
    const html = esc(abs.trim())
      .replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '<a href="$1" rel="noopener">$1</a>')
      .replace(/\n/g, "<br>");
    return `<p>${html}</p>`;
  }).join("\n");
}

const kurz = (s = "", n = 180) => {
  const t = String(s).replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, "") + " …" : t;
};

const FOTO_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="12" cy="12" r="3.5"/><path d="M8 5l1.5-2h5L16 5"/></svg>';
const ICON = {
  wann: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  wo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  sprache: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  preis: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v8a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2z"/><path d="M9 9v6M12 9v6M15 9v6" stroke-dasharray="2 2"/></svg>',
  format: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
  projekt: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M3 19c0-3 2.5-5 5-5s5 2 5 5M11 19c0-3 2.5-5 5-5s5 2 5 5"/></svg>',
  anmeldung: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l4 4 10-10"/></svg>',
};

function seite({ lang, titel, beschreibung, bild, url, alternates, inhalt, jsonld, zurueck }) {
  const t = T[lang];
  const sprachLinks = SPRACHEN.map((l) =>
    `<a href="${alternates[l]}" hreflang="${l}"${l === lang ? ' aria-current="true"' : ""} data-l="${l}">${l.toUpperCase()}</a>`).join("");
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titel)}</title>
<meta name="description" content="${esc(beschreibung)}">
<link rel="canonical" href="${url}">
${SPRACHEN.map((l) => `<link rel="alternate" hreflang="${l}" href="${BASIS_URL}${alternates[l]}">`).join("\n")}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(titel)}">
<meta property="og:description" content="${esc(beschreibung)}">
<meta property="og:url" content="${url}">
${bild ? `<meta property="og:image" content="${esc(bild.startsWith("http") ? bild : BASIS_URL + bild)}">` : ""}
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="${FONT}">
<link rel="stylesheet" href="/assets/style.css">
<script>if(/[?&]embed=1/.test(location.search))document.documentElement.classList.add("embed")</script>
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, "\\u003c")}</script>` : ""}
</head>
<body>
<header class="kopf">
  <div class="kopf-links">${zurueck ? `<a href="/${lang}/" class="zurueck">← ${esc(t.zurueck)}</a>` : `<a href="https://lab-wir.de/">lab-wir.de</a>`}</div>
  <a class="logo" href="https://lab-wir.de/"><img src="${LOGO}" alt="WIR.DE" width="96" height="22"></a>
  <nav class="sprache" aria-label="Sprache · Язык · Language">${sprachLinks}</nav>
</header>
${inhalt}
<footer class="fuss">
  <span>© ${new Date().getFullYear()} WIR.DE</span>
  <a href="https://lab-wir.de/datenschutz">${esc(t.datenschutz)}</a>
  <a href="https://lab-wir.de/impressum">${esc(t.impressum)}</a>
</footer>
<script src="/assets/app.js" defer></script>
</body>
</html>`;
}

export function datumsZeile(e, lang) {
  const f = formate(T[lang].locale);
  const tag = gross(f.wochentagKurz.format(e.start)).replace(/\.$/, "") + ", " + f.datum.format(e.start);
  const zeit = e.ganztags ? "" : f.zeit.format(e.start) + (e.ende ? "–" + f.zeit.format(e.ende) : "") + T[lang].uhr;
  return { tag, zeit };
}

// ---------- Karte in der Übersicht ----------
function karte(e, lang, projektName, klein = false) {
  const t = T[lang];
  const f = formate(t.locale);
  const { tag, zeit } = datumsZeile(e, lang);
  const bild = e.fotos.titel?.klein;
  const typ = typName(e.typ, lang);
  return `<a class="karte${klein ? " karte-klein" : ""}" href="/${lang}/${e.slug}/"
  data-projekte="${esc(e.projekte.join(" "))}" data-ort="${esc(e.ortKurz)}" data-typ="${esc(e.typ)}" data-ende="${(e.ende || e.start).toISOString()}">
  <div class="karte-bild${bild ? "" : " ohne-bild"}">${bild ? `<img src="${esc(bild)}" alt="" loading="lazy">` : `<div class="platzhalter">${FOTO_ICON}<span>${esc(t.fotoFolgt)}</span></div>`}
    <div class="datum-marke"><b>${f.tag.format(e.start)}</b><span>${esc(f.monatKurz.format(e.start).replace(".", ""))}</span></div>
    ${klein && e.fotos.nachher.length ? `<div class="foto-marke">${esc(t.fotobericht)} · ${e.fotos.nachher.length}</div>` : ""}
  </div>
  <div class="karte-text">
    <div class="karte-zeit">${esc(tag)}${zeit ? " · " + esc(zeit) : ""}</div>
    <h3>${esc(e.titel[lang])}</h3>
    ${!klein ? `<div class="karte-ort">${esc(e.ort)}</div>` : ""}
    <div class="pills">${typ ? `<span class="pill">${esc(typ)}</span>` : ""}${e.projekte.map((p) => `<span class="pill pill-projekt">${esc(projektName(p))}</span>`).join("")}</div>
  </div>
</a>`;
}

export function uebersicht({ lang, kommend, vergangen, projektName, aktualisiert }) {
  const t = T[lang];
  const f = formate(t.locale);
  const proJahr = new Map();
  for (const e of vergangen) {
    const j = f.jahr.format(e.start);
    if (!proJahr.has(j)) proJahr.set(j, []);
    proJahr.get(j).push(e);
  }
  const inhalt = `
<main class="uebersicht">
  <section class="intro">
    <h1>${esc(t.titel)}</h1>
    <p>${esc(t.untertitel)}</p>
  </section>
  <div class="filter" id="filter" hidden></div>
  <section class="block">
    <h2 class="abschnitt">${esc(t.kommend)}</h2>
    <div class="raster" id="kommend">
${kommend.map((e) => karte(e, lang, projektName)).join("\n")}
    </div>
    <p class="leer" id="leer"${kommend.length ? " hidden" : ""}>${esc(t.leer)}</p>
  </section>
  ${vergangen.length ? `<section class="block vergangen">
    <h2 class="abschnitt">${esc(t.vergangen)}</h2>
    ${[...proJahr].map(([j, liste]) => `<h3 class="jahr">${j}</h3>
    <div class="raster raster-klein">
${liste.map((e) => karte(e, lang, projektName, true)).join("\n")}
    </div>`).join("\n")}
  </section>` : ""}
  <p class="stand">${esc(t.stand)}: ${f.datum.format(aktualisiert)}, ${f.zeit.format(aktualisiert)}${t.uhr}</p>
</main>
<script type="application/json" id="filterdaten">${JSON.stringify({
    lang, t: { alle: t.alle, projekt: t.projekt, ort: t.ort, typ: t.typ },
    projekte: Object.fromEntries([...new Set(kommend.flatMap((e) => e.projekte))].map((p) => [p, projektName(p)])),
    typen: Object.fromEntries([...new Set(kommend.map((e) => e.typ).filter(Boolean))].map((x) => [x, typName(x, lang)])),
  }).replace(/</g, "\\u003c")}</script>`;
  const alternates = Object.fromEntries(SPRACHEN.map((l) => [l, `/${l}/`]));
  return seite({
    lang, titel: `${t.titel} – WIR.DE`, beschreibung: t.untertitel,
    bild: kommend.find((e) => e.fotos.titel)?.fotos.titel.gross, url: `${BASIS_URL}/${lang}/`,
    alternates, inhalt, zurueck: false,
  });
}

// ---------- Seite einer Veranstaltung ----------
export function veranstaltung({ e, lang, projektName, logos, jetzt }) {
  const t = T[lang];
  const f = formate(t.locale);
  const vorbei = e.vorbei(jetzt);
  const titel = e.titel[lang];
  const typ = typName(e.typ, lang);

  // Text: nach der Veranstaltung „Итог", sonst Ankündigung; jeweils mit Sprach-Ersatz
  const wahl = (feld) => {
    for (const l of [lang, "de", "ru", "en"]) if (e[feld][l]) return { text: e[feld][l], l };
    return null;
  };
  const text = (vorbei && wahl("bericht")) || wahl("anons");
  const regalien = wahl("regalien");

  const langDatum = gross(f.wochentag.format(e.start)) + ", " + f.tagMonat.format(e.start) + " " + f.jahr.format(e.start);
  const { zeit } = datumsZeile(e, lang);
  const heroBild = (vorbei && e.fotos.nachher[0]) || e.fotos.titel;
  const begrenzt = e.plaetzeBegrenzt ? `<p class="begrenzt nur-kommend">${esc(t.begrenzt)}</p>` : "";
  const knopf = e.anmeldung.link
    ? `<a class="knopf nur-kommend" href="${esc(e.anmeldung.link)}" rel="noopener">${esc(t.anmeldung)}</a>` : "";

  const details = [];
  details.push(["wann", t.wann, `${esc(langDatum)}${zeit ? "<br>" + esc(zeit) : ""}`]);
  if (e.ort || e.adresse) {
    const q = encodeURIComponent([e.adresse || e.ort].join(" "));
    details.push(["wo", t.wo, `${esc(e.ort)}${e.adresse ? "<br>" + esc(e.adresse) : ""}<br><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" rel="noopener">${esc(t.karte)}</a>`]);
  }
  if (e.sprache) details.push(["sprache", t.sprache, esc(sprachenName(e.sprache, lang))]);
  if (e.preis) details.push(["preis", t.preis, esc(preisName(e.preis, lang))]);
  if (e.anmeldung.keine) details.push(["anmeldung", t.anmeldung, esc(t.ohneAnmeldung)]);
  if (typ) details.push(["format", t.format, esc(typ)]);
  if (e.projekte.length) details.push(["projekt", t.projekt, e.projekte.map((p) => esc(projektName(p))).join(", ")]);

  // Logos aller Projekte der Veranstaltung (Repo: logos/<Kürzel>/) + Partnerlogos aus dem Veranstaltungsordner
  const projektLogos = [...new Set([...e.projekte.flatMap((p) => logos[p] || []), ...(e.fotos.logos || [])])];

  const inhalt = `
<main class="veranstaltung${vorbei ? " vorbei" : ""}" data-ende="${(e.ende || e.start).toISOString()}">
  <section class="hero${heroBild ? "" : " hero-ohne-bild"}"${heroBild ? ` style="background-image:url('${esc(heroBild.gross)}')"` : ""}>
    <div class="hero-innen">
      <p class="hero-marke nur-vorbei">${esc(t.vorbei)}</p>
      ${heroBild ? "" : `<p class="hero-platzhalter">${FOTO_ICON}${esc(t.fotoFolgt)}</p>`}
      <h1>${esc(titel)}</h1>
      ${typ || e.projekte.length ? `<p class="hero-unter">${esc([typ, ...e.projekte.map(projektName)].filter(Boolean).join(" · "))}</p>` : ""}
      <p class="hero-datum">${esc(langDatum)}${zeit ? `<br>${esc(zeit)}` : ""}</p>
      ${begrenzt}${knopf}
    </div>
  </section>

  ${text ? `<section class="block text">
    ${text.l !== lang ? `<p class="hinweis">${esc(t.textIn[text.l])}</p>` : ""}
    ${absaetze(text.text)}
  </section>` : ""}

  ${e.fotos.nachher.length ? `<section class="block galerie-block">
    <h2>${esc(t.fotos)}</h2>
    <div class="galerie">${e.fotos.nachher.map((b) => `<a href="${esc(b.gross)}"><img src="${esc(b.klein)}" alt="" loading="lazy"></a>`).join("")}</div>
  </section>` : ""}

  ${e.moderation ? `<section class="block grau moderation">
    <h2>${esc(t.moderation)}</h2>
    <h3>${esc(e.moderation)}</h3>
    ${regalien ? `<p>${esc(regalien.text)}</p>` : ""}
  </section>` : ""}

  <section class="block details">
    <ul>
      ${details.map(([icon, label, wert]) => `<li>${ICON[icon]}<div><b>${esc(label)}</b><span>${wert}</span></div></li>`).join("\n      ")}
    </ul>
    <div class="aktionen nur-kommend">
      ${begrenzt}${knopf}
      <a class="kalender" href="/${lang}/${e.slug}/termin.ics" download>${esc(t.kalender)}</a>
    </div>
  </section>

  ${projektLogos.length ? `<section class="block logos">
    <h2 class="klein">${esc(t.partner)}</h2>
    <div>${projektLogos.map((l) => `<img src="${esc(l)}" alt="" loading="lazy">`).join("")}</div>
  </section>` : ""}
</main>`;

  const beschreibung = `${f.datum.format(e.start)}${zeit ? ", " + zeit : ""} · ${e.ort}. ${kurz(text?.text || "", 150)}`;
  const jsonld = {
    "@context": "https://schema.org", "@type": "Event", name: titel,
    startDate: e.start.toISOString(), ...(e.ende ? { endDate: e.ende.toISOString() } : {}),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: { "@type": "Place", name: e.ort, address: e.adresse || e.ort },
    ...(heroBild ? { image: [heroBild.gross.startsWith("http") ? heroBild.gross : BASIS_URL + heroBild.gross] } : {}),
    ...(text ? { description: kurz(text.text, 300) } : {}),
    organizer: { "@type": "Organization", name: "WIR.DE", url: "https://lab-wir.de" },
    inLanguage: lang,
  };
  const alternates = Object.fromEntries(SPRACHEN.map((l) => [l, `/${l}/${e.slug}/`]));
  return seite({
    lang, titel: `${titel} – WIR.DE`, beschreibung, bild: heroBild?.gross,
    url: `${BASIS_URL}/${lang}/${e.slug}/`, alternates, inhalt, jsonld, zurueck: true,
  });
}

export function ics(e, lang) {
  const zeile = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//WIR.DE//Veranstaltungen//DE", "BEGIN:VEVENT",
    `UID:${e.slug}@veranstaltungen.lab-wir.de`, `DTSTAMP:${icsZeit(new Date())}`,
    `DTSTART:${icsZeit(e.start)}`, `DTEND:${icsZeit(e.ende || new Date(e.start.getTime() + 2 * 3600e3))}`,
    `SUMMARY:${zeile(e.titel[lang])}`, `LOCATION:${zeile([e.ort, e.adresse].filter(Boolean).join(", "))}`,
    `URL:${BASIS_URL}/${lang}/${e.slug}/`, "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
}

// Startseite: leitet je nach gespeicherter/Browser-Sprache weiter, Filter-Links bleiben erhalten
export function weiche() {
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Veranstaltungen · Мероприятия · Events – WIR.DE</title>
<link rel="canonical" href="${BASIS_URL}/de/">
<script>
(function(){var p=new URLSearchParams(location.search),l=p.get("lang");
try{l=l||localStorage.getItem("lang")}catch(e){}
if(!l){var n=(navigator.language||"").toLowerCase();l=n.indexOf("ru")===0?"ru":n.indexOf("de")===0?"de":n?"en":"de"}
if(["de","ru","en"].indexOf(l)<0)l="de";p.delete("lang");var q=p.toString();
location.replace("/"+l+"/"+(q?"?"+q:""));})();
</script></head>
<body><p><a href="/de/">Deutsch</a> · <a href="/ru/">Русский</a> · <a href="/en/">English</a></p></body></html>`;
}
