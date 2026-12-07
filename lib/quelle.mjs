// Liest das Blatt „Register" der Tabelle „WIR Veranstaltungsregister".
// Zugang über einen Google-Dienstkonto-Schlüssel (Secret GOOGLE_SA_KEY, nur Leserechte).
// Ohne Schlüssel: Demo-Daten aus fixtures/demo.json.

import fs from "node:fs";
import { GoogleAuth } from "google-auth-library";

const SCOPES = [
  "https://www.googleapis.com/auth/spreadsheets.readonly",
  "https://www.googleapis.com/auth/drive.readonly",
];

let client = null;
export async function googleClient() {
  if (client !== null) return client;
  const key = process.env.GOOGLE_SA_KEY;
  if (!key) return (client = false);
  const auth = new GoogleAuth({ credentials: JSON.parse(key), scopes: SCOPES });
  client = await auth.getClient();
  return client;
}

export async function registerLaden(demoDatei) {
  const c = await googleClient();
  const sheetId = process.env.REGISTER_SHEET_ID;
  if (!c || !sheetId) {
    // In GitHub Actions nie mit Demo-Daten veröffentlichen: lieber Abbruch, die alte Seite bleibt online.
    if (process.env.GITHUB_ACTIONS) throw new Error("Secrets GOOGLE_SA_KEY / REGISTER_SHEET_ID fehlen – Build abgebrochen, die bisherige Seite bleibt online.");
    console.warn("HINWEIS: GOOGLE_SA_KEY oder REGISTER_SHEET_ID fehlt – Demo-Daten werden verwendet.");
    return JSON.parse(fs.readFileSync(demoDatei, "utf8"));
  }
  const blatt = process.env.REGISTER_SHEET_NAME || "Register";
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(blatt)}?valueRenderOption=FORMATTED_VALUE`;
  const res = await c.request({ url });
  const [kopf, ...zeilen] = res.data.values || [];
  return zeilen
    .filter((z) => z.some((v) => String(v).trim()))
    .map((z) => Object.fromEntries(kopf.map((k, i) => [String(k).trim(), String(z[i] ?? "").trim()])));
}
