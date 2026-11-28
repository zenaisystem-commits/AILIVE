# DEV67 – Advanced Gardening / QA

Basis: DEV66-Archiv. Neue journalbasierte Aktivierung `GardenAdvancedEnabledV1` ausschließlich für typisierte Alpha-Gärten ohne laufenden Legacy-Auftrag. Ein laufender Legacy-Auftrag behält seine Semantik; Aktivierung bei nächster freier Minute. Ein Downgrade erfordert eine Sicherung vor der Aktivierung.

## Mechanik
- Zwei vorhandene Beete mit voneinander unabhängigen Arbeitsreservierungen. Je Figur und Beet höchstens ein Auftrag. Fortschritt, Ernte, Transport, Übergabe und Freigabe bleiben im bestehenden Journal; kein zweites Inventar.
- Drei der sechs Startsameneinheiten werden identifizierbar (Pflücksalat, Radieschen, Karotten), drei bleiben unspezifisch. Migration bei kleinerem Restbestand typisiert höchstens drei Einheiten. Saatgut wird bei der Zuteilung reserviert, bei bestätigter Aussaat verbraucht; Ernteportionen zur Saatgutgewinnung erzeugen genau eine Sameneinheit derselben Sorte. Die öffentliche Begrünung darf nur freie unspezifische Einheiten bei ausreichender Gesamtreserve verbrauchen. Keine neuen Samenkäufe; keine individuellen Eigentumsrechte an Samen.
- Pflanzenwahl berücksichtigt neben bisherigen Faktoren auch Sortenbestand. Neue Aufträge werden weiterhin über den gemeinsamen Arbiter vergeben (maximal eine neue optionale Zuteilung pro Minute); laufende Beetaufträge können beide in derselben Minute fortschreiten. Arbeits- und Logistikprojektionen, Figurenanimation, Beschäftigungsprüfung und Dashboard berücksichtigen mehrere Aufträge. Keine neuen Assets.

## Prüfungen
- 112/112 gezielte Tests bestanden (advanced-garden, crop-varieties, cooking, garden, garden-seed-cycle, garden-handover, garden-need-priority, work-capabilities, logistics-capabilities, garden-history-archive, garden-cycle-evidence, resident-task-arbiter, animation-view). Zwei vollständige parallele Gartenzyklen in kontrollierter Domain-Fixture, mit explizit gesetzten Positionen und Zeitfortschritten; Saatgut und Erntebilanzen nach jedem Ereignis validiert. Kein autonomer Mehrtagelauf.
- SQLite: Aktivierung und zwei gleichzeitig aktive Aufträge über kalten Neustart mit identischem Journalnachweis; erneute Aktivierung abgelehnt. Kein kompletter paralleler SQLite-Erntezyklus.
- 8/8 Grenzproben bestätigt (isolierte Fixtures; typed seed stock enthält weiterhin generische Restmenge). 
- 1/1 echter Linux-Alpha-Launch-Test inkl. zehn Simulationsminuten, Prozessabbruch, Wiederanlauf, verifiziertem Backup und Restore. TypeScript-Build (127 Module), 348 Produktionsdateien ohne Architekturverletzungen, Dispatcher-Ownership und scoped/decision/operational port checks bestanden.

## Grenzen
Weiterhin genau zwei vorhandene Beete; keine dynamisch baubaren Gemüsebeete, keine Bewässerungs- oder Bodenmechanik, kein Saatguthandel, kein Verderb, keine längerfristige Ernteprognose oder Anpassung anhand empirischer Verbrauchsraten. Unspezifische Startsameneinheiten bleiben ein Übergangsmodell. Die öffentliche Begrünung ist dadurch auf den generischen Restbestand begrenzt; separater Zierpflanzensamenbestand folgt später. Bestehende Gärten ohne typisierte Erntebestände werden nicht migriert. Vollständige Systemregression, Mac-/Live-Browser-Abnahme und autonomer Mehrtagelauf stehen aus.
