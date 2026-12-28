# Lerninhalte

## Aufbau

- `content/lessons/lesson-NN.json`, je Datei ein Objekt vom Typ `Lesson` (`src/core/types.ts`)
- Umschrift nach `docs/technical/romanization.md`
- ID-Präfixe: `w-` Wort, `c-` Konsonant, `v-` Vokal, `s-` Satz
- `register`: `polite` und `casual` nur bei echtem Unterschied, sonst `neutral`
- `counterpartId`: gegenseitig, eine Seite höflich, eine locker. Fehlt, wenn es kein echtes Gegenstück gibt

## Prüfen

- `node scripts/check-content.mjs`: alle Lektionen
- `node scripts/check-content.mjs <Datei oder Ordner>`: nur diese, Verweise gelten nur innerhalb der übergebenen Dateien
- Prüft Felder, beide Sprachen, IDs, Verweise, laotische Zeichen und ihre Reihenfolge, gleiche Umschrift für gleiche Wörter, unterscheidbare Bedeutungen, genug falsche Antworten (je Wort und Zeichen mindestens 2)
- Prüft **nicht**: richtige Töne, richtige Übersetzung, natürliches Laotisch

## Neue Lektion anlegen

1. Letzte Lektion kopieren, `id`, `order` und Dateiname erhöhen
2. Etwa 10 Wörter, 3 bis 5 Zeichen, 4 bis 6 Sätze, 1 Grammatikhinweis
3. Zeichen aus den Wörtern derselben Lektion wählen, das Beispielwort muss das Zeichen enthalten
4. Töne nach der Tabelle herleiten, nicht nach Gehör oder fremder Umschrift
5. Prüfskript starten, unsichere Stellen unten eintragen
6. Prüfen, ob die App neue Dateien einzeln einbindet (gehört zu `src/`)

## Stolperfallen

- Veröffentlichte IDs nie ändern oder neu vergeben, der Fortschritt hängt daran
- Tonzeichen steht nach dem Vokalzeichen: ບ + ◌ໍ + ◌່. Ausnahme ◌ຳ: Tonzeichen davor
- ແ ist ein Zeichen, nicht zweimal ເ. ຫຼ mit U+0EBC, nicht ຫລ
- Laute mit zwei Buchstaben, etwa ສ und ຊ (beide `s`), nicht in dieselbe Lektion
- ບໍ (Frage) und ບໍ່ (nicht) sind getrennt geschrieben und haben je eine eigene Umschrift
- Höfliche und lockere Bedeutung müssen in Deutsch und Japanisch erkennbar verschieden sein
- Grobe Pronomen nicht lehren
- Satzbau: Störwörter können weitere richtige Lösungen ergeben, etwa ເຈົ້າ und ໂຕ in derselben Auswahl. Register anzeigen oder solche Störwörter meiden

## Durch Muttersprachler zu prüfen

Laotisch:

- ໂຕ als lockeres "du": in den geprüften Quellen **nicht belegt**. Üblich in Vientiane? Für beide Geschlechter? Kann es unhöflich wirken?
- ເຈົ້າ als `polite`: Quellen uneins, von "höflich" über "neutral" bis "unter Gleichaltrigen". Reicht es bei Fremden, oder besser ທ່ານ?
- ເດີ als `casual`: laut SEAsite nicht gegenüber Höhergestellten, andere nennen es höflich. Schreibung ເດີ oder ເດີ້, damit Ton `də̌ə` oder `də̂ə`?
- ຂອບໃຈຫຼາຍໆ als höfliche, ຂອບໃຈຫຼາຍເດີ als lockere Form: Unterschied so spürbar?
- ບໍ als Fragewort: Ton nach Schreibung `bɔ̌ɔ`, im Satz oft kurz und schwach. Bei Schreibung ບໍ່ wäre es `bɔ̄ɔ`
- ໄປກ່ອນເດີ: klingt es als Abschied unter Freunden natürlich?
- ມາຈາກ oder ມາແຕ່: was ist im Alltag üblicher?
- ຂ້ອຍແມ່ນຄົນຍີ່ປຸ່ນ: natürlich, oder besser mit ເປັນ oder ohne Verb?
- ເຢຍລະມັນ: mehrere Schreibungen, `yǐa` nach Wiktionary, SEAsite hat ເຍອລະມັນ `jǝǝ-`
- Unbetonte Vorsilben ohne Tonzeichen: passt das zur Aussprache?
- Buchstabennamen und Merkwörter (ສໍເສືອ, ບໍແບ້, ດໍເດັກ, ຂໍໄຂ່, ຈໍຈອກ, ມໍແມວ, ລໍລີງ): nicht einzeln nachgeschlagen

Deutsch und Japanisch:

- Japanische Texte nicht von einer Muttersprachlerin geprüft, vor allem die Zusätze （友だちに） bei lockeren Sätzen in です・ます-Form
- Aussprachehinweise zu ຈ, ◌ື und ລ sind Annäherungen
