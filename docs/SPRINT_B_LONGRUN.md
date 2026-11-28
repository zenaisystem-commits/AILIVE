# Sprint B – reproduzierbarer Langlaufprüfer

**Basis:** Sprint A (58 getestete Fälle). Keine neue produktive Welt oder zweite persistente Datenbank.

## Neu

- `simulation/scripts/verify-long-run.mjs` führt eine parametrisierte, serverseitig autorisierte Simulation der echten `ai-living-world-main`-Welt aus, aber ausschließlich mit je einer temporären SQLite-Testdatenbank pro Seed. Es werden keine produktiven Spielstände geöffnet.
- Zu jeder Fortschrittsprobe: sechs vorhandene Bewohner, monotone Sim-Minute, Lebensmittel-/Markt-/Lieferbilanz, Haushaltskasse und Wasserkreislauf; zusätzlich `world.verify()`.
- Nach Abschluss wird die SQLite-Datei erneut geöffnet und der exakt gleiche kanonische State-Hash und Ereigniszähler verlangt. Bei Läufen über 60 Minuten wird auch während des Laufs ein Neustart erzwungen.
- `npm run test:longrun:smoke`: zwei Seeds × 60 Minuten; `npm run test:longrun:restart`: Seed 73 × 61 Minuten mit Neustart bei Minute 60; `npm run test:longrun:72h`: drei Seeds × 4.320 Minuten. Der 72-Stunden-Lauf ist erheblich aufwendiger und gehört bewusst **nicht** in den schnellen `npm run check`.

## Status / Grenzen

- Erfolgreich ausgeführt: Seeds 17 und 41 über je 60 simulierte Minuten, inkl. Ressourcen-Invarianten, `world.verify()` und Neustart. Zwei separate Seed-41-Diagnoseläufe über 10/30/60 Minuten waren ebenfalls erfolgreich.
- Ein erster kombinierter Lauf erreichte erst Seed 17, bevor die externe Ausführungszeitgrenze griff. Ein nachfolgender identischer Lauf bestand vollständig. Ein weiterer Seed-73-Lauf über 90 Minuten erreichte die externe 90-Sekunden-Zeitgrenze ohne Abschluss. Die Ursache ist nicht nachgewiesen; der neue 61-Minuten-Lauf mit tatsächlichem Neustart bei Minute 60 bestand in 23,3 Sekunden. 90 Minuten und längere Runs dürfen daher **nicht** als bestanden gelten, bis sie reproduzierbar durchlaufen. Der Prüfer protokolliert zur Diagnose nun die Fortschritts-Minuten und Neustartphasen.
- Der **72h-Test wurde noch nicht abgeschlossen**. Dieser Bericht darf nicht als bestanden bezeichnet werden. Weitere Tests dürfen den alten Simulationsstand nicht überschreiben; der Prüfer ist zusätzlich, kein Ersatz.

## Beispiele

```bash
cd simulation
npm run check
npm run test:longrun:smoke
npm run test:longrun:restart
# Lange Prüfung, bei ausreichender Rechenzeit:
npm run test:longrun:72h
```
