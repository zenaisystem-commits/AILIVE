# V8 – Öffentliche Begrünung in derselben Welt

Die `civicGreen`-Zustandsprojektion ist ein kleiner Teil der bestehenden `domain-v2`-Welt und keine zweite Simulation. Sie kennt eine begrenzte Arbeitsaufgabe und Beete auf fertiggestellten öffentlichen Bauten. Jeder Auftrag läuft über `world.npc(id).submit()` und wird erst nach plausibler Anwesenheit und überprüfbarer Zeit im Weltjournal wirksam.

**Bedingungen:** fertiger öffentlicher Sitzplatz/Pergola; konkrete begehbare Interaktionskachel; NPC ohne dringende Grundbedürfnisse und ohne konkurrierenden Auftrag; vorhandene Saatgutreserve (nach Verbrauch mindestens zwei Samen). Pflanzarbeit: acht belegte Arbeitsminuten, Pflege: sechs, Nachpflanzung: acht. Die erste Zeitbeobachtung zählt nicht als bereits geleistete Arbeit. Unterbrochene Arbeit kann fortgesetzt oder als blockierter Auftrag freigegeben werden.

**Wachstum:** Der Zustand ist zeitbasiert, nicht als tägliches Dekorationsereignis im Journal gespeichert. Die autoritativen Daten sind Pflanz- und Pflegezeit, Arbeitsbelege und Saatgut. Nach einem Tag ohne Pflege kommt ein Pflegebedarf auf; über längere Vernachlässigung kann ein Beet verwelken. Der Renderer erfindet weder eine Pflanzung noch einen Ertrag.

**Erweiterungspunkte:** Später können mehrere Pflanzenspezies und tatsächliche Gießwasser-/Kompostbestände als datengesteuerte Rezepte dazukommen. Der Bedarf sollte aus wahrgenommenem Zustand und gelebter Nutzung von Plätzen folgen, nicht aus einem pauschalen Timer, der überall gleichzeitig Deko auslöst. Die freiwillige Aufgabenvergabe bleibt dieselbe; nur akzeptierte Aktionen dürfen den Domänenzustand ändern.

**QA:** siehe `../QA_AUTONOME_STADT_V8_2026-11-21.md`. Insbesondere ist ein *vollständig* autonomer Pflegezyklus mit Neustart noch offen. Keine positiven Freilauf-Ergebnisse aus V7 als V8-Nachweis übernehmen.
