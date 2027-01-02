# Darts by Nico

Auf dem Handy läuft nur die fertige `index.html`. Bearbeitet wird in `src/`, daraus baut `bauen.py` die `index.html`.

## Aufbau

| Ort | Inhalt |
|---|---|
| `index.html` | fertige App, wird gebaut und nicht von Hand geändert |
| `offline.js`, `darts-manifest.json`, `icon-*.png`, `*.mp3` | Offline-Betrieb, App-Symbol, Töne |
| `src/seite.html` | Aufbau der Seiten und Fenster |
| `src/design.css` | Farben und Gestaltung |
| `src/startanimation.js` | Startanimation |
| `src/js/` | Programm, nach Themen getrennt (siehe unten) |
| `tests/` | automatische Tests |
| `bauen.py` | baut `index.html` |
| `testen.py` | baut und startet die nötigen Tests |

## Wo ändere ich was?

| Wunsch | Datei in `src/js/` |
|---|---|
| Versionsnummer, feste Spielerliste, Aufgaben für Chaos Darts, Checkout-Wege | `01-grundlagen` |
| Gespeicherte Daten, Sicherung | `02-spielstand` |
| Spielerauswahl, Spielregeln im Setup | `04-auswahl` |
| Liga | `05-liga`, `16-ligatabelle`, `23-ligaseite` |
| Turnier | `24-turnier` |
| Gemeinsame Statistik (Firebase) | `08-datenbank` |
| Welche Werte je Spielmodus gezählt werden | `09-statistik` |
| Gespeicherte Matches, Abgleich der Matches mit Firebase | `10a-matcharchiv` |
| Nachrechnen gespeicherter Matches, neuer Spielmodus in der Historie | `10b-matchauswertung` |
| Spielerprofile, Reiter „Werte“ | `12-profilseite` |
| Reiter „Verlauf“ mit Diagrammen und Rekorden | `12a-verlauf` |
| Reiter „Matches“ und ein Match im Einzelnen | `12b-matchliste` |
| Reiter „Vergleich“ | `12c-vergleich` |
| Doppel-Training | `11-training` |
| Computergegner | `14-computer` |
| Update und Offline-Betrieb | `15-app-technik` |
| Töne, helles und dunkles Design | `17-ton-farben` |
| Sieg, Legs, Stechen | `18-spielregeln` |
| U-Boot | `19-uboot` |
| Punkteeingabe X01 und Elimination | `20-eingabe` |
| Eingabefelder der Party- und Trainingsspiele | `21-spezialspiele` |
| Anzeige im Match | `22-matchanzeige` |
| Was beim Antippen passiert | `25-bedienung` |

Die Dateien werden in der Reihenfolge ihrer Nummern zusammengesetzt und teilen sich alle Funktionen.

## Wie Matches gespeichert werden

Ein beendetes Match besteht nur aus Spielern, Regeln und allen Aufnahmen. Punktestände, Sieger und Durchschnitte rechnet die App daraus nach, gespeichert werden sie nicht. Die Matches liegen auf dem Gerät in IndexedDB (`darts_by_nico_matches`) und mit Gruppencode zusätzlich in Firebase unter `gruppen/<Code>/ergebnisse/m_<Match-ID>`. Die Match-ID verhindert doppelte Einträge. Die Regeln in Firebase müssen dafür nicht geändert werden.

## Ablauf bei jeder Änderung

1. Datei in `src/` ändern.
2. `APP_VERSION` in `01-grundlagen` erhöhen, damit sich die Handys selbst aktualisieren.
3. Für neues Verhalten einen Test ergänzen, geändertes Verhalten im vorhandenen Test anpassen.
4. `python3 testen.py` starten. Es baut die App und wählt die Tests zu den geänderten Dateien.
5. Bei Änderungen an vielen Stellen `python3 testen.py --alles` starten.
6. Erst wenn alles in Ordnung ist, `index.html` und die geänderten Dateien aus `src/` und `tests/` hochladen.

Neue Testdateien heißen `tests/test_<name>.py` und werden in `testen.py` in der `KARTE` den passenden Quelldateien zugeordnet. Für die Tests braucht man Python mit Playwright und Chromium.

Neue Tailwind-Klassen im HTML müssen in `src/tailwind.css` ergänzt werden. Eigene Gestaltung kommt besser gleich in `src/design.css`.

Der Gruppencode gehört nicht in dieses Projekt.
