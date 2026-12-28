# Schnittstellen

Typen: `src/core/types.ts`. Nur die Leitung ändert diese Datei und die Typen.

## Inhalte

- `content/lessons/lesson-01.json`, `lesson-02.json`: je ein Objekt vom Typ `Lesson`
- Alle Texte in `Localized` haben nicht leere Werte für `de` und `ja`
- Je Lektion hat jedes Wort und jedes Zeichen mindestens 2 andere mit anderem Laotisch und anderer Bedeutung (de und ja) bzw. anderem Laut
- `Sentence.alternatives`: weitere richtige Antworten, nur aus eigenen Bausteinen, z. B. ohne Pronomen. `blockedDistractors`: Bausteine, die eine weitere vertretbare Antwort ermöglichen würden
- `Word.conflictsWith`: Wörter, die nie gemeinsam in einer Aufgabe stehen, wirkt in beide Richtungen
- IDs sind über alle Lektionen eindeutig und bleiben für immer gleich, der Fortschritt hängt daran
- Umschriftregeln stehen in `docs/technical/romanization.md`
- `scripts/check-content.mjs` prüft alle Lektionen, Exit-Code 1 bei Fehlern

## Kernlogik (`src/core/`)

- `content.ts`: `lessons: Lesson[]`, nach `order` sortiert
- `exercises.ts`: `createExercises(lesson: Lesson, random?: () => number): Exercise[]`, etwa 12, alle drei Arten
- `session.ts`:
  - `startSession(lesson, random?): SessionState`
  - `submitAnswer(state, answer): { state: SessionState; correct: boolean; solution: Exercise }`
  - Rein, verändert den Eingang nicht. Falsches wandert ans Ende der Warteschlange. `pairs` gilt immer als gelöst, Fehler zählen mit
  - Unpassende Antwortart oder beendete Sitzung: `Error`
- `build` ist richtig, wenn die Antwort `solution` oder einer der `alternatives` entspricht
- `resume.ts`: `resumeSession(lesson, saved: unknown): SessionState | null`, nach `getSession` aufrufen, bei `null` neu starten
- `path.ts`: `recommendedLessonId(lessons, progress): string | null`, erste nicht abgeschlossene Lektion
- Bei `letter-to-sound` und `sound-to-letter` steht der Laut in `romanization` und bleibt auch bei ausgeblendeter Umschrift sichtbar
- `store.ts`: `openStore(): Promise<Store>`. IndexedDB, bei Fehler oder Sperre Speicher im RAM. Wirft beim Öffnen nie
- `saveSession` verwirft veraltete Stände ohne Fehler, vorher `getSession` aufrufen
- Voreinstellungen: `locale: null`, `showRomanization: true`

## Sprache (`src/core/i18n.ts`)

- `detectLocale(languages: readonly string[]): Locale`, Japanisch bei `ja*`, sonst Deutsch
- `setLocale(locale)`, `getLocale()`
- `t(key: string, params?: Record<string, string | number>): string`, Schlüssel `bereich.name`, Platzhalter `{name}`
- `localize(text: Localized): string`
- Texte: `src/locales/<de|ja>/<bereich>.json`, flache Objekte. Fehlt ein Schlüssel in Japanisch, gilt Deutsch, sonst der Schlüssel selbst
- `src/locales/index.ts` bündelt die Bereiche, gehört der Oberfläche, Form `messages[locale][bereich][name]`

## Befehle

- `npm run build`: fertige App nach `dist/`, alle Pfade relativ (GitHub Pages liegt unter `/Pasa-Lao/`)
- `npm run build:single`: `dist-single/pasa-lao.html`, eine Datei mit allem, auch Schriftart, ohne Service Worker
- `npm run serve`: `dist/` lokal ausliefern
- `npm run deploy`: baut die App und pusht `dist/` auf den Branch `gh-pages`, nur durch die Leitung
- `npm test`: Typprüfung, Inhaltsprüfung, Schlüsselvergleich der Sprachen, Unittests
- `npm run test:e2e`: Playwright gegen `dist/`
- Einstieg der App: `src/ui/main.ts`, Vorlage `src/index.html`, Stile `src/ui/styles.css`
