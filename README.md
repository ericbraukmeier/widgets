# widgets

Darstellungscode für Inline-Widgets in Claude. Enthält nur Code, keine Inhalte: Die Einträge kommen bei jeder Anzeige aus dem Chat.

Einbindung über jsDelivr, immer auf den aktuellen Commit von `main` (beim Anzeigen auflösen, z. B. `git ls-remote https://github.com/ericbraukmeier/widgets refs/heads/main`), weil jsDelivr `@main` nach einem Push bis zu 12 Stunden und Browser bis zu 7 Tage zwischenspeichern:

```html
<div id="kit"></div>
<script src="https://cdn.jsdelivr.net/gh/ericbraukmeier/widgets@<commit>/kit.js"></script>
<script>Kit.eimer({ t: "Backlog", p: "Must", max: 3, i: [["1", "Board-Folien"], ["2", "Literatur"]] })</script>
```

## Dateien

- `kit.js`: Eingabeformen. Jede Form schickt das Ergebnis per Knopf als eine Nachricht zurück in den Chat.
  - `Kit.stapel`: Einträge einzeln, große Optionsknöpfe, Grund als zweiter Schritt, Textfeld unter jedem Eintrag für „anders“
  - `Kit.streichen`: Liste, Antippen streicht durch, nur Ausnahmen zählen
  - `Kit.eimer`: Einträge Kategorien zuordnen; zu voller Eimer führt in einen Paarvergleich
  - `Kit.paar`: Paarvergleich, ergibt eine Rangfolge
  - `Kit.markieren`: Stift wählen, Sätze antippen
  - `Kit.aenderungen`: Änderungen gelten als angenommen, Antippen lehnt ab
  - `Kit.punkte`: feste Punktzahl auf Einträge verteilen
  - `Kit.matrix`: Entscheidungsmatrix mit Reglern für Gewichte und Punkte, Rangfolge rechnet live; im Chat mit Knopf „Übernehmen“, auf Artefakt-Seiten ohne Knopf (dort `kit.js` als eigene Datei mitveröffentlichen, weil Artefakt-Seiten jsDelivr nur unter `/npm/` laden)
  - `Kit.luecke`: Platzhalter einer Vorlage als Felder im Text; mit `frei: true` ist der ganze Text editierbar, dazu Knöpfe „In Mail öffnen“ und „Text kopieren“; Datumslücken (`{Datum:date}`) öffnen die Datumsauswahl des Geräts und stehen im Text als „Do., 10.12.“
  - `Kit.start`: Start-Formular (Karten, Knöpfe, Kacheln, Regler, Datum, Freitext; Dateien über den normalen Chat-Anhang)
  - `Kit.termine`: Datumsfeld je Meilenstein, zeigt Abstände und Reihenfolgefehler
- `grill.js`: Verhörrunden des Skills grill-me (`GrillMe.render`, Ziel-Element `<div id="grill">`).

Datenformate stehen im Kopfkommentar der jeweiligen Datei. Stile werden nur inline gesetzt, weil Klassen aus eingefügten Stylesheets im Widget nicht verlässlich greifen.
