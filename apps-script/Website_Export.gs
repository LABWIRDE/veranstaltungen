/**
 * Website-Export für veranstaltungen.lab-wir.de
 * ---------------------------------------------
 * Liegt in der Tabelle „WIR Veranstaltungsregister“ (Erweiterungen → Apps Script).
 * Wird als Web-App veröffentlicht („Ausführen als: Ich“, „Zugriff: Jeder“).
 * Die Web-App-Adresse + Token ist geheim und liegt NUR als Secret REGISTER_URL bei GitHub
 * (wie bisher die geheime Kalender-Adresse KALENDER_ICS).
 *
 * Ausgegeben werden NUR:
 *  - Zeilen mit „Публичное“ = Да und „Статус“ = Подтверждено oder Проведено
 *  - NUR die Spalten aus OEFFENTLICHE_SPALTEN (nie Ответственный, Zahlen, Statistik, Hash/Key …)
 *  - Bilder aus den Ordnern dieser Veranstaltungen (Spalte „Папка“), nie andere Dateien
 *
 * Aufrufe:
 *  ?token=…&action=events          → JSON mit Veranstaltungen und Bildlisten
 *  ?token=…&action=bild&id=<Datei> → JSON {mime, data(base64)} eines erlaubten Bildes
 */

const BLATT = 'Register';
const OEFFENTLICHE_SPALTEN = [
  'ID', 'Название', 'Название (DE)', 'Название (EN)', 'Ссылка на сайт', 'Тип', 'Язык', 'Проекты',
  'Место', 'Адрес', 'Дата', 'Начало', 'Конец', 'Ведущий (имя)', 'Ведущий (регалии)',
  'Регалии (DE)', 'Регалии (EN)', 'Анонс', 'Анонс (DE)', 'Анонс (EN)',
  'Итог (RU)', 'Итог (DE)', 'Итог (EN)', 'Стоимость', 'Статус', 'Публичное',
  'Регистрация', 'Ссылка на регистрацию', 'Серия',
];
const BILD_MIME = /^image\/(jpeg|png|webp)$/;
const ORDNER_NACHHER = /^(фото|фото с мероприятия|fotos?|photos?|nachher|после)$/i;
const ORDNER_LOGOS = /^(логотипы|лого|logos?)$/i;
const LOGO_NAME = /(logo|лого)/i;
const MAX_BYTES = 20 * 1024 * 1024; // größere Bilder werden übersprungen

function doGet(e) {
  const p = (e && e.parameter) || {};
  const token = PropertiesService.getScriptProperties().getProperty('TOKEN');
  if (!token || p.token !== token) return json_({ fehler: 'nicht erlaubt' });
  if (p.action === 'events') return json_(veranstaltungen_());
  if (p.action === 'bild') return json_(bild_(p.id));
  return json_({ fehler: 'unbekannte Aktion' });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function veranstaltungen_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(BLATT);
  const werte = sh.getDataRange().getDisplayValues();
  const kopf = werte.shift().map(String);
  const idx = (k) => kopf.indexOf(k);
  const iPub = idx('Публичное'), iStatus = idx('Статус'), iOrdner = idx('Папка');

  const termine = [];
  const erlaubt = {};
  for (const z of werte) {
    const pub = String(z[iPub] || '').trim().toLowerCase();
    const st = String(z[iStatus] || '').trim().toLowerCase();
    if (!pub.startsWith('да')) continue;
    if (!(st.startsWith('подтвержд') || st.startsWith('проведен'))) continue;

    const t = {};
    for (const k of OEFFENTLICHE_SPALTEN) { const i = idx(k); if (i >= 0) t[k] = String(z[i] || '').trim(); }
    t._bilder = iOrdner >= 0 ? bilderAusOrdner_(String(z[iOrdner] || ''), erlaubt) : [];
    termine.push(t);
  }
  // Liste der erlaubten Bild-IDs für die Aktion „bild“ (6 Stunden)
  speichereErlaubt_(erlaubt);
  return { aktualisiert: new Date().toISOString(), termine };
}

function ordnerId_(url) {
  const m = url.match(/\/folders\/([\w-]{10,})/) || url.match(/[?&]id=([\w-]{10,})/);
  return m ? m[1] : null;
}

function bilderAusOrdner_(url, erlaubt) {
  const id = ordnerId_(url);
  if (!id) return [];
  const liste = [];
  const nimm = (f, art) => {
    if (!BILD_MIME.test(f.getMimeType()) || f.getSize() > MAX_BYTES) return;
    erlaubt[f.getId()] = 1;
    liste.push({ id: f.getId(), name: f.getName(), erstellt: f.getDateCreated().toISOString(), art });
  };
  try {
    const ordner = DriveApp.getFolderById(id);
    const dateien = ordner.getFiles();
    while (dateien.hasNext()) {
      const f = dateien.next();
      nimm(f, LOGO_NAME.test(f.getName()) ? 'logo' : 'foto');
    }
    const unter = ordner.getFolders();
    while (unter.hasNext()) {
      const u = unter.next();
      const name = u.getName().trim();
      const art = ORDNER_NACHHER.test(name) ? 'nachher' : ORDNER_LOGOS.test(name) ? 'logo' : null;
      if (!art) continue;
      const fs = u.getFiles();
      while (fs.hasNext()) nimm(fs.next(), art);
    }
  } catch (err) {
    liste.push({ fehler: 'Ordner nicht lesbar' });
  }
  return liste;
}

function speichereErlaubt_(erlaubt) {
  const ids = Object.keys(erlaubt);
  const cache = CacheService.getScriptCache();
  // Cache-Werte sind auf 100 KB begrenzt: in Stücke teilen
  const stuecke = [];
  for (let i = 0; i < ids.length; i += 2000) stuecke.push(ids.slice(i, i + 2000).join(','));
  const daten = { n: String(stuecke.length) };
  stuecke.forEach((s, i) => { daten['erlaubt_' + i] = s; });
  cache.putAll(daten, 6 * 3600);
}

function istErlaubt_(id) {
  const cache = CacheService.getScriptCache();
  const n = Number(cache.get('n') || 0);
  for (let i = 0; i < n; i++) {
    const s = cache.get('erlaubt_' + i) || '';
    if ((',' + s + ',').indexOf(',' + id + ',') >= 0) return true;
  }
  return false;
}

function bild_(id) {
  if (!id || !/^[\w-]{10,}$/.test(id)) return { fehler: 'ungültige ID' };
  if (!istErlaubt_(id)) {
    veranstaltungen_(); // Liste neu aufbauen (z. B. nach Ablauf des Caches)
    if (!istErlaubt_(id)) return { fehler: 'nicht erlaubt' };
  }
  const blob = DriveApp.getFileById(id).getBlob();
  return { mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
}

/** Adresse der veröffentlichten Web-App (Bereitstellung „Website-Export veranstaltungen.lab-wir.de“).
 *  In der Tabelle steht hier die echte /exec-Adresse; im öffentlichen Repository bewusst nicht. */
const WEBAPP_URL = 'https://script.google.com/macros/s/<ID der Bereitstellung>/exec';

/** Einmalig von Hand ausführen: erzeugt ein neues geheimes Token (das alte wird ungültig). */
function tokenErzeugen() {
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('TOKEN', token);
  githubZeileAnzeigen();
}

/** Zeigt im Protokoll die ganze Zeile für das GitHub-Secret REGISTER_URL (geheim halten!). */
function githubZeileAnzeigen() {
  const token = PropertiesService.getScriptProperties().getProperty('TOKEN');
  Logger.log('Diese ganze Zeile als GitHub-Secret REGISTER_URL eintragen (geheim halten!):');
  Logger.log(WEBAPP_URL + '?token=' + token);
}

/** Test ohne Token: zeigt, wie viele Veranstaltungen und Bilder der Export liefern würde. */
function exportTesten() {
  const d = veranstaltungen_();
  const bilder = d.termine.reduce((n, t) => n + t._bilder.filter((b) => b.id).length, 0);
  const fehler = d.termine.filter((t) => t._bilder.some((b) => b.fehler)).map((t) => t['ID']);
  Logger.log('Öffentliche Veranstaltungen: ' + d.termine.length + ', Bilder: ' + bilder);
  Logger.log('Spalten: ' + Object.keys(d.termine[0] || {}).join(', '));
  if (fehler.length) Logger.log('Ordner nicht lesbar bei: ' + fehler.join(', '));
}
