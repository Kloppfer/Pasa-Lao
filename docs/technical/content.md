# Lerninhalte

## Aufbau

- `content/lessons/lesson-NN.json`, je Datei ein Objekt vom Typ `Lesson` (`src/core/types.ts`)
- Umschrift nach `docs/technical/romanization.md`
- ID-Präfixe: `w-` Wort, `c-` Konsonant, `v-` Vokal, `s-` Satz
- `register`: `polite` und `casual` nur bei echtem Unterschied, sonst `neutral`
- `counterpartId`: gegenseitig, eine Seite höflich, eine locker. Fehlt, wenn es kein echtes Gegenstück gibt
- `alternatives`: weitere richtige Antworten aus den Bausteinen des Satzes, etwa ohne Pronomen
- `blockedDistractors`: Bausteine der Lektion, die als Störwort eine weitere vertretbare Antwort ergäben
- `conflictsWith`: Wörter, die nie zusammen angeboten werden. Eintrag auf einer Seite genügt
- Lockere Sätze stehen auf Japanisch in Umgangssprache, Notizen und Grammatik in です・ます-Form

## Prüfen

- `node scripts/check-content.mjs`: alle Lektionen
- `node scripts/check-content.mjs <Datei oder Ordner>`: nur diese, Verweise gelten nur innerhalb der übergebenen Dateien
- Prüft Felder, beide Sprachen, IDs, Verweise, laotische Zeichen und ihre Reihenfolge, gleiche Umschrift für gleiche Wörter, unterscheidbare Bedeutungen, genug falsche Antworten (je Wort und Zeichen mindestens 2, auch untereinander verträglich)
- Prüft bei `alternatives`: nur eigene Bausteine, jeder höchstens so oft wie im Satz, ungleich der Lösung, keine Doppelten
- Prüft bei `blockedDistractors`: Baustein kommt in Sätzen der Lektion vor, nicht im eigenen Satz, keine Doppelten
- Prüft bei `conflictsWith`: Wort vorhanden, nicht es selbst, keine Doppelten
- Prüft **nicht**: richtige Töne, richtige Übersetzung, natürliches Laotisch, vollständige `alternatives` und `blockedDistractors`

## Neue Lektion anlegen

1. Letzte Lektion kopieren, `id`, `order` und Dateiname erhöhen
2. Etwa 10 Wörter, 3 bis 5 Zeichen, 4 bis 6 Sätze, 1 Grammatikhinweis
3. Zeichen aus den Wörtern derselben Lektion wählen, das Beispielwort muss das Zeichen enthalten
4. Töne nach der Tabelle herleiten, nicht nach Gehör oder fremder Umschrift
5. Für jeden Satz `alternatives` und `blockedDistractors` durchdenken: Es darf keine vertretbare Antwort geben, die abgelehnt wird, und nichts Falsches gelten
6. Prüfskript starten, unsichere Stellen unten eintragen
7. Prüfen, ob die App neue Dateien einzeln einbindet (gehört zu `src/`)

## Stolperfallen

- Veröffentlichte IDs nie ändern oder neu vergeben, der Fortschritt hängt daran
- Tonzeichen steht nach dem Vokalzeichen: ບ + ◌ໍ + ◌່. Ausnahme ◌ຳ: Tonzeichen davor
- ແ ist ein Zeichen, nicht zweimal ເ. ຫຼ mit U+0EBC, nicht ຫລ
- Laute mit zwei Buchstaben, etwa ສ und ຊ (beide `s`), nicht in dieselbe Lektion
- ບໍ (Frage) und ບໍ່ (nicht) sind getrennt geschrieben und haben je eine eigene Umschrift
- Höfliche und lockere Bedeutung müssen in Deutsch und Japanisch erkennbar verschieden sein
- Grobe Pronomen nicht lehren
- Satzbau, typische Fälle für `blockedDistractors`: anderes Pronomen, ເຈົ້າ in Aussagen (heißt auch "ja"), ein Name statt "ich" oder "du", ຫຼາຍ und ເດີ beim Danken, ປະເທດ und ຄົນ bei der Herkunft
- Neue Sätze einer Lektion bringen neue Störwörter für alle anderen Sätze mit, diese erneut prüfen

## Durch Muttersprachler zu prüfen

Laotisch:

- ໂຕ als lockeres "du": in den geprüften Quellen **nicht belegt**. Üblich in Vientiane? Für beide Geschlechter? Kann es unhöflich wirken?
- ເຈົ້າ als `polite`: Quellen uneins, von "höflich" über "neutral" bis "unter Gleichaltrigen". Reicht es bei Fremden, oder besser ທ່ານ?
- ເດີ als `casual`: laut SEAsite nicht gegenüber Höhergestellten, andere nennen es höflich. Schreibung ເດີ oder ເດີ້, damit Ton `də̌ə` oder `də̂ə`?
- ຂອບໃຈຫຼາຍໆ als höfliche, ຂອບໃຈຫຼາຍເດີ als lockere Form: Unterschied so spürbar?
- ບໍ als Fragewort: Ton nach Schreibung `bɔ̌ɔ`, im Satz oft kurz und schwach. Bei Schreibung ບໍ່ wäre es `bɔ̄ɔ`
- ໄປກ່ອນເດີ: klingt es als Abschied unter Freunden natürlich?
- ມາຈາກ oder ມາແຕ່: was ist im Alltag üblicher?
- ຂ້ອຍເປັນຄົນຍີ່ປຸ່ນ: natürlich? Ist ຂ້ອຍຄົນຍີ່ປຸ່ນ ohne Verb richtig (wird angenommen)? Reicht ຄົນຍີ່ປຸ່ນ allein (wird abgelehnt)?
- Angenommene Kurzformen ohne Pronomen: ສະບາຍດີບໍ, ຊື່ຫຍັງ, ມາຈາກໃສ, ຊື່ນ້ອຍ, ມາຈາກເຢຍລະມັນ, ເປັນຄົນຍີ່ປຸ່ນ. Auch in der höflichen Fassung passend?
- Abgelehnt: Pronomen am Satzende, etwa ສະບາຍດີບໍເຈົ້າ oder ຊື່ຫຍັງໂຕ. Sagt man das so?
- Angenommen: ຂອບໃຈ ສະບາຍດີ für "Mir geht es gut, danke", ຂອບໃຈຫຼາຍ und ໄປກ່ອນ ohne ເດີ als lockere Fassung
- ສະບາຍດີ auch zum Abschied? Einige Quellen nennen es, daher nie zusammen mit ລາກ່ອນ angeboten
- ເຢຍລະມັນ: mehrere Schreibungen, `yǐa` nach Wiktionary, SEAsite hat ເຍອລະມັນ `jǝǝ-`
- Unbetonte Vorsilben ohne Tonzeichen: passt das zur Aussprache?
- Buchstabennamen und Merkwörter (ສໍເສືອ, ບໍແບ້, ດໍເດັກ, ຂໍໄຂ່, ຈໍຈອກ, ມໍແມວ, ລໍລີງ): nicht einzeln nachgeschlagen

Deutsch und Japanisch:

- Japanische Texte nicht von einer Muttersprachlerin geprüft, vor allem die lockeren Sätze: 元気？, どうもありがとう！, じゃあ、お先に！, 名前、何ていうの？
- Aussprachehinweise zu ຈ, ◌ື und ລ sind Annäherungen
