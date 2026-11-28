# Alpha 0.1 DEV.9 – Langzeitabnahme und Tagesauswertung (25.11.2026)

Formale Freigabe PARTIAL. Basis DEV.8. Keine Änderung an Weltregeln, Host-Entscheidungen, UI oder SQLite; neuer Offline-Analysecode in tools. TypeScript 5.8.3 neu gebaut, Fingerabdruck unverändert (127 Module). Der geplante Compiler 5.9.3 war nicht im lokalen Cache und npm-Download scheiterte an DNS (EAI_AGAIN).

## Tagesabnahme (gemeinsames Profil open-interests / ALPHA_HOME_V1)

| Seed | Minuten | Events | Travel % | WAIT_UNKNOWN % | bestätigte Ruhe | bestätigte Kontakte | leere Kühlschrank-Stichproben | Beleg |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| 17 | 1440 | 8982 | 55,57 | 12,12 | 1 | 3 | 0 | Kopie des ersten Tages-Checkpoints des 72h-Laufs, zwei strikte Replay-Prüfungen mit Kaltstart; gespeicherter Frame und Activity-Audit identisch |
| 41 | 1440 | 8759 | 54,35 | 14,94 | 2 | 3 | 1 | DEV.8, unveränderte Simulationsregeln |
| 73 | 1440 | 8700 | 52,22 | 12,64 | 0 | 2 | 0 | vier Abschnitte, vollständiger staged audit und Kaltstart |

Keine manuelle Steuerung. Seed 17: 8 bestätigte STUDY-Ausgänge, ein unterbrochener sozialer Kontakt; Seed 73: individuelle Interessen bei Jonas, Nora und Tim; alle drei ohne Werkstattproduktion. Keine Garantie dauerhafter Versorgung oder gleichmäßiger Entwicklung. Stichproben keine lückenlose Bestandsmessung. Bewegungsbudget: Anfangsgrenze mit Verschiebungsprüfung; lokale Schritte schließen finale ARRIVED-Schritte aus, keine direkten Zeitwerte. Der isolierte Seed-17-Tagesnachweis prüft Frame, Activity-Audit und kanonischen Hash, enthält keine eigene Interessen-Endprojektion. Rohberichte in `docs/verification/alpha-dev9/`, Seed 41 in `alpha-dev8/`.

## 72h-Seed-17-Zwischenstand

1800/4320 Minuten gesichert (30 Stunden), Weltminute 2280, Weltversion 11362. SHA-256 der geschlossenen Datenbank `34c032dec44fcacbdb668610bf4be5ae7e40ac0745567277d790c3d87fe8dc21` stimmt mit dem Checkpoint überein. Ein bereits gestarteter weiterer Abschnitt wurde bewusst abgebrochen; alte gültige Datenbank und Marker blieben unverändert. Separates Teststand-Archiv `AI_Living_World_Alpha_0_1_DEV9_72h_Seed17_Checkpoint.zip` enthält ausschließlich Marker und geschlossene Datenbank, keinen Live-Spielstand und keine Arbeitskopie/Lock-Datei. ZIP-Integrität geprüft. Noch kein vollständiger Mehrtages-Replay-Nachweis. Fortsetzung des exportierten Archivs nicht erneut getestet; ursprünglicher Prüfläufer prüft beim Öffnen Fingerabdruck, Node-Version, Datenbankdigest und Frame. Archiv in ein leeres, eindeutiges Verzeichnis direkt unter Node `os.tmpdir()` entpacken (Basisname `alw-free-practice-...`, kein bestehendes Verzeichnis überschreiben), dann im unveränderten Projekt mit Node 22.16.0 `node simulation/scripts/verify-free-practice.mjs --resume-dir <vollständiger Pfad> --segment-minutes 360`. Bis 4320 fortsetzen, dann `--audit-dir <Pfad>` separat. Niemals als Live-Welt verwenden.

## Qualität

FULL gestartet, nach 371,0 s im Stadtbau-Integrationstest bewusst beendet (INTERRUPTED). 54/72 Schritte bestanden, 670/670 gemeldete Tests aus bestandenen Schritten, keine vollständige FULL-Freigabe. Erste 49 Schritte enthalten die 493 QUICK-Tests, zusätzlich Weltsuite 169/169, aktive Welt 7/7, Kartenexpansion 1/1; Build und Fingerabdruck PASS. Der unterbrochene Stadtbau zählt nicht als bestanden. QUICK-/FULL-Lauf startete vor der Offline-Auswertungserweiterung; die aktualisierte Auswertung anschließend separat 5/5 PASS. Architektur und Runtime-Gate nach den Änderungen PASS. Keine neue Browser- oder Mac-Abnahme.

## Auswertung

`node tools/alpha-life-assessment.mjs <verifizierter Freilaufbericht.json>` trennt 1440-Minuten-Fenster, prüft konsistente Zeitbudgetgrenzen, summiert Aktivitäten pro Bewohner und Tag und markiert Hunger/Bestände als Stichproben. Es ist keine unabhängige Integritätsprüfung des eingegebenen Berichts. Das vorhandene `alpha-observation-report.mjs` enthält zusätzlich `dailySamples` für echte Beobachtungsprotokolle, mit Lücken und Stichprobenzahlen; keine erfundenen Tage. Kein Eingriff in die Simulation.

Offen: Rest des FULL-Profils, 72h × 3, freier Praxis-/Lernnachweis im Alpha-Profil, tatsächliche Mac-/Browser-Abnahme, Locked-Compiler-Build. Keine endgültige Alpha-Freigabe.
