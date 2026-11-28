/** Presentation assets. Dimensions are source pixels, artwork is authored at 96 px/tile. */
export const DECOR = Object.freeze({
  'rug-kilim': {layer:'floor', label:'Kelim in Rostrot', width:672, height:480, use:'Teppich im Wohnzimmer'},
  'runner-indigo': {layer:'floor', label:'Indigoblauer Läufer', width:384, height:144, use:'Boden der Diele'},
  'lamp-linen': {layer:'fixture', light:{radius:5.2,color:[255,215,159],outdoor:false}, label:'Leinenschirm auf Messingfuß', width:96, height:144, use:'Licht in belegten Wohn- und Schlafräumen'},
  'lantern-copper': {layer:'fixture', light:{radius:4.6,color:[255,184,107],outdoor:true}, label:'Kupferlaterne', width:96, height:120, use:'Licht am Hauseingang'},
  'planter-fern': {layer:'object', label:'Farn im Tontopf', width:144, height:144, use:'Grün an der Diele'},
  'paving-stone': {layer:'ground', label:'Sandsteinpflaster', width:192, height:192, use:'Weg ab der Haustür'},
  'raised-bed-rim': {layer:'object', label:'Beetrahmen aus Lärche', width:576, height:192, use:'Einfassung vorhandener Gartenbeete'},
  'fence-oak': {layer:'boundary', label:'Eichenzaun', width:384, height:96, use:'Vorhandene südliche Grundstücksgrenze'},
  'maple-crown': {layer:'canopy', label:'Ahornkrone im Herbst', width:288, height:288, use:'Krone des vorhandenen Hofbaums'}
});
