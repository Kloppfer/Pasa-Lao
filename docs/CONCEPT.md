# Pasa Lao – Konzept

## 1. Vision

- Lernapp für Laotisch, Arbeitstitel "Pasa Lao"
- Zielgruppe: der Nutzer selbst, dazu Freunde und Familie
- Lernziele: Alltag und Reise, laotische Schrift, Aussprache und Töne, Grammatik und Satzbau
- Vorwissen: ein paar Wörter bekannt, Schrift noch nicht
- Lernstil: kurze Lektionen auf einem Lernpfad, dazu Karteikarten mit zeitlich verteilter Wiederholung
- Oberfläche und Übersetzungen in Deutsch und Japanisch, kein Englisch

### Annahmen

- Deutsch ist Standard und Rückfallsprache
- Jede Person hat ihren eigenen Lernfortschritt
- Schrift ab der ersten Lektion, Umschrift ausblendbar
- Gelehrt wird die Aussprache von Vientiane

## 2. Umfang

- Web-App fürs Handy, per Link teilbar, auf den Startbildschirm legbar
- Fortschritt nur auf dem Gerät, ohne Konten und Server, Umzug per Export und Import
- Version 1: 10 kurze Lektionen (etwa 100 Wörter), Karteikarten, Schrifttrainer, offline nutzbar
- Später: Töne und Audio, mehr Lektionen

### Nicht-Ziele der Version 1

- Konten, Sync, App-Stores, Ranglisten, Spracherkennung

### Annahmen

- Eine Person je Gerät, keine Profilauswahl
- Grammatik als kurze Hinweise in den Lektionen, kein eigener Kurs
- Töne werden in der Umschrift markiert, aber noch nicht geübt
- Datenformat hat von Anfang an Platz für Audiodateien

## 3. Kernsysteme

- **Lektionen:** neue Wörter, Zeichen und ein Grammatikhinweis, dann Übungen: Auswählen, Paare zuordnen, Sätze bauen
- **Lernpfad:** nächste Lektion ist markiert, alle sind jederzeit wählbar
- **Karteikarten:** Wörter abgeschlossener Lektionen, Bewertung in vier Stufen (nochmal, schwer, gut, leicht), Abstände wachsen je nach Bewertung
- **Schrifttrainer:** Lektionen führen Zeichen aus ihren Wörtern ein, der Trainer übt sie frei: erkennen, Silben lesen, nachmalen

### Annahmen

- Vier Bereiche: Lernen, Karten, Schrift, Einstellungen
- Falsche Antworten kommen am Ende der Lektion noch einmal, kein Scheitern, keine Leben
- Nachmalen über einer Vorlage mit Selbsteinschätzung, keine automatische Erkennung
- Höchstens 20 neue Karten am Tag, einstellbar
- Keine Punkte oder Serien in Version 1

## 4. Technik

- TypeScript ohne Framework, gebündelt mit esbuild
- Offline über Service Worker und Web-App-Manifest
- Hosting: GitHub Pages, öffentliches Repo
- Git: nach jeder geprüften Aufgabe committen und pushen, nur durch die Leitung
- Umschrift: eine lateinische Umschrift mit Vokallängen und Tonzeichen für beide Sprachen

### Annahmen

- Fortschritt in IndexedDB, hinter einer eigenen Speicherschicht
- Lektionen als JSON, getrennt vom Code, mit Feld für spätere Audiodateien
- Oberflächentexte als JSON je Sprache und Bereich
- Unittests mit dem Testlauf von Node, Abläufe mit Playwright, ein Befehl startet alles
- Fertige App auf Branch gh-pages, lokal gebaut, kein eigener Workflow
- Laotische Schriftart liegt der App bei, Japanisch nutzt Systemschriften

## 5. Meilensteine

Plan freigegeben am 2026-12-28.

1. **Benutzbarer Kern:** App mit Lernpfad, 2 Lektionen, allen drei Übungsarten, DE/JA, gespeichertem Fortschritt, offline, per Link
2. **Karteikarten:** Wiederholung in vier Stufen, Tageslimit, Lektionen 3 bis 5
3. **Schrifttrainer:** Erkennen, Silben lesen, Nachmalen, Lektionen 6 bis 8
4. **Version 1 komplett:** Lektionen 9 und 10, Export und Import, Feinschliff, Prüfliste für Muttersprachler

### Details zu Meilenstein 1

- Lektion 1: Begrüßen und Danke. Lektion 2: Sich vorstellen
- Höfliche und lockere Form stehen nebeneinander und sind gekennzeichnet
- Aussehen: laotische Textilien, Indigo, Rot und Gold, dezente Webmuster, hell und dunkel nach System
- Umschrift anfangs sichtbar, Schalter in der Lektion, Wahl wird gemerkt
- Laotische Schriftart: Noto Sans Lao, OFL, aus github.com/google/fonts, Download erlaubt

Annahmen:

- Je Lektion etwa 10 Wörter, 3 bis 5 Zeichen, 1 Grammatikhinweis, etwa 12 Übungen
- Zeichen werden in den Lektionen gezeigt und per Auswählen geübt, Nachmalen folgt in Meilenstein 3
- Abbruch mitten in der Lektion: beim nächsten Öffnen fortsetzen oder neu beginnen
- Karten, Schrift erscheinen erst mit ihrem Meilenstein in der Navigation

Abnahme:

- Beide Lektionen lassen sich auf Deutsch und Japanisch durchspielen
- Fortschritt bleibt nach Neustart erhalten
- App startet nach dem ersten Laden auch ohne Netz
- Alle Tests laufen mit einem Befehl durch
- Veröffentlichung per Link, sobald das Repo existiert

Arbeitspaket (freigegeben am 2026-12-28):

1. Lerninhalte für 2 Lektionen samt Prüfskript: opus, medium
2. Lernlogik, Speicher, Sprachumschaltung, Build, Tests: sonnet, medium
3. Oberfläche und Offline-Betrieb, nach 1 und 2: opus, medium
4. Unabhängige Prüfung von Ablauf und Inhalt, nach 3: opus, medium

## Regeln für Threads

- Code, Kommentare, Datei- und Ordnernamen auf Englisch
- Dokumentation und Berichte auf Deutsch
- Sichtbare Texte nur über Schlüssel, übersetzt in Deutsch (Standard) und Japanisch
- Jede Aufgabe liefert Unittests mit, alle Tests laufen lokal
- Keine npm-Installation: nur vorhandene Werkzeuge nutzen
