# Veranstaltungen – WIR.DE

Öffentliche Veranstaltungsseite unter **https://veranstaltungen.lab-wir.de** (DE / RU / EN).

## So funktioniert es
- Quelle ist das Blatt **Register** der Tabelle „WIR Veranstaltungsregister“ (Shared Drive „02 Projekte & Verwaltung“). In der Tabelle läuft der Website-Export (`apps-script/Website_Export.gs`, als Web-App veröffentlicht). Er gibt nur öffentliche Zeilen und Spalten und die Bilder aus den Veranstaltungsordnern aus. Seine geheime Adresse (mit Token) liegt als Secret `REGISTER_URL` im Repository – wie früher die Kalender-Adresse `KALENDER_ICS`. Nie in Dateien eintragen!
- Die GitHub Action `.github/workflows/deploy.yml` baut die Seite stündlich neu (und bei jedem Push / per Hand).
- Angezeigt werden nur Zeilen mit `Публичное = Да` **und** `Статус = Подтверждено` oder `Проведено`. Abgesagte nie.
- Verwendet werden nur diese Spalten: ID, Название, Название (DE), Название (EN), Ссылка на сайт, Папка, Тип, Язык, Проекты, Место, Адрес, Дата, Начало, Конец, Ведущий (имя), Ведущий (регалии), Регалии (DE), Регалии (EN), Анонс, Анонс (DE), Анонс (EN), Итог (RU), Итог (DE), Итог (EN), Стоимость, Статус, Публичное, Регистрация, Ссылка на регистрацию, Лимит мест (nur als Hinweis „Plätze begrenzt“, die Zahl wird nicht veröffentlicht). Alle anderen Spalten (Ответственный, Statistik, Donaten …) gibt der Website-Export nie aus.

## Fotos (Ordner aus Spalte „Папка“)
- Bilder, die **vor** Beginn hochgeladen wurden → Ankündigung, Titelbild = Datei mit „cover“ im Namen, sonst die erste nach Name.
- Bilder, die **nach** Beginn hochgeladen wurden (oder im Unterordner „Фото“) → Fotos von der Veranstaltung.
- Ausnahme: „cover“ oder „anons“ im Dateinamen → immer Ankündigung (z. B. nachträglich von Tilda übernommene Bilder).
- Partnerlogos: Dateien mit „logo“/„лого“ im Namen oder Unterordner „Логотипы“/„Logos“.
- Ohne Bilder: Titelbild der Tilda-Seite (Spalte „Ссылка на сайт“).
- Projektlogos: `logos/<Projektkürzel>/` in diesem Repository (z. B. `logos/FF26/bpb.png`).

## Adressen
- `/de/`, `/ru/`, `/en/` – Übersicht; `/de/rl26-308/` – eine Veranstaltung.
- Filter kombinierbar, z. B. nur KultSchule im Projekt FF26: `https://veranstaltungen.lab-wir.de/?projekt=FF26&ort=KultSchule`
- Zum Einbetten in Tilda ohne Kopf/Fuß: `…/?embed=1&projekt=FF26`

## Lokal testen
`npm install && node build.mjs` – ohne `REGISTER_URL` werden die Demo-Daten aus `fixtures/demo.json` verwendet; Ergebnis in `_site/`.
Projektnamen für die Filter stehen in `projekte.json`.
