// Fotos je Veranstaltung aus ihrem Drive-Ordner (Spalte „Папка").
// Regel (abgestimmt 07.12.26): alles liegt im Ordner der Veranstaltung.
//  - Bilder, die VOR Beginn hochgeladen wurden = Ankündigung (Titelbild: Name enthält „cover", sonst erstes nach Name)
//  - Bilder, die NACH Beginn hochgeladen wurden = Fotos von der Veranstaltung (Galerie)
//  - optional Unterordner „Фото"/„Fotos" = ebenfalls Fotos von der Veranstaltung
//  - Partnerlogos: Unterordner „Логотипы"/„Logos" oder Dateien mit „logo"/„лого" im Namen
// Ersatz ohne Fotos: og:image der Tilda-Seite (Spalte „Ссылка на сайт").

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { googleClient } from "./quelle.mjs";

const BILD = /^image\/(jpeg|png|webp)$/;
const NACHHER = /^(фото|фото с мероприятия|fotos?|photos?|nachher|после)$/i;
const LOGOS = /^(логотипы|лого|logos?)$/i;
const LOGO_NAME = /(logo|лого)/i;
const MAX_GALERIE = 24;
const BREITEN = [800, 1600];

let sharp = null;
async function sharpLaden() {
  if (sharp === null) {
    try { sharp = (await import("sharp")).default; } catch { sharp = false; }
  }
  return sharp;
}

export function ordnerId(url) {
  const m = String(url || "").match(/\/folders\/([\w-]{10,})/) || String(url || "").match(/[?&]id=([\w-]{10,})/);
  return m ? m[1] : null;
}

async function liste(c, parent) {
  const q = encodeURIComponent(`'${parent}' in parents and trashed = false`);
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=name&pageSize=200` +
    `&fields=files(id,name,mimeType,modifiedTime,createdTime)&supportsAllDrives=true&includeItemsFromAllDrives=true`;
  return (await c.request({ url })).data.files || [];
}

async function bildVerarbeiten(c, datei, cacheDir, outDir, webPfad, alsLogo = false) {
  const s = await sharpLaden();
  const schluessel = crypto.createHash("sha1").update(datei.id + datei.modifiedTime).digest("hex").slice(0, 12);
  const breiten = alsLogo ? [400] : BREITEN;
  const namen = breiten.map((w) => `${schluessel}-${w}.${alsLogo ? "png" : "webp"}`);
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.mkdirSync(outDir, { recursive: true });
  if (!namen.every((n) => fs.existsSync(path.join(cacheDir, n)))) {
    const res = await c.request({
      url: `https://www.googleapis.com/drive/v3/files/${datei.id}?alt=media&supportsAllDrives=true`,
      responseType: "arraybuffer",
    });
    const roh = Buffer.from(res.data);
    if (!s) throw new Error("sharp fehlt");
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
  const c = await googleClient();
  const id = ordnerId(e.ordner);

  if (c && id) {
    try {
      const inhalt = await liste(c, id);
      const ordner = (re) => inhalt.find((f) => f.mimeType === "application/vnd.google-apps.folder" && re.test(f.name.trim()));
      const bilder = inhalt.filter((f) => BILD.test(f.mimeType));
      const logoDateien = bilder.filter((f) => LOGO_NAME.test(f.name));
      const fotos = bilder.filter((f) => !LOGO_NAME.test(f.name));
      const nachBeginn = (f) => new Date(f.createdTime || f.modifiedTime) >= e.start;
      const vorher = fotos.filter((f) => !nachBeginn(f))
        .sort((a, b) => (/cover/i.test(b.name) - /cover/i.test(a.name)) || a.name.localeCompare(b.name));
      let danach = fotos.filter(nachBeginn);
      const unterFotos = ordner(NACHHER);
      if (unterFotos) danach = danach.concat((await liste(c, unterFotos.id)).filter((f) => BILD.test(f.mimeType)));
      const unterLogos = ordner(LOGOS);
      const logos = logoDateien.concat(unterLogos ? (await liste(c, unterLogos.id)).filter((f) => BILD.test(f.mimeType)) : []);
      const web = `/img/${e.slug}`;
      const out = path.join(siteDir, "img", e.slug);
      for (const f of vorher.slice(0, 6)) ergebnis.vorher.push(await bildVerarbeiten(c, f, cacheDir, out, web));
      for (const f of danach.slice(0, MAX_GALERIE)) ergebnis.nachher.push(await bildVerarbeiten(c, f, cacheDir, out, web));
      for (const f of logos.slice(0, 12)) ergebnis.logos.push((await bildVerarbeiten(c, f, cacheDir, out, web, true)).klein);
    } catch (err) {
      warn(`${e.id}: Fotoordner nicht lesbar (${err.message}) – ist das Dienstkonto als Betrachter eingetragen?`);
    }
  }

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
