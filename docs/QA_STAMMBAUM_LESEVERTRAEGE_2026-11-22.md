# QA – eng begrenzte Leseverträge in Entscheidungsports

**Arbeitsstand:** 22. November 2026. **Quelle:** Vollständiges Projektpaket *Stammbaum – Operative Grenzen*; folgende Änderung ausschließlich in der fortlaufenden Projektwelt.

## Umgesetzte, eng abgegrenzte Änderung

- Neues Modul `simulation/sandbox-web/port-read-contract.mjs`: definierte reine Leseargument-Verträge; Standard ist **keine Parameter**. Einfache Rollen-/Betriebsabfragen dürfen eine geprüfte Kennung; `assessHousingPosition` genau zwei; `needsCottage` null oder eine.
- In `decision-world-ports.mjs` prüft jede freigegebene Leseoperation **vor dem kanonischen Aufruf** den Vertrag. Ungültige Eingaben führen zu `SCOPE_READ_DENIED`. Weiterhin keine Rohreferenzen: Ergebnisse werden strukturiert kopiert.
- `decision-world-ports.test.mjs` erweitert um negative Tests für unbekannte Parameter, verdeckte Zusatzoptionen und falsche Arity; positive Gegenproben der erlaubten Abfragen. Es wurde **kein neuer Bewohner-Entscheidungsweg** implementiert und keine Domänenaktion umgeschrieben.
- Bestehende Ports für Markt, Bau, externe Lieferanten und Governance bleiben unangetastet. Keine neue Welt, kein neuer WorldStore, keine Änderung am Event-Schema und keine P06/P07-Renamings.

## Tatsächlich ausgeführte Abnahmen

| Nachweis | Resultat |
|---|---|
| Architekturprüfung einschließlich neuer Quelltextdatei | **PASS** – 275 Produktionsquellen / 29 erlaubte Importkanten / 0 Grenzverletzungen |
| `tools/check-decision-ports.mjs` / `tools/check-operational-ports.mjs` | **PASS / PASS** |
| TypeScript-Build `npm --prefix simulation run build` | **PASS** |
| Runtime-Fingerabdruck `tools/check-runtime-build.mjs` | **PASS** – 125 Module |
| Gemischte gezielte Gruppe aus Port, Marktpolicy, Weltuhr und autonomen Stadtgrundstücken | **32/32 PASS** |
| Alle Autoritäts-/Scope-Tests über `test:authority-scopes` | **PASS**, nicht mit der gemischten Gruppe summieren |
| Marktregeltests `test:local-market` | **20/20 PASS** |
| Versorgungsregeln `test:needs` | **19/19 PASS** |
| QUICK-Profil dieser endgültigen Arbeitskopie | **INTERRUPTED** nach **23 vollständigen Schritten**; 188 berichtete Tests ohne Fehlschlag, 24. Schritt `controller-unit` nicht fertig |
| Vollständiger örtlicher Marktverkauf mit bereits errichtetem Stand, Warentransport und Kaltstart | **OFFEN** – der lange `local-market-integration.test.mjs`-Aufruf erreichte ohne Ergebnis die Ausführungsgrenze von 220 Sekunden |

Der abgebrochene QUICK-Lauf ist **kein PASS**, auch wenn zuvor alle gemeldeten Tests erfolgreich waren. Es gibt **keinen Nachweis** für einen neuen Marktverkaufs-End-to-End-Erfolg, keine mehrtägige autonome Entwicklung und keinen nativen macOS-Test in dieser Änderung.

## Grenzen und nächster sinnvoller Schnitt

Die Entscheidungsmodule haben weiterhin teilweise relativ breite **lesende Datenprojektionen**, obwohl deren Argumente jetzt eng begrenzt sind. Der nächste große Schritt sollte diese Projektionen pro Verantwortungsbereich verschlanken; dafür sind **vorher** vollständige Abhängigkeiten und reale Regressionen zu erfassen. Eine Berechtigungs-Policy bleibt nur eine Obergrenze; die eigentlichen Waren-, Geld-, Eigentums- und Baugesetze verbleiben im kanonischen Weltkern. Diese Ports kapseln kooperative Projektmodule, nicht absichtlich bösartigen fremden JavaScript-Code im gleichen Prozess.

Das vollständige Markt-E2E-Testszenario sollte zur besseren Diagnostik in reproduzierbare **echte** journalisierte Phasen mit persistierten Fixtures zerlegt werden – ohne fertige Marktstände, Geld oder Waren bloß vorzutäuschen. Bis dahin ist der vollständige Langlauf offen.
