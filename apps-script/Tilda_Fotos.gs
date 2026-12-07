/**
 * Bilder von den Tilda-Seiten in die Veranstaltungsordner übernehmen (einmalige Hilfe).
 * ------------------------------------------------------------------------------------
 * Für jede öffentliche, nicht abgesagte Veranstaltung im Zeitraum TILDA_VON … TILDA_BIS
 * mit „Ссылка на сайт“ und „Папка“ werden die Bilder der Tilda-Seite übernommen:
 *  - Titelbild (og:image)            → „cover_tilda.<ext>“ im Ordner der Veranstaltung
 *  - weitere Fotos der Seite         → „anons_tilda_<Name>“ im Ordner (Ankündigung, kein Fotobericht);
 *                                      teilen sich mehrere Veranstaltungen eine Seite, nur in den ersten Ordner
 *  - Logos aus dem Partner-Block     → Unterordner „Логотипы“
 * Vorhandene Dateien mit gleichem Namen werden übersprungen. Es wird nichts gelöscht.
 *
 *  tildaFotosPruefen()   – nur anzeigen, was passieren würde (schreibt nichts)
 *  tildaFotosSpeichern() – Bilder wirklich speichern
 */

const TILDA_VON = new Date(2026, 10, 1);  // 01.11.26
const TILDA_BIS = new Date(2026, 11, 1);  // bis vor 01.12.26
const TILDA_AUSSCHLUSS = /noroot\.png$/i;  // Logo im Seitenkopf von lab-wir.de

function tildaFotosPruefen() { tildaFotos_(false); }
function tildaFotosSpeichern() { tildaFotos_(true); }

function tildaFotos_(speichern) {
  const sh = SpreadsheetApp.getActive().getSheetByName('Register');
  const werte = sh.getDataRange().getDisplayValues();
  const kopf = werte.shift().map(String);
  const i = (k) => kopf.indexOf(k);
  const seitenCache = {};
  const seiteBenutzt = {};
  const zeilen = [];
  const summe = { cover: 0, fotos: 0, logos: 0 };

  for (const z of werte) {
    const datum = datum_(z[i('Дата')]);
    if (!datum || datum < TILDA_VON || datum >= TILDA_BIS) continue;
    if (!String(z[i('Публичное')]).trim().toLowerCase().startsWith('да')) continue;
    if (String(z[i('Статус')]).trim().toLowerCase().startsWith('отмен')) continue;

    const id = z[i('ID')] || '(ohne ID)';
    const kopfzeile = z[i('Дата')] + ' ' + id + ' ' + String(z[i('Название')]).slice(0, 40) + ': ';
    const seite = String(z[i('Ссылка на сайт')] || '').trim();
    const ordnerId = ordnerId_(String(z[i('Папка')] || ''));
    if (!seite) { zeilen.push(kopfzeile + 'keine Tilda-Seite'); continue; }
    if (!ordnerId) { zeilen.push(kopfzeile + 'kein Ordner'); continue; }

    let ordner;
    try { ordner = DriveApp.getFolderById(ordnerId); }
    catch (e) { zeilen.push(kopfzeile + 'Ordner nicht lesbar'); continue; }

    if (!(seite in seitenCache)) seitenCache[seite] = tildaBilder_(seite);
    const b = seitenCache[seite];
    if (b.fehler) { zeilen.push(kopfzeile + b.fehler + ': ' + seite.replace('https://lab-wir.de/', '')); continue; }
    // Gleiche Seite für mehrere Veranstaltungen (z. B. Fest): Fotos nur in den ersten Ordner, sonst Titelbild + Logos
    const ersteVeranstaltung = !(seite in seiteBenutzt);
    if (ersteVeranstaltung) seiteBenutzt[seite] = id;

    const plan = [];
    if (b.cover) plan.push({ url: b.cover, name: 'cover_tilda.' + endung_(b.cover), ziel: 'ordner', art: 'cover' });
    if (ersteVeranstaltung) b.fotos.forEach((u) => plan.push({ url: u, name: 'anons_tilda_' + kurz_(u), ziel: 'ordner', art: 'fotos' }));
    b.logos.forEach((u) => plan.push({ url: u, name: dateiname_(u), ziel: 'logos', art: 'logos' }));

    let logoOrdner = null;
    const zaehler = { cover: 0, fotos: 0, logos: 0, vorhanden: 0 };
    for (const p of plan) {
      let zielOrdner = ordner;
      if (p.ziel === 'logos') {
        logoOrdner = logoOrdner || unterordner_(ordner, 'Логотипы', speichern);
        zielOrdner = logoOrdner;
      }
      if (zielOrdner && zielOrdner.getFilesByName(p.name).hasNext()) { zaehler.vorhanden++; continue; }
      if (speichern) {
        try {
          zielOrdner.createFile(UrlFetchApp.fetch(p.url).getBlob().setName(p.name));
        } catch (e) { zeilen.push(kopfzeile + 'Fehler bei ' + p.name + ': ' + e.message); continue; }
      }
      zaehler[p.art]++; summe[p.art]++;
    }
    zeilen.push(kopfzeile + (speichern ? '' : 'würde: ') + 'Titelbild ' + zaehler.cover + ', Fotos ' + zaehler.fotos +
      ', Logos ' + zaehler.logos + (zaehler.vorhanden ? ', schon vorhanden ' + zaehler.vorhanden : '') +
      ' | ' + seite.replace('https://lab-wir.de/', '') + (ersteVeranstaltung ? '' : ' (Fotos schon bei ' + seiteBenutzt[seite] + ')') +
      (b.logos.length ? ' | Logos: ' + b.logos.map(dateiname_).join(', ') : '') +
      (b.fotos.length ? ' | Fotos: ' + b.fotos.map(dateiname_).join(', ') : ''));
  }
  Logger.log((speichern ? 'GESPEICHERT' : 'PROBELAUF (nichts gespeichert)') + ': Titelbilder ' + summe.cover +
    ', Fotos ' + summe.fotos + ', Logos ' + summe.logos);
  zeilen.forEach((z) => Logger.log(z));
}

/** Liest die Bilder einer Tilda-Seite blockweise:
 *  Titelbild = og:image; Logos = Bilder im Partner-Block (Tilda-Blocktyp 594);
 *  Fotos = alle übrigen Bilder in Inhaltsblöcken (Kopfbild-Block 396 = Titelbild, wird übersprungen). */
function tildaBilder_(seite) {
  let html = null;
  for (let versuch = 0; versuch < 3 && html === null; versuch++) {
    try {
      const res = UrlFetchApp.fetch(seite, { muteHttpExceptions: true, followRedirects: true });
      if (res.getResponseCode() === 404) return { fehler: 'Seite nicht gefunden (404)' };
      if (res.getResponseCode() === 200) html = res.getContentText();
    } catch (e) { /* neuer Versuch */ }
    if (html === null) Utilities.sleep(2000);
  }
  if (html === null) return { fehler: 'Seite nicht abrufbar' };

  const og = (html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i) || [])[1] || null;
  const ogName = og ? dateiname_(og) : '';
  const fotos = [], logos = [], gesehen = {};
  const bloecke = html.split(/<div id="rec\d+"/).slice(1);
  for (const b of bloecke) {
    const typ = (b.match(/data-record-type="(\d+)"/) || [])[1];
    if (typ === '396') continue;
    const bilder = b.match(/data-original="(https:\/\/static\.tildacdn\.com\/[^"]+?\.(?:jpe?g|png|webp))"/gi) || [];
    for (const roh of bilder) {
      const u = roh.replace(/^data-original="/, '').replace(/"$/, '');
      const name = dateiname_(u);
      if (gesehen[u] || TILDA_AUSSCHLUSS.test(u) || name === ogName) continue;
      gesehen[u] = 1;
      (typ === '594' ? logos : fotos).push(u);
    }
  }
  return { cover: og, fotos, logos };
}

function unterordner_(ordner, name, anlegen) {
  const it = ordner.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return anlegen ? ordner.createFolder(name) : null;
}

/** Dateiname mit kurzem Tilda-Ordnerkürzel, damit gleichnamige Bilder (z. B. „_.png“) nicht kollidieren. */
function kurz_(u) { const teile = String(u).split('?')[0].split('/'); return teile[teile.length - 2].slice(4, 8) + '_' + dateiname_(u); }
function dateiname_(u) { return decodeURIComponent(String(u).split('?')[0].split('/').pop()); }
function endung_(u) { return ((dateiname_(u).match(/\.(jpe?g|png|webp)$/i) || [, 'jpg'])[1]).toLowerCase(); }

function datum_(s) {
  const m = String(s || '').trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/);
  if (!m) return null;
  const y = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]);
  return new Date(y, Number(m[2]) - 1, Number(m[1]));
}
