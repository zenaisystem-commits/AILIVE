# DEV70d10 – Integrierter Gründer-Freilauf (Opt-in)

25.11.2026. Kein produktiver Weltzugriff, keine Standardaktivierung.

## Korrektur
Der erste V2-Freilauf scheiterte bei allen drei Seeds an einer automatischen Besuchereinladung ohne Mandat (`FOUNDER_MANDATE_REQUIRED`). `external-visitor-policy.mjs` filtert jetzt Nichtgründer im geschützten Profil aus. Ein durch die bestehende freiwillige Auswahl motivierter, verfügbarer Gründer kann ein 60-Minuten-ADMISSION-Mandat übernehmen; die Einladung bleibt eine separate Aktion. Keine Lockerung des kanonischen Gates. Legacy-Pfade unverändert. Aufnahme/Wohnraumangebote und andere geschützte Dispatchpfade sind weiterhin nicht umfassend auditiert.

## Freilaufwerkzeug
`node simulation/scripts/verify-founder-freerun.mjs 17 360 v2` (aus dem Projektroot; alternativ 41,73 und 1440/4320 Minuten; `legacy` als Vergleichsprofil). Neues temporäres SQLite-Journal pro Aufruf; explizite V1/V2-Migration nach Genesis. P07 everyday, Governance und autoDevelopment aktiv, deterministischer Gründungsdraw seed%6, keine Alpha-Home-Sondermechaniken, kein LLM. Keine HTTP-Anfragen: normaler Host-Dispatcher via `app.advance`. Stundenweise Messung, Zwischen- und End-Kaltstart mit exakter Verify-Übereinstimmung. Wasserbilanz und Hungergrenzen explizit geprüft, kanonische Journalprüfung; keine Garantie für Vollversorgung. Das Werkzeug löscht nur sein selbst erzeugtes temporäres Verzeichnis. Keine Langlauf-Resume-Funktion.

## Ergebnisse
3/3 V2-Seeds über je 360 Minuten, 6/6 Kaltstarts, 2767/2725/2728 Ereignisse. Zwei Läufe zunächst gemeinsam abgeschlossen, der dritte wegen Tool-Zeitlimit ohne finalen Bericht abgebrochen und separat vollständig wiederholt. Alle drei verzehren je vier Brote und zwei Äpfel. Endbestand Kühlschrank je 0 Brot/2 Äpfel. Hunger am Ende 52–62, stundenweise maximal 85. Seed 17 bestellt autonom Regenwasseranlage bei Minute 796; noch nicht geliefert am Ende 840. Kein Tanktransport, keine abgeschlossene Erwerbsarbeit, keine Ernte/Exporte. Seeds 41/73 nehmen bei 577 an, bis 840 null bestätigte Arbeitsminuten. Seed 17 nimmt bei 797 an. Keine Aussage über Ursache der Arbeitsblockade ohne weitere Untersuchung.

10/10 gezielte Tests (1 neuer Besuchervertragstest, 9 bestehende), 7/7 statische Gates einschließlich Runtime-Build-Fingerprint, 406 Produktionsquellcodedateien. Core unverändert.

## Nächste Abnahme
Erwerbsauftrags-Liveness: Annahme, Weg, Unterbrechungen, Arbeitsminuten und mögliche freiwillige Freigabe bei dauerhaftem Stillstand untersuchen. 24h/72h Läufe mit V2 und anschließendem Legacy-Vergleich; Wassertransport, tatsächlicher lokaler Lohn-/Warenkreislauf, verbleibende geschützte Aktionspfade. Kein produktiver Start, kein Volltest, keine Live-LLM-Verifikation. Rohmesswerte in `DEV70d10_FREERUN_EVIDENCE.json`.
