# Unterbau: Logik, Speicher, Build

## Aufbau

- `src/core/content.ts`: `lessons`, liest über `lesson-files.ts`
- `src/core/exercises.ts`, `options.ts`: Übungen und Regeln gegen doppelt richtige Optionen
- `src/core/session.ts`: `startSession`, `submitAnswer`
- `src/core/resume.ts`: `resumeSession(lesson, saved)`, Ergebnis `SessionState` oder `null`, wirft nie
- `src/core/path.ts`, `store.ts`, `i18n.ts`: siehe `interfaces.md`
- `src/locales/index.ts`: exportiert `messages[locale][bereich][name]`
- `scripts/`: Build, Server, Testläufe

## Benutzung

- `npm test`: Typen, Inhalte (falls `scripts/check-content.mjs` existiert), Sprachschlüssel, Unittests
- `npm run build`, `npm run build:single`, `npm run serve` (Port über `PORT`, Standard 8080)
- `npm run test:e2e`: baut beide Ziele neu, dann Playwright
- Werkzeuge: `node_modules`, sonst `TOOLS_DIR` (Ordner mit den Paketen), sonst `/opt/npm-tools/node_modules`
- Ablauf in der Oberfläche:
  - `getSession` → `resumeSession`; bei `null` `clearSession` und `startSession`
  - nach jeder Antwort `saveSession`
  - bei `finished`: `completeLesson`, dann `clearSession`
  - `locale === null`: `setLocale(detectLocale(navigator.languages))`

## Übungen

- Reihenfolge: Erkennen, Paare, Produzieren, Sätze bauen
- Etwa 12 je Lektion, höchstens 4 Satzübungen, 1 oder 2 Paarübungen
- Jedes Wort und Zeichen kommt vor; nicht jeder Satz
- Wortablenker: in Laotisch, Umschrift und Bedeutung (de, ja) verschieden
- Zeichenablenker: in Laotisch und Laut verschieden, gleiche Art bevorzugt
- Satzablenker: höchstens 2, nicht aus der Gegenform des Satzes und nie aus `blockedDistractors`
- `conflictsWith`: wirkt in beide Richtungen, bei Auswahl und Paaren, auch zwischen zwei Ablenkern
- `alternatives` zählen als richtig; `submitAnswer` meldet den Unterschied nicht, die Oberfläche vergleicht mit `solution`
- Gespeicherte Sitzungen, die neuen Sperren oder Alternativen widersprechen, werden nicht fortgesetzt

## Stolperfallen

- Auswählen braucht mindestens 2 gültige Ablenker, sonst entfällt die Frage und das Wort oder Zeichen kommt ggf. nicht vor
- `letter-to-sound`, `sound-to-letter`: der Laut steht im Feld `romanization` und ist auch bei ausgeblendeter Umschrift zu zeigen
- `pairs`: Zuordnung über `id`; `text` ist `Localized`
- `submitAnswer` wirft bei unbekannter Option, unbekanntem oder doppeltem Baustein
- `lesson-files.ts` ist die Node-Fassung; der Build ersetzt sie durch JSON-Importe. Neuer Dateiname oder Ort: `scripts/build.mjs` anpassen
- `src/index.html` muss genau `<link rel="stylesheet" href="./styles.css">` und `<script src="./main.js"></script>` enthalten, das Skript am Ende von `body`
- CSS `url()`: Pfad relativ zu `public/`, z. B. `./fonts/NotoSansLao.ttf`
- Einzeldatei: nur CSS-`url()` und Icon-Links werden eingebettet; TypeScript darf keine Dateien aus `public/` nachladen
- Service Worker: `src/sw.ts` anlegen, wird dann zu `dist/sw.js`
  - Konstanten `__PRECACHE_FILES__`, `__BUILD_VERSION__`
  - nur registrieren, wenn `__SINGLE_FILE__` falsch ist
  - die Typprüfung nutzt die DOM-Bibliothek; Worker-Typen lokal deklarieren
- Manifest und Icons gehören nach `public/`
- Speicher: fällt die Datenbank später aus, geht es im RAM weiter (`persistent` wird `false`); noch nicht gelesene Sitzungen fehlen dann
- Ungültige Einträge im Fortschritt werden übersprungen, nicht gelöscht
- Sitzungen liegen als `{ revision, state }` in der Datenbank. Jeder Schreibvorgang erhöht `revision`, auch `clearSession` (dann `state: null`)
- Hat ein anderer Tab inzwischen geschrieben, verwirft `saveSession` den älteren Stand ohne Fehler. Vor dem Speichern daher `getSession` aufrufen
- `completedAt` ist der Zeitpunkt des letzten Abschlusses
- Sprache: der erste Eintrag mit `de` oder `ja` in `navigator.languages` gewinnt
