// Baut veranstaltungen.lab-wir.de aus dem Blatt „Register" der Tabelle „WIR Veranstaltungsregister".
// Öffentlich: „Публичное" = Да UND „Статус" = Подтверждено oder Проведено.
// Interne Spalten (Ответственный, Zahlen, Statistik, Hash/Key …) werden NIE gelesen oder ausgegeben:
// es werden nur die unten in `eintrag()` genannten Spalten verwendet.

import fs from "node:fs";
import path from "node:path";
import { registerLaden } from "./lib/quelle.mjs";
import { fotosFuer } from "./lib/fotos.mjs";
import { berlin } from "./lib/zeit.mjs";
import { SPRACHEN } from "./lib/i18n.mjs";
import { uebersicht, veranstaltung, ics, weiche, BASIS_URL } from "./lib/render.mjs";

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const OUT = path.join(ROOT, "_site");
const CACHE = path.join(ROOT, ".cache", "fotos");
const MONATE_VORAUS = 6;
const VERGANGEN_AB = new Date(process.env.VERGANGEN_AB || "2026-01-01T00:00:00+01:00");
const JETZT = process.env.JETZT ? new Date(process.env.JETZT) : new Date();

const warnungen = [];
const warn = (m) => { warnungen.push(m); console.warn("⚠ " + m); };

const v = (z, k) => String(z[k] ?? "").trim();
const slugAus = (id, datum, titel) => {
  const s = (id || `${datum}-${titel}`).toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, "-").replace(/^-|-$/g, "");
  return /^[a-z0-9-]+$/.test(s) ? s : "e-" + Buffer.from(s).toString("hex").slice(0, 16);
};

function eintrag(z) {
  const id = v(z, "ID");
  const start = berlin(v(z, "Дата"), v(z, "Начало"));
  if (!start) return null;
  let ende = v(z, "Конец") ? berlin(v(z, "Дата"), v(z, "Конец")) : null;
  if (ende && ende <= start) ende = new Date(ende.getTime() + 864e5);
  const ganztags = !v(z, "Начало");

  const ru = v(z, "Название"), de = v(z, "Название (DE)"), en = v(z, "Название (EN)");
  const reg = v(z, "Регистрация").toLowerCase();
  const regLink = v(z, "Ссылка на регистрацию");
  const ort = v(z, "Место");
  const e = {
    id: id || "(ohne ID)",
    slug: slugAus(id, v(z, "Дата"), ru || de),
    titel: { ru: ru || de || en, de: de || ru || en, en: en || de || ru },
    anons: { ru: v(z, "Анонс"), de: v(z, "Анонс (DE)"), en: v(z, "Анонс (EN)") },
    bericht: { ru: v(z, "Итог (RU)"), de: v(z, "Итог (DE)"), en: v(z, "Итог (EN)") },
    regalien: { ru: v(z, "Ведущий (регалии)"), de: v(z, "Регалии (DE)"), en: v(z, "Регалии (EN)") },
    moderation: v(z, "Ведущий (имя)"),
    seite: v(z, "Ссылка на сайт"),
    bilder: Array.isArray(z._bilder) ? z._bilder : [],
    demoBild: v(z, "_demoBild"), demoGalerie: z._demoGalerie || [],
    typ: v(z, "Тип"),
    sprache: v(z, "Язык"),
    preis: v(z, "Стоимость"),
    projekte: v(z, "Проекты").split(/[,+]/).map((s) => s.trim()).filter(Boolean),
    ort,
    ortKurz: ort.split(/\s+[–-]\s+/)[0].trim(),
    adresse: v(z, "Адрес"),
    start, ende, ganztags,
    status: v(z, "Статус").toLowerCase(),
    plaetzeBegrenzt: !!v(z, "Лимит мест"), // nur der Hinweis, die Zahl wird nicht veröffentlicht
    anmeldung: {
      link: /^https?:\/\//.test(regLink) ? regLink : "",
      keine: reg === "нет",
    },
  };
  e.vorbei = (jetzt) => e.status.startsWith("проведен") || (e.ende || e.start) < jetzt;
  e.regOhneLink = reg && reg !== "нет" && !e.anmeldung.link ? v(z, "Регистрация") : "";
  return e;
}

function oeffentlich(z) {
  const pub = v(z, "Публичное").toLowerCase().startsWith("да");
  const st = v(z, "Статус").toLowerCase();
  return pub && (st.startsWith("подтвержд") || st.startsWith("проведен"));
}

function logosLaden() {
  const dir = path.join(ROOT, "logos");
  const res = {};
  if (!fs.existsSync(dir)) return res;
  for (const p of fs.readdirSync(dir)) {
    const pd = path.join(dir, p);
    if (!fs.statSync(pd).isDirectory()) continue;
    res[p] = fs.readdirSync(pd).filter((f) => /\.(png|svg|jpe?g|webp)$/i.test(f)).sort().map((f) => `/logos/${p}/${f}`);
  }
  return res;
}

function kopieren(von, nach) {
  if (!fs.existsSync(von)) return;
  fs.cpSync(von, nach, { recursive: true });
}

// ---------------- Ablauf ----------------
const zeilen = await registerLaden(process.env.DEMO_DATEI || path.join(ROOT, "fixtures", "demo.json"));
const projekte = JSON.parse(fs.readFileSync(path.join(ROOT, "projekte.json"), "utf8"));
const projektName = (c) => projekte[c] || c;

const bis = new Date(JETZT); bis.setMonth(bis.getMonth() + MONATE_VORAUS);
const alle = zeilen.filter(oeffentlich).map(eintrag).filter(Boolean)
  .filter((e) => e.start >= VERGANGEN_AB && e.start <= bis);

// doppelte Slugs vermeiden
const gesehen = new Map();
for (const e of alle) {
  const n = gesehen.get(e.slug) || 0;
  gesehen.set(e.slug, n + 1);
  if (n) e.slug += "-" + (n + 1);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// Hinweise für das Team nur zu kommenden Veranstaltungen (vergangene sind erledigt)
for (const e of alle) {
  const w = e.vorbei(JETZT) ? () => {} : warn;
  if (e.regOhneLink) w(`${e.id} (${e.titel.ru}): Registrierung „${e.regOhneLink}“, aber kein Link.`);
  if (e.demoBild) {
    e.fotos = { titel: { klein: e.demoBild, gross: e.demoBild }, vorher: [], nachher: e.demoGalerie.map((u) => ({ klein: u, gross: u })), logos: [] };
  } else {
    e.fotos = await fotosFuer(e, { cacheDir: CACHE, siteDir: OUT, warn: w });
  }
  const fehlend = ["de", "en"].filter((l) => !e.anons[l] && e.anons.ru).map((l) => l.toUpperCase());
  if (fehlend.length) w(`${e.id} (${e.titel.ru}): Ankündigung ${fehlend.join("/")} fehlt.`);
}

const kommend = alle.filter((e) => !e.vorbei(JETZT)).sort((a, b) => a.start - b.start);
const vergangen = alle.filter((e) => e.vorbei(JETZT)).sort((a, b) => b.start - a.start);
const logos = logosLaden();

fs.writeFileSync(path.join(OUT, "index.html"), weiche());
for (const lang of SPRACHEN) {
  fs.mkdirSync(path.join(OUT, lang), { recursive: true });
  fs.writeFileSync(path.join(OUT, lang, "index.html"),
    uebersicht({ lang, kommend, vergangen, projektName, aktualisiert: JETZT }));
  for (const e of alle) {
    const d = path.join(OUT, lang, e.slug);
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, "index.html"), veranstaltung({ e, lang, projektName, logos, jetzt: JETZT }));
    fs.writeFileSync(path.join(d, "termin.ics"), ics(e, lang));
  }
}

kopieren(path.join(ROOT, "assets"), path.join(OUT, "assets"));
kopieren(path.join(ROOT, "logos"), path.join(OUT, "logos"));
fs.copyFileSync(path.join(ROOT, "CNAME"), path.join(OUT, "CNAME"));

// events.json: nur öffentliche Felder (für Einbettungen)
fs.writeFileSync(path.join(OUT, "events.json"), JSON.stringify({
  aktualisiert: JETZT.toISOString(), projekte,
  termine: kommend.map((e) => ({
    id: e.slug, titel: e.titel, start: e.start.toISOString(), ende: e.ende?.toISOString() || null,
    ganztags: e.ganztags, ort: e.ort, ortKurz: e.ortKurz, adresse: e.adresse, projekte: e.projekte, typ: e.typ,
    url: Object.fromEntries(SPRACHEN.map((l) => [l, `${BASIS_URL}/${l}/${e.slug}/`])),
    bild: e.fotos.titel?.gross || null,
  })),
}, null, 1));

// sitemap
fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${SPRACHEN.flatMap((l) => [`/${l}/`, ...alle.map((e) => `/${l}/${e.slug}/`)]).map((u) => `<url><loc>${BASIS_URL}${u}</loc></url>`).join("\n")}
</urlset>
`);

console.log(`Fertig: ${kommend.length} kommende, ${vergangen.length} vergangene Veranstaltungen, ${warnungen.length} Hinweise.`);
if (process.env.GITHUB_STEP_SUMMARY && warnungen.length) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, "### Hinweise für das Team\n" + warnungen.map((w) => `- ${w}`).join("\n") + "\n");
}
