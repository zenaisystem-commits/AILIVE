# RC16 — Mind & Host Authority (Host Port Closure VI)

**Status: registrierte Einstiegspunkte abgegrenzt; Architektur-Freeze OFFEN.** Ausgangspunkt RC15, keine neue Fachlogik, kein zweiter Simulationskern, keine neue Queue/DB/Abhängigkeit, kein Reset oder neues Standardprofil. TypeScript-Domain und kompiliertes Runtime unverändert.

## Umsetzung

- 32 benannte Ports und 1 abgegrenzter, schreibfreier Planungskontext (`planResidentGoalPilot`); 0 direkte WorldStore-Erstargumente unter 33 registrierten Einstiegspunkten. Die Zählung ist keine globale Sandbox-Abnahme. Der Planer braucht bewusst keinen Ausführungsport.
- `host-action-boundaries.mjs`: private Host-Factories. Der bisherige allgemeine `submitSoft` im Server entfällt. Ein kleiner nicht exportierter gemeinsamer Submit-Helfer führt ausschließlich bereits zweckgeprüfte Commands im vorhandenen kanonischen NPC-Pfad aus, ohne actorId-Override. Die bisherigen Fehlerbehandlungen und Reihenfolge bleiben erhalten.
- `CareExecution`: Pflegebedarf passend zur aktuellen Schwelle, eigener Reservierungsweg genau zur realen WC-/Duschvorrichtung, bestehende Sitzung für Abschluss, fälliger Review/Beobachtung mit Weltversion. Verfügbarkeit, andere Bewohner im Raum, Wasser, tatsächliche Dauer und Journal bleiben im WorldStore validiert.
- `TravelExecution`: read-only, detached view für die vorhandene Unterbrechungspolitik, Abgleich aktueller Tile/Goal mit dem Host-Snapshot, ausschließlich `INTERRUPT_LOCAL` bei ermitteltem fachlichem Grund. Kein genereller neuer Bewegungsmechanismus, kein Löschen bestehender Arbeit.
- `MindExecution`: nur registrierte/aktive Intention, identischer Actor/Trace/Kind/Target/Food/Partner; Lebensmittelbelege an den Trace gebunden; Bewegung exakt zum bestehenden kanonischen Ziel (Fridge-Approach oder `intentTarget`), soziale Einladung nur zum eingetragenen Partner einer Leisure-Intention. IntentQueue behält Registrierung, Reconciliation und evidenzgebundene Beendigung. Das bloße Anfordern einer Bewegung beweist keine abgeschlossene Mahlzeit, keinen Kontakt und keinen Lerneffekt.
- `GoalPlanningContext`: explizite Dateneingabe, detached Kopie, Actor/WorldVersion/Minute und eigene recentOutcomes gebunden. Der optionale Erfahrungsleser bindet genau einen NPC und eine Version, liefert ausschließlich projizierte eigene soziale Evidenz und verweigert veraltete Kontexte. Kein allgemeiner NPC-Zugriff. Lazy recall bleibt erhalten.
- Private Importgrenze in Architekturmanifest und festem Ceiling; ergänzende source-level Wiring-Prüfung in `check-architecture.mjs`, Teil der bisherigen Release-Gates. Gegenproben und neue Scope-Tests in der regulären Schnell-/Authority-Prüfung. Keine Ersetzung einer vollständigen Datenflussanalyse oder JS-Sandbox.

## Bewusst privilegierte Pfade / Review

Das Inventar `RC16_HOST_ACCESS_INVENTORY.json` unterscheidet verbleibende Befugnisse und Zuständigkeiten:

| Pfad | Besitzer / Grund |
|---|---|
| `openWorld`, Feature-Aktivierung in `dispatchMinute`, `enableSharedEquipment` | Zentraler Host; Systeminitialisierung und bestehende kompatible Aktivierung, kein Bewohnerrecht. Start-/Betriebsreview offen (Doppelung von Aktivierungsaufrufen prüfen). |
| `archiveGardenHistory`, `archiveLifeHistory`, `archiveContactHistory`, `archiveCommunityHistory` | Host-Wartung; schützt noch benötigte Intent-Evidenz, nutzt kanonische Archivierungsbedingungen. |
| `visitorProgressDue` → `visitorControl`, `residencyProspectDue` → `residencyProspectControl`, `roomDecisionDue` → `reviewRoomOffer` | Zentrale fällige Systemkontrollen; aktiver Host und WorldStore bleiben alleinige Ausführung. Keine Schreibberechtigung an die Besucher-/Aufnahmeplanung weitergegeben. |
| `IntentQueue` | Bestehende kanonische Registrierung/Reconciliation/Transition; kein zweites Intent-Ledger. Die Scope-Prüfung gilt für den autonomen Mind-Executor, nicht für alle HTTP-Routen. |
| `canStartElective`, `projectHousingNeeds`, `listActorOpportunities` und weitere Projektionen | Read-orientierte Host-Berechnungen; teilweise weiterhin breite WorldStore-Lesereferenz innerhalb vertrauenswürdiger Module. Eindeutige Trennung von Schreibpfaden ist erforderlich; kein Port nur für kosmetische Zählung. |
| Authentifizierte API-Routen | Bestehende öffentliche Verträge; explizite Actor- und Domain-Prüfungen. Vollständiges API-/Systembefugnisreview sowie die Zielbindung aller älteren Bewegungsports bleiben offen. |

## Regression (Node 22.16.0)

- Zwei unabhängige 240-Minuten-Freiläufe nach der Umstellung, abschließender Bericht `RC16_OFFLINE_4H.json`: Standardprofil ALPHA_HOME_V1, Seed 17, 1737 Ereignisse, 17/17 Messpunkte, identischer Zustandshash und Kaltstart vs. RC15. Die vollständigen Berichte unterscheiden sich nur in `wallSeconds`. Dies belegt keine 48h-Liveness oder vollständige Neuaufnahme.
- 24/24 abschließende neue Scope-/Architektur- und vorhandene Architektur-Gegenproben; 46/46 gezielte Cognition-/Intent-Ledger-/Goal-Pilot-/Controller-/Travel-Regressionen; 26/26 zusätzliche Tests für freie Exploration, Lernen, Garten- und Mehrfachziele, Navigation, Arbeit und Aktivitäten (die längeren Gruppen wurden während der abschließenden Härtung gestartet; abschließende gezielte Wiederholung: 19/19 Cognition, Intent-Ledger und Goal-Pilot-/Mehrfachziel-Integration nach letzter Härtung).
- 69/69 Authority-Scopes (22 + 47, inklusive erneut ausgeführter neuer Scope-Tests; überlappende Gruppen nicht addieren).
- 26/26 Start-/Betriebs-/Wiederherstellungstests, Linux Node-Skriptprüfung inklusive Mac-Launcher, keine native Geräteabnahme.
- 439 Produktionsdateien, 0 statische Runtime-Importzyklen, 155/155 unveränderte Runtime-Build-Fingerabdrücke. Kein neuer TypeScript-Build ausgeführt; installierte 5.8.3, deklarierte 5.9.3 nicht verfügbar/ungeprüft.
- 3/3 Packer-Tests. Vollständige Gesamtsuite, frischer 48h-Freilauf, lange Grünflächen-/Werkstattpraxis, mehrtägige autonome Aufnahme, native Geräteprüfung und Live-LLM weiterhin offen. Keine externen KI-Aufrufe oder Kosten durch diese Prüfungen.

## Nächster Abschnitt

1. Start- und Betriebsarchitektur: Standardstart, explizite Forschungs-/Verifikationsstarts, Webadapter, Prozess- und Datenbankverantwortung, bestehende Lebenszyklus-/API-Befugnisse überprüfen; keine historische kompatible Startoption ohne Nachweis entfernen.
2. Architektur-Freeze: klare Erweiterungsverträge, verbleibende Systemzugriffe und Bewegungszwecke abschließend prüfen, Freeze-Checkliste.
3. Gesamtregression mit TypeScript 5.9.3, 48h-Freilauf, praktischer Geräte- und Live-LLM-Abnahme.
