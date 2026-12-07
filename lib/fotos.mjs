// Fotos je Veranstaltung aus ihrem Drive-Ordner (Spalte „Папка“), geliefert vom Website-Export.
// Regel (abgestimmt 07.12.26): alles liegt im Ordner der Veranstaltung.
//  - Bilder, die VOR Beginn hochgeladen wurden = Ankündigung (Titelbild: Name enthält „cover“, sonst erstes nach Name)
//  - Bilder, die NACH Beginn hochgeladen wurden = Fotos von der Veranstaltung (Galerie)
//    Ausnahme: „cover“ oder „anons“ im Dateinamen = immer Ankündigung
//  - Unterordner „Фото“/„Fotos“ = ebenfalls Fotos von der Veranstaltung
//  - Partnerlogos: Unterordner „Логотипы“/„Logos“ oder Dateien mit „logo“/„лого“ im Namen
// Ersatz ohne Fotos: og:image der Tilda-Seite (Spalte „Ссылка на сайт“).

import fs from "node:fs";
import path from "node:path";
import { exportAbrufen } from "./quelle.mjs";

const MAX_GALERIE = 24;
const BREITEN = [800, 1600];

let sharp = null;
async function sharpLaden() {
  if (sharp === null) {
    try { sharp = (await import("sharp")).default; } catch { sharp = false; }
  }
  return sharp;
}

async function bildVerarbeiten(datei, cacheDir, outDir, webPfad, alsLogo = false) {
  const breiten = alsLogo ? [400] : BREITEN;
  const schluessel = (datei.id + "-" + datei.erstellt).replace(/[^\w-]/g, "").slice(-40);
  const namen = breiten.map((w) => `${schluessel}-${w}.${alsLogo ? "png" : "webp"}`);
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.mkdirSync(outDir, { recursive: true });
  if (!namen.every((n) => fs.existsSync(path.join(cacheDir, n)))) {
    const s = await sharpLaden();
    if (!s) throw new Error("sharp fehlt");
    const { data } = await exportAbrufen("bild", "&id=" + encodeURIComponent(datei.id));
    const roh = Buffer.from(data, "base64");
    for (const [i, w] of breiten.entries()) {
      const bild = s(roh).rotate().resize({ width: w, withoutEnlargement: true });
      await (alsLogo ? bild.png() : bild.webp({ quality: 78 })).toFile(path.join(cacheDir, namen[i]));
    }
  }
  for (const n of namen) fs.copyFileSync(path.join(cacheDir, n), path.join(outDir, n));
  return { klein: `${webPfad}/${namen[0]}`, gross: `${webPfad}/${namen[namen.length - 1]}` };
}

async function ogBild(seite) {
  if (!seite || !/^https?:\/\//.test(seite)) return null;
  try {
    const html = await (await fetch(seite, { signal: AbortSignal.timeout(10000) })).text();
    const m = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i);
    return m ? m[1] : null;
  } catch { return null; }
}

const ogCache = new Map();

// Liefert { titel: {klein,gross}|null, vorher: [...], nachher: [...], logos: [...] }
export async function fotosFuer(e, { cacheDir, siteDir, warn }) {
  const ergebnis = { titel: null, vorher: [], nachher: [], logos: [] };
  const bilder = e.bilder || [];
  if (bilder.some((b) => b.fehler)) warn(`${e.id}: Fotoordner nicht lesbar.`);

  const ok = bilder.filter((b) => b.id);
  // „cover“/„anons“ im Namen = immer Ankündigung (auch wenn nachträglich hochgeladen, z. B. von Tilda übernommen)
  const anons = (b) => /(cover|anons)/i.test(b.name);
  const nachBeginn = (b) => !anons(b) && new Date(b.erstellt) >= e.start;
  const logos = ok.filter((b) => b.art === "logo");
  const vorher = ok.filter((b) => b.art === "foto" && !nachBeginn(b))
    .sort((a, b) => (/cover/i.test(b.name) - /cover/i.test(a.name)) || a.name.localeCompare(b.name));
  const nachher = ok.filter((b) => b.art === "nachher" || (b.art === "foto" && nachBeginn(b)))
    .sort((a, b) => a.name.localeCompare(b.name)).slice(0, MAX_GALERIE);

  const web = `/img/${e.slug}`;
  const out = path.join(siteDir, "img", e.slug);
  const sicher = async (b, logo) => {
    try { return await bildVerarbeiten(b, cacheDir, out, web, logo); }
    catch (err) { warn(`${e.id}: Bild „${b.name}“ nicht verarbeitet (${err.message}).`); return null; }
  };
  for (const b of vorher.slice(0, 6)) { const r = await sicher(b); if (r) ergebnis.vorher.push(r); }
  for (const b of nachher) { const r = await sicher(b); if (r) ergebnis.nachher.push(r); }
  for (const b of logos.slice(0, 12)) { const r = await sicher(b, true); if (r) ergebnis.logos.push(r.klein); }

  ergebnis.titel = ergebnis.vorher[0] || null;
  if (!ergebnis.titel && e.seite) {
    const basis = e.seite.replace(/\/(ru|de|en|eng)\/?$/, "");
    if (!ogCache.has(basis)) ogCache.set(basis, await ogBild(e.seite));
    const og = ogCache.get(basis);
    if (og) ergebnis.titel = { klein: og, gross: og };
  }
  if (!ergebnis.titel) warn(`${e.id}: kein Foto (Ordner leer/fehlt, Tilda-Seite ohne Bild).`);
  return ergebnis;
}
