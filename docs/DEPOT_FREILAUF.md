<!-- coderabbit-ai-generated:v1 -->

# Depotvergleich im freien P07-Alltag

Der isolierte Vergleich in `simulation/scripts/verify-depot-freerun.mjs` beginnt mit einem gemeinsamen Trainingslauf. Danach laufen zwei Kopien desselben SQLite-Standes mit normaler Versorgung und autonomen Aufgaben weiter: Die Kontrolle nimmt den kürzesten Weg, die Erfahrungsvariante berücksichtigt die zuletzt belegte eigene Verzögerung je erreichbarem Depotzugang. Beide Endstände werden nach strikter Journalprüfung wieder geöffnet. Persönliche Spielstände werden nicht verwendet.

```bash
node simulation/scripts/verify-depot-freerun.mjs 17 --test-minutes 960
```

Die Seednummer ist optional und steht standardmäßig auf 17. `--train-minutes` und `--test-minutes` erlauben jeweils 1 bis 10.080 Minuten; die bisherigen Standardwerte sind 960 und 480. Längere Läufe und ihre strengen Kaltstarts benötigen entsprechend mehr Zeit und Speicher.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:e9e34d3e026ed44a15686644bc283fc40d7e6318a34b5ff4a376284966ef1799 -->

Die Ausgabe enthält für jede angebotene Route die Weglänge, die geschätzte Länge und den verwendeten persönlichen Ereignisbeleg. So lässt sich auch erkennen, wenn ein Beleg gegen eine verworfene Alternative die Auswahl beeinflusst. Eine andere Wegwahl allein beweist noch keinen erfolgreichen Lerntransfer; dafür müssen die tatsächlich ausgeführten Wege und ihre Folgen verglichen werden. Der Stand des bisherigen Versuchs und die fachlichen Abnahmekriterien stehen im [Umsetzungsplan](UMSETZUNGSPLAN.md#vergleich-im-regulären-p07-nachschub).

## Erweiterter Vergleich, Seed 17

Der oben genannte Lauf mit 960 Trainingsminuten und 960 Vergleichsminuten erreichte Simulationsminute 2.400. Sarah hatte bei einer Entscheidung im Training einen eigenen Beleg; dort bevorzugt die Trainingsregel jedoch auch unerprobte Wege. Im Vergleich wurden Tim und Lea eingeteilt, beide ohne passenden eigenen Beleg. Beide Varianten wählten dieselben Wege und verzeichneten je zwei Abholungen, zwei Lieferungen und eine Freigabe. Beide Endstände mit jeweils 14.032 Journalereignissen bestanden die strikte Wiederöffnung. Ein Lerntransfer im freien Alltag ist damit weiterhin offen. Der nächste Vergleich braucht ein Fenster mit einer erneuten Depotentscheidung eines Trägers, dessen eigener Beleg bereits vorliegt.

<!-- /coderabbit-ai-generated:v1 -->
