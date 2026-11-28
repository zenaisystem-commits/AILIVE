# AI Living World – P11: PBR-Grafik und visuelle Bauplan-Entwürfe

## Ausgangsbasis
P10 Architekturintegration, fortlaufender WorldStore unverändert. Der Nutzer stellte ein PBR-Studio zur Verfügung; daraus wurden 37 PNGs mit gültigen Hashes, Maßen und Alpha-/Nahtprüfungen exportiert. Ein zuvor entdeckter Nahtfehler wurde im mitgelieferten Offline-Studio korrigiert.

## Eingebaut
- `render/pbr-library/`: 37 PNGs, `manifest.json` mit SHA-256, Pixelmaßen, Materialkategorie.
- `tools/PBR_Studio_Seam_Fix.html`: offline nutzbarer Ursprungs-Generator.
- `render/pbr-skins.mjs`: lädt **nur 34 im Haus genutzte Assets** aus der lokalen freigegebenen Route `/pbr/`. Erzeugt keine neuen Weltobjekte und schreibt nichts nach SQLite.
- `render/sprite-assets.mjs`: bevorzugt PBR bei *exakter* Übereinstimmung von ID, Objektart und Kachelmaß; bisheriges Sprite bleibt Fallback.
- `render/material-textures.mjs`: Eiche und Küchen-Kalkstein bevorzugt aus der korrigierten PBR-Serie; P09 und Canvas bleiben Fallback.
- `render/architecture-skin.mjs`: PBR-Fenster/Türen/Wandoberflächen aus der vorhandenen Geometrie; P10-Skin bleibt Fallback. Türzustände entsprechen der bestätigten Navigation.
- `simulation/sandbox-web/server.mjs`: strikt freigegebene PBR-Dateipfade; kein generischer Verzeichniszugriff.
- `render/visual-blueprints.mjs`: **reiner, versionierter Entwurfsgenerator** für einen möglichen Marktplatz. Beschränkte Eingaben, IDs, Seeds, Kachelmaße, begehbarer Mittelkorridor, kein Überlappen, deterministische Varianten.

## Wichtige Architekturgrenze
Das visuelle Bauplanmodul erzeugt `VISUAL_PROPOSAL_NOT_CONSTRUCTED`. Es ist **kein** Stadtgenerator, kein neues Simulationsmodul und legt **keine** Marktstände in der aktiven Welt an. Für spätere autonome Bewohnerbauvorhaben fehlen noch: autorisierte Projektvorschläge, Nachbarschafts-/Grundstücksrechte, Beschlüsse, Materialbilanzen, Bauaktionen, Kollisionen, Ledger/Journaling, Persistenz von verifizierten Bauzuständen und ein explizites, prüfbares Mapping von solchen Zuständen zu visuellen Bauplänen.

## Beispiel
```js
import {createMarketVisualProposal} from './render/visual-blueprints.mjs';
const candidate=createMarketVisualProposal({id:'dorfplatz',width:36,height:24,seed:42,stallCount:12,style:'rustic',material:'oak'});
// Ergebnis: reiner Vorschlag. NICHT an einen WorldStore übergeben.
```

## Prüfung
- Gezielte Tests für 37 unveränderte PNG-SHA256, Kacheln/IDs, Türen, Wände, Boden-Fallback, deterministische visuelle Entwürfe.
- Isolierter Browser-Renderdurchlauf mit **echtem P07-Grundriss**: 34 PBR-Assets, 60 vorhandene Sprites, 10 P10-Architekturdateien geladen, keine JS-Fehler.
- Der größere 72h-Multiseed-Langlauf ist **nicht** Teil dieses Grafikpasses.
- Vorhandene `world.sqlite` ist weder geändert noch im Archiv enthalten. Es gibt keine automatische P06→P07-Migration.
