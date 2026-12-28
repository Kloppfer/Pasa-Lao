# Oberfläche

## Aufbau

- `src/ui/main.ts`: Start, Routen, Wechsel der Ansichten, Hauptnavigation, Hinweis auf neue Version
- `src/ui/app.ts`: `App` (was Ansichten brauchen) und `View` (Titel, Inhalt, Bereich)
- `src/ui/views/`: `path`, `lesson` (Einführung), `practice` (Übungen), `done` (Abschluss), `settings`
- `src/ui/exercises/`: `choice`, `pairs`, `build`; jede meldet ihre Antwort einmal über `answer(...)`
- `src/ui/parts.ts`: gemeinsame Bausteine; `dom.ts`: `h()`, `rich()`, `lao()`, Symbole
- `src/ui/offline.ts`, `src/sw.ts`: Offline-Betrieb und neue Versionen
- `src/locales/<de|ja>/`: `common`, `path`, `lesson`, `practice`, `settings`
- `public/patterns/`: Webmuster als SVG, per CSS-Maske eingefärbt; `public/icons/`: App-Symbole

## Routen

- `#/`, `#/settings`, `#/lesson/<id>`, `#/lesson/<id>/practice`, `#/lesson/<id>/done`
- Übungen starten nur über die Knöpfe. Direkt geöffnet, neu geladen oder per Vorwärts-Taste: erst die Lektion mit der Frage "Weitermachen oder neu beginnen?"
- Abschluss ersetzt die Übung im Verlauf; ohne abgeschlossene Lektion führt er zur Einführung
- Unbekannte Adressen führen zum Lernpfad

## Gestaltung

- Leitidee: Eine Lektion ist ein Stück Stoff. Kettfäden sind offen, gewebt wird, was gelöst ist (Lernpfad und Balken in der Übung)
- Farben als Variablen oben in `styles.css`, dunkle Werte direkt darunter
- Richtig und falsch immer mit Symbol und Text, falsch zusätzlich mit gestricheltem Rand
- Höflich: gefülltes Schild. Locker: gestricheltes Schild. Beim Sätzebauen als breite Zeile mit Erklärung

## Neue Ansicht oder neuer Bereich

- Ansicht in `views/`, Route in `routes.ts`, Zuordnung in `createView` und Eintrag in `navigation` (`main.ts`)
- Neuer Textbereich: JSON in beiden Sprachen, Import in `src/locales/index.ts`

## Neue Version

- Jeder Build hat einen eigenen Cache mit allen Dateien
- Eine neue Version wartet. Der Hinweis erscheint nur in Lernpfad und Einstellungen; erst "Jetzt laden" oder das Schließen aller Fenster schaltet um

## Tests

- `tests/ui/`: Routen und Erkennung laotischer Textstellen
- `tests/e2e/app.e2e.ts`: Abläufe mit den echten Lektionen 1 und 2; `driver.ts` liest den Bildschirm und schlägt die Antwort im Inhalt nach

## Stolperfallen

- Laotisch in übersetzten Texten immer über `rich()` ausgeben, sonst fehlen `lang="lo"` und Schriftart
- Umschrift: `romanization()` ist ausblendbar, `sound()` bleibt sichtbar
- Umschalten der Umschrift setzt nur eine Klasse am `html`-Element, die Übung wird nicht neu gebaut
- Schrift der Umschrift (`--latin`): Inter setzt Tonzeichen in `ɔ̀ɔ` auf den falschen Buchstaben, Roboto (Google-Fonts-Fassung) fehlen `ɔ ɛ ʉ`. Deshalb Arial zuerst. Auf Android steht Arial meist für Roboto, dort am Gerät prüfen
- Laotische Zeilen brauchen mindestens `line-height: 1.6`, sonst stoßen gestapelte Zeichen an
- Adressen über `app.go()` ändern, nicht über `location.hash`: Vorschaurahmen lösen `#/...` anders auf
- Schriftlizenz wird als Text eingebaut (`import` aus `public/fonts/OFL.txt`), damit sie auch in der Einzeldatei steht
- `common.lessonCount` nutzt nur `tests/unit/path-store-i18n.test.ts`
