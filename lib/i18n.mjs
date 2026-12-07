// Oberflächentexte und Übersetzungen der Werte aus dem Register (DE / RU / EN).

export const SPRACHEN = ["de", "ru", "en"];

export const T = {
  de: {
    titel: "Veranstaltungen", untertitel: "WIR.DE Aktive Nachbarn · Berlin-Lichtenberg",
    alle: "Alle", projekt: "Projekt", ort: "Ort", typ: "Format",
    kommend: "Demnächst", vergangen: "Vergangene Veranstaltungen",
    leer: "Zurzeit keine Termine für diese Auswahl.",
    anmeldung: "Anmeldung", begrenzt: "Die Plätze sind begrenzt!", ohneAnmeldung: "Ohne Anmeldung",
    wann: "Wann", wo: "Adresse", sprache: "Veranstaltungssprache", preis: "Eintritt", format: "Format",
    karte: "Auf der Karte zeigen", kalender: "In den Kalender eintragen",
    moderation: "Moderation", fotos: "Fotos", fotobericht: "Fotos",
    vorbei: "Diese Veranstaltung hat bereits stattgefunden.",
    zurueck: "Alle Veranstaltungen", mehr: "Mehr erfahren",
    textIn: { ru: "Text auf Russisch – die Übersetzung folgt.", de: "Text auf Deutsch – die Übersetzung folgt.", en: "Text auf Englisch – die Übersetzung folgt." },
    fotoFolgt: "Foto folgt",
    stand: "Stand", uhr: " Uhr", partner: "Partner und Förderer",
    datenschutz: "Datenschutz", impressum: "Impressum", locale: "de-DE",
  },
  ru: {
    titel: "Мероприятия", untertitel: "WIR.DE Aktive Nachbarn · Берлин-Лихтенберг",
    alle: "Все", projekt: "Проект", ort: "Место", typ: "Формат",
    kommend: "Скоро", vergangen: "Прошедшие мероприятия",
    leer: "Сейчас мероприятий по этому выбору нет.",
    anmeldung: "Регистрация", begrenzt: "Количество мест ограничено!", ohneAnmeldung: "Без регистрации",
    wann: "Когда", wo: "Адрес", sprache: "Язык мероприятия", preis: "Стоимость", format: "Формат",
    karte: "Показать на карте", kalender: "Добавить в календарь",
    moderation: "Ведущий", fotos: "Фото", fotobericht: "Фото",
    vorbei: "Это мероприятие уже прошло.",
    zurueck: "Все мероприятия", mehr: "Подробнее",
    textIn: { ru: "Текст на русском — перевод готовится.", de: "Текст на немецком — перевод готовится.", en: "Текст на английском — перевод готовится." },
    fotoFolgt: "Фото скоро появится",
    stand: "Обновлено", uhr: "", partner: "Партнёры и спонсоры",
    datenschutz: "Datenschutz", impressum: "Impressum", locale: "ru-RU",
  },
  en: {
    titel: "Events", untertitel: "WIR.DE Active Neighbours · Berlin-Lichtenberg",
    alle: "All", projekt: "Project", ort: "Place", typ: "Format",
    kommend: "Upcoming", vergangen: "Past events",
    leer: "No events for this selection right now.",
    anmeldung: "Register", begrenzt: "Places are limited!", ohneAnmeldung: "No registration needed",
    wann: "When", wo: "Address", sprache: "Event language", preis: "Admission", format: "Format",
    karte: "Show on map", kalender: "Add to calendar",
    moderation: "Host", fotos: "Photos", fotobericht: "Photos",
    vorbei: "This event has already taken place.",
    zurueck: "All events", mehr: "Read more",
    textIn: { ru: "Text in Russian – translation coming soon.", de: "Text in German – translation coming soon.", en: "Text in English – translation coming soon." },
    fotoFolgt: "Photo coming soon",
    stand: "Updated", uhr: "", partner: "Partners and funders",
    datenschutz: "Privacy", impressum: "Imprint", locale: "en-GB",
  },
};

// Werte der Spalte „Тип"
const TYP = {
  "Встреча": { de: "Treffen", en: "Meetup" },
  "Спорт": { de: "Sport", en: "Sport" },
  "Воркшоп": { de: "Workshop", en: "Workshop" },
  "Другое": { de: "Sonstiges", en: "Other" },
  "Фестиваль": { de: "Festival", en: "Festival" },
  "Лекция": { de: "Vortrag", en: "Talk" },
  "Баркемп": { de: "Barcamp", en: "Barcamp" },
  "Дебаты": { de: "Debatte", en: "Debate" },
  "Концерт": { de: "Konzert", en: "Concert" },
};
export const typName = (v, lang) => (lang === "ru" ? v : TYP[v]?.[lang] || v);

// Werte der Spalte „Язык" (mehrere mit Komma)
const SPR = {
  "русский": { ru: "русский", de: "Russisch", en: "Russian" },
  "немецкий": { ru: "немецкий", de: "Deutsch", en: "German" },
  "английский": { ru: "английский", de: "Englisch", en: "English" },
  "украинский": { ru: "украинский", de: "Ukrainisch", en: "Ukrainian" },
};
export function sprachenName(v, lang) {
  if (!v) return "";
  return v.split(",").map((s) => s.trim()).filter(Boolean)
    .map((s) => SPR[s.toLowerCase()]?.[lang] || s).join(", ");
}

// Spalte „Стоимость": „бесплатно" wird übersetzt, Beträge bleiben
export function preisName(v, lang) {
  if (!v) return "";
  if (/^(бесплатно|kostenlos|frei|free|0\s*€?)$/i.test(v.trim()))
    return { ru: "бесплатно", de: "kostenlos", en: "free" }[lang];
  return v;
}
