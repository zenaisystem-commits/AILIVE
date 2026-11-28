# AI Living World – Wohnraumangebote als eigenständige Vertragsgrenze

Stand: 20. November 2026. Diese Änderung knüpft an die bisherige Kandidatur an.

## Implementiert

- `domain-residential-housing.ts`: deterministische, versionierte Wohnraumangebote. Die konkrete P07-Einheit verwendet die getrennten Identitäten `main-dwelling`, `room-vacant`, `vacant-bed` und `vacant-door`. Eine neue Immobilie braucht später einen *verifizierten, journalisierten* Kapazitätseintrag; eine frei gewählte UI-Adresse genügt nicht.
- Angebote nur für `SUPPORTED` Kandidaten und nur durch den bestätigten Sponsor. Doppelangebot, falsches Zimmer, fremde Identität und Rücknahme durch Unbefugte werden abgelehnt.
- Ein Angebot wird als `ResidentialRoomOfferedV1` im bestehenden WorldStore gespeichert; Rücknahmen als `ResidentialRoomReleasedV1`. Gültigkeit: bis zu 1.440 Simulationsminuten. Es wird **kein Bewohner** angelegt, kein Bett zugeteilt und keine Haushaltsressource verändert.
- Gleiche Ereignisse müssen bei Replay dieselben verifizierten Voraussetzungen erfüllen. Veränderungen an Angebot, Zimmer, Zeit oder Identität werden durch den erwarteten Change und die Ledgerprüfung zurückgewiesen.
- `settlement-capacity.mjs` führt aktive Angebote als `heldRooms` auf und zählt ein gehaltenes Zimmer nicht länger als frei für eine weitere Kandidatur. Dashboard und Chronik zeigen die Grenze ausdrücklich an.

## Nachweise

- `test:housing:fast`: positive/negative Angebots-, Rücknahme-, Ablauf- und Manipulationsprüfungen plus Versorgungsvorprüfung.
- `test:housing:p07`: eine reale Einladung, bestätigtes Treffen, Interessensantwort, Zustimmung aller sechs Bewohner, authentifizierter Zimmerangebot-Request und vollständiges SQLite-Kaltöffnen; das Angebot und die sechs Bewohner bleiben identisch.
- Der Mac-Starter bleibt die bestehende `Starten.command`.

## Noch zu implementieren – keine falsche Erfolgsmeldung

1. Eine eigenständige **Aufnahme-Transaktion** muss den Kandidaten nach bestätigter Versorgung und Zustimmung atomar in Personen-, Scheduler-, Navigations-, Bedürfnis-, Erinnerungs- und Rechte-Register übernehmen. Die bestehenden P07-Konfigurationen sind noch auf sechs registrierte Bewohner ausgelegt. Die Büro-Rekrutierungslogik ist keine zulässige Abkürzung.
2. Die physische Wohnungsübergabe, konkrete Bett- und Schlüsselberechtigung, Versorgung am neuen Wohnort sowie Abreise/Umzug brauchen eigene validierte Ereignisse.
3. Für mehrere Häuser muss eine bestätigte Gebäudefertigstellung künftig neue Wohneinheiten in denselben WorldStore publizieren. Die heutige P07-Unit ist nur der erste Kapazitätsanbieter.
4. Ein Angebot ist noch **kein Vertrag mit beidseitiger Annahme** und kein Einzug. Die bisherigen Gastentscheidungen und das Votum erlauben das Angebot, nicht dessen automatische Erfüllung.
5. 72h-Multiseed-Verhalten, erste vollständig selbstorganisierte Markttransaktion und die spätere Stadt-/Händler-Population sind weiterhin offen.

Die technische Bewertung des Entwicklungsstands steigt durch diese begrenzte Funktion nicht automatisch auf den zuvor anvisierten Meilensteinwert von 50 %.
