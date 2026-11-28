export { furnishingSpent, communityReserve, earnedAllowance } from './domain-furnishing-finance.js';
/** P07 room finishes, furnishings and design experience in the world journal. */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
export declare const FURNISHING_PRODUCTS: readonly [{
    readonly id: "floor-cushion";
    readonly merchantId: "lindenwerk";
    readonly label: "Bodenkissen";
    readonly kind: "furniture";
    readonly priceCents: 360;
    readonly dailyStock: 2;
    readonly color: "#bd7045";
    readonly style: "cozy";
}, {
    readonly id: "woven-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Webteppich";
    readonly kind: "textile";
    readonly priceCents: 280;
    readonly dailyStock: 3;
    readonly color: "#698f9f";
    readonly style: "cozy";
}, {
    readonly id: "leaf-pot";
    readonly merchantId: "lindenwerk";
    readonly label: "Kleiner Pflanztopf";
    readonly kind: "decoration";
    readonly priceCents: 180;
    readonly dailyStock: 3;
    readonly color: "#7d9e5d";
    readonly style: "natural";
}, {
    readonly id: "clay-tiles";
    readonly merchantId: "farbfaden";
    readonly label: "Terrakotta-Bodenfliesen";
    readonly kind: "finish";
    readonly priceCents: 320;
    readonly dailyStock: 2;
    readonly color: "#ce8a62";
    readonly style: "classic";
}, {
    readonly id: "sage-tiles";
    readonly merchantId: "farbfaden";
    readonly label: "Salbeigrüne Bodenfliesen";
    readonly kind: "finish";
    readonly priceCents: 320;
    readonly dailyStock: 2;
    readonly color: "#8ba687";
    readonly style: "natural";
}, {
    readonly id: "round-pouf";
    readonly merchantId: "lindenwerk";
    readonly label: "Runder Sitzpouf";
    readonly kind: "furniture";
    readonly priceCents: 450;
    readonly dailyStock: 2;
    readonly color: "#a58bb8";
    readonly style: "creative";
}, {
    readonly id: "floor-tray";
    readonly merchantId: "lindenwerk";
    readonly label: "Niedriges Bodentablett";
    readonly kind: "furniture";
    readonly priceCents: 240;
    readonly dailyStock: 3;
    readonly color: "#bb8750";
    readonly style: "natural";
}, {
    readonly id: "striped-runner";
    readonly merchantId: "farbfaden";
    readonly label: "Gestreifter Läufer";
    readonly kind: "textile";
    readonly priceCents: 340;
    readonly dailyStock: 3;
    readonly color: "#bc8659";
    readonly style: "classic";
}, {
    readonly id: "round-mat";
    readonly merchantId: "farbfaden";
    readonly label: "Runde Bodenmatte";
    readonly kind: "textile";
    readonly priceCents: 260;
    readonly dailyStock: 3;
    readonly color: "#a4a779";
    readonly style: "minimal";
}, {
    readonly id: "vase-ceramic";
    readonly merchantId: "lindenwerk";
    readonly label: "Keramikvase";
    readonly kind: "decoration";
    readonly priceCents: 220;
    readonly dailyStock: 3;
    readonly color: "#a5bdc0";
    readonly style: "minimal";
}, {
    readonly id: "table-lantern";
    readonly merchantId: "lindenwerk";
    readonly label: "Dekolaterne";
    readonly kind: "decoration";
    readonly priceCents: 310;
    readonly dailyStock: 2;
    readonly color: "#d2aa63";
    readonly style: "classic";
}, {
    readonly id: "succulent-bowl";
    readonly merchantId: "lindenwerk";
    readonly label: "Sukkulentenschale";
    readonly kind: "decoration";
    readonly priceCents: 250;
    readonly dailyStock: 3;
    readonly color: "#91a767";
    readonly style: "natural";
}, {
    readonly id: "sand-tiles";
    readonly merchantId: "farbfaden";
    readonly label: "Sandfarbene Bodenfliesen";
    readonly kind: "finish";
    readonly priceCents: 320;
    readonly dailyStock: 2;
    readonly color: "#c9b795";
    readonly style: "minimal";
}, {
    readonly id: "blue-tiles";
    readonly merchantId: "farbfaden";
    readonly label: "Blaue Mosaikfliesen";
    readonly kind: "finish";
    readonly priceCents: 380;
    readonly dailyStock: 2;
    readonly color: "#638ba7";
    readonly style: "creative";
}, {
    readonly id: "oak-stool";
    readonly merchantId: "lindenwerk";
    readonly label: "Eichenhocker";
    readonly kind: "furniture";
    readonly priceCents: 490;
    readonly dailyStock: 2;
    readonly color: "#b98a58";
    readonly style: "natural";
    readonly form: "stool";
}, {
    readonly id: "steel-stool";
    readonly merchantId: "lindenwerk";
    readonly label: "Metallhocker";
    readonly kind: "furniture";
    readonly priceCents: 540;
    readonly dailyStock: 2;
    readonly color: "#86959b";
    readonly style: "industrial";
    readonly form: "stool";
}, {
    readonly id: "velvet-stool";
    readonly merchantId: "lindenwerk";
    readonly label: "Samthocker";
    readonly kind: "furniture";
    readonly priceCents: 620;
    readonly dailyStock: 2;
    readonly color: "#9b5877";
    readonly style: "classic";
    readonly form: "stool";
}, {
    readonly id: "side-table-oak";
    readonly merchantId: "lindenwerk";
    readonly label: "Eichen-Beistelltisch";
    readonly kind: "furniture";
    readonly priceCents: 690;
    readonly dailyStock: 2;
    readonly color: "#b48a62";
    readonly style: "natural";
    readonly form: "table";
}, {
    readonly id: "side-table-black";
    readonly merchantId: "lindenwerk";
    readonly label: "Schwarzer Beistelltisch";
    readonly kind: "furniture";
    readonly priceCents: 720;
    readonly dailyStock: 2;
    readonly color: "#585c60";
    readonly style: "industrial";
    readonly form: "table";
}, {
    readonly id: "side-table-white";
    readonly merchantId: "lindenwerk";
    readonly label: "Weißer Beistelltisch";
    readonly kind: "furniture";
    readonly priceCents: 680;
    readonly dailyStock: 2;
    readonly color: "#e0ddd2";
    readonly style: "minimal";
    readonly form: "table";
}, {
    readonly id: "beanbag";
    readonly merchantId: "lindenwerk";
    readonly label: "Sitzsack";
    readonly kind: "furniture";
    readonly priceCents: 640;
    readonly dailyStock: 2;
    readonly color: "#bf775d";
    readonly style: "cozy";
    readonly form: "beanbag";
}, {
    readonly id: "storage-chest";
    readonly merchantId: "lindenwerk";
    readonly label: "Kleine Holztruhe";
    readonly kind: "furniture";
    readonly priceCents: 780;
    readonly dailyStock: 2;
    readonly color: "#966940";
    readonly style: "classic";
    readonly form: "chest";
}, {
    readonly id: "open-crate";
    readonly merchantId: "lindenwerk";
    readonly label: "Holzkiste";
    readonly kind: "furniture";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#c5a36a";
    readonly style: "natural";
    readonly form: "crate";
}, {
    readonly id: "metal-crate";
    readonly merchantId: "lindenwerk";
    readonly label: "Metallbox";
    readonly kind: "furniture";
    readonly priceCents: 510;
    readonly dailyStock: 2;
    readonly color: "#7e8a94";
    readonly style: "industrial";
    readonly form: "crate";
}, {
    readonly id: "geometric-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Geometrischer Teppich";
    readonly kind: "textile";
    readonly priceCents: 420;
    readonly dailyStock: 3;
    readonly color: "#c5736d";
    readonly style: "creative";
    readonly form: "geometric";
}, {
    readonly id: "cream-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Cremefarbener Teppich";
    readonly kind: "textile";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#d6cbb7";
    readonly style: "minimal";
    readonly form: "border-rug";
}, {
    readonly id: "oriental-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Orientteppich";
    readonly kind: "textile";
    readonly priceCents: 590;
    readonly dailyStock: 2;
    readonly color: "#934d55";
    readonly style: "classic";
    readonly form: "ornate";
}, {
    readonly id: "jute-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Jutematte";
    readonly kind: "textile";
    readonly priceCents: 380;
    readonly dailyStock: 3;
    readonly color: "#b6a079";
    readonly style: "natural";
    readonly form: "jute";
}, {
    readonly id: "dark-runner";
    readonly merchantId: "farbfaden";
    readonly label: "Dunkler Läufer";
    readonly kind: "textile";
    readonly priceCents: 370;
    readonly dailyStock: 3;
    readonly color: "#56616b";
    readonly style: "industrial";
    readonly form: "runner";
}, {
    readonly id: "patchwork-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Patchworkteppich";
    readonly kind: "textile";
    readonly priceCents: 480;
    readonly dailyStock: 3;
    readonly color: "#c58b48";
    readonly style: "creative";
    readonly form: "patchwork";
}, {
    readonly id: "knit-mat";
    readonly merchantId: "farbfaden";
    readonly label: "Strickmatte";
    readonly kind: "textile";
    readonly priceCents: 340;
    readonly dailyStock: 3;
    readonly color: "#bca2ad";
    readonly style: "cozy";
    readonly form: "knit";
}, {
    readonly id: "blue-runner";
    readonly merchantId: "farbfaden";
    readonly label: "Blauer Läufer";
    readonly kind: "textile";
    readonly priceCents: 340;
    readonly dailyStock: 3;
    readonly color: "#678ca6";
    readonly style: "minimal";
    readonly form: "runner";
}, {
    readonly id: "fern-pot";
    readonly merchantId: "lindenwerk";
    readonly label: "Farn im Topf";
    readonly kind: "decoration";
    readonly priceCents: 360;
    readonly dailyStock: 3;
    readonly color: "#649563";
    readonly style: "natural";
    readonly form: "fern";
}, {
    readonly id: "cactus-pot";
    readonly merchantId: "lindenwerk";
    readonly label: "Kaktus";
    readonly kind: "decoration";
    readonly priceCents: 290;
    readonly dailyStock: 3;
    readonly color: "#799b58";
    readonly style: "minimal";
    readonly form: "cactus";
}, {
    readonly id: "flower-pot";
    readonly merchantId: "lindenwerk";
    readonly label: "Blühende Zimmerpflanze";
    readonly kind: "decoration";
    readonly priceCents: 330;
    readonly dailyStock: 3;
    readonly color: "#d98ba6";
    readonly style: "cozy";
    readonly form: "flower";
}, {
    readonly id: "bonsai";
    readonly merchantId: "lindenwerk";
    readonly label: "Bonsai";
    readonly kind: "decoration";
    readonly priceCents: 650;
    readonly dailyStock: 2;
    readonly color: "#709560";
    readonly style: "classic";
    readonly form: "bonsai";
}, {
    readonly id: "stone-bowl";
    readonly merchantId: "lindenwerk";
    readonly label: "Steinschale";
    readonly kind: "decoration";
    readonly priceCents: 310;
    readonly dailyStock: 3;
    readonly color: "#a6a8a2";
    readonly style: "minimal";
    readonly form: "bowl";
}, {
    readonly id: "fruit-bowl";
    readonly merchantId: "lindenwerk";
    readonly label: "Obstschale (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 360;
    readonly dailyStock: 3;
    readonly color: "#b97a52";
    readonly style: "cozy";
    readonly form: "fruit";
}, {
    readonly id: "glass-vase";
    readonly merchantId: "lindenwerk";
    readonly label: "Glasvase";
    readonly kind: "decoration";
    readonly priceCents: 420;
    readonly dailyStock: 3;
    readonly color: "#9bc3c6";
    readonly style: "minimal";
    readonly form: "glass";
}, {
    readonly id: "pattern-vase";
    readonly merchantId: "lindenwerk";
    readonly label: "Gemusterte Vase";
    readonly kind: "decoration";
    readonly priceCents: 460;
    readonly dailyStock: 3;
    readonly color: "#c98751";
    readonly style: "creative";
    readonly form: "vase";
}, {
    readonly id: "candle-set";
    readonly merchantId: "lindenwerk";
    readonly label: "Kerzenset (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 250;
    readonly dailyStock: 3;
    readonly color: "#dfc8a0";
    readonly style: "cozy";
    readonly form: "candles";
}, {
    readonly id: "sculpture";
    readonly merchantId: "lindenwerk";
    readonly label: "Abstrakte Skulptur";
    readonly kind: "decoration";
    readonly priceCents: 550;
    readonly dailyStock: 2;
    readonly color: "#c08e60";
    readonly style: "creative";
    readonly form: "sculpture";
}, {
    readonly id: "book-stack";
    readonly merchantId: "lindenwerk";
    readonly label: "Bücherstapel (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#895b60";
    readonly style: "classic";
    readonly form: "books";
}, {
    readonly id: "record-stack";
    readonly merchantId: "lindenwerk";
    readonly label: "Schallplatten (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 490;
    readonly dailyStock: 2;
    readonly color: "#5f6674";
    readonly style: "creative";
    readonly form: "records";
}, {
    readonly id: "desk-clock";
    readonly merchantId: "lindenwerk";
    readonly label: "Tischuhr (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 420;
    readonly dailyStock: 3;
    readonly color: "#b7a274";
    readonly style: "classic";
    readonly form: "clock";
}, {
    readonly id: "metal-lantern";
    readonly merchantId: "lindenwerk";
    readonly label: "Metalllaterne (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 430;
    readonly dailyStock: 3;
    readonly color: "#75848d";
    readonly style: "industrial";
    readonly form: "lantern";
}, {
    readonly id: "woven-basket";
    readonly merchantId: "lindenwerk";
    readonly label: "Flechtkorb (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 310;
    readonly dailyStock: 3;
    readonly color: "#b8955f";
    readonly style: "natural";
    readonly form: "basket";
}, {
    readonly id: "photo-frame";
    readonly merchantId: "lindenwerk";
    readonly label: "Bilderrahmen (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 300;
    readonly dailyStock: 3;
    readonly color: "#b28b7a";
    readonly style: "cozy";
    readonly form: "frame";
}, {
    readonly id: "oak-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Eichenoptik-Boden";
    readonly kind: "finish";
    readonly priceCents: 450;
    readonly dailyStock: 3;
    readonly color: "#b68b58";
    readonly style: "natural";
    readonly form: "planks";
}, {
    readonly id: "walnut-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Nussbaumoptik-Boden";
    readonly kind: "finish";
    readonly priceCents: 490;
    readonly dailyStock: 2;
    readonly color: "#805e44";
    readonly style: "classic";
    readonly form: "planks";
}, {
    readonly id: "concrete-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Betonoptik-Boden";
    readonly kind: "finish";
    readonly priceCents: 340;
    readonly dailyStock: 3;
    readonly color: "#92979a";
    readonly style: "industrial";
    readonly form: "concrete";
}, {
    readonly id: "white-tiles";
    readonly merchantId: "farbfaden";
    readonly label: "Weiße Bodenfliesen";
    readonly kind: "finish";
    readonly priceCents: 350;
    readonly dailyStock: 3;
    readonly color: "#dad8ce";
    readonly style: "minimal";
    readonly form: "tiles";
}, {
    readonly id: "pattern-tiles";
    readonly merchantId: "farbfaden";
    readonly label: "Bunte Zierfliesen";
    readonly kind: "finish";
    readonly priceCents: 440;
    readonly dailyStock: 3;
    readonly color: "#c38c69";
    readonly style: "creative";
    readonly form: "pattern-tiles";
}, {
    readonly id: "cork-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Korkoptik-Boden";
    readonly kind: "finish";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#c2a176";
    readonly style: "cozy";
    readonly form: "cork";
}, {
    readonly id: "loft-wire-stool";
    readonly merchantId: "lindenwerk";
    readonly label: "Drahtgestell-Hocker";
    readonly kind: "furniture";
    readonly priceCents: 590;
    readonly dailyStock: 2;
    readonly color: "#62696d";
    readonly style: "loft";
    readonly form: "wire-stool";
}, {
    readonly id: "loft-steel-table";
    readonly merchantId: "lindenwerk";
    readonly label: "Stahl-Beistelltisch";
    readonly kind: "furniture";
    readonly priceCents: 730;
    readonly dailyStock: 2;
    readonly color: "#474d52";
    readonly style: "loft";
    readonly form: "metal-table";
}, {
    readonly id: "loft-locker";
    readonly merchantId: "lindenwerk";
    readonly label: "Mini-Stahlspind (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 710;
    readonly dailyStock: 3;
    readonly color: "#48565b";
    readonly style: "loft";
    readonly form: "locker";
}, {
    readonly id: "loft-cage-lamp";
    readonly merchantId: "lindenwerk";
    readonly label: "Käfigleuchte (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 490;
    readonly dailyStock: 3;
    readonly color: "#c4a16c";
    readonly style: "loft";
    readonly form: "cage-lamp";
}, {
    readonly id: "loft-print";
    readonly merchantId: "lindenwerk";
    readonly label: "Schwarzweiß-Stadtfotografie";
    readonly kind: "decoration";
    readonly priceCents: 360;
    readonly dailyStock: 3;
    readonly color: "#68727b";
    readonly style: "loft";
    readonly form: "poster";
}, {
    readonly id: "loft-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Graphit-Teppich";
    readonly kind: "textile";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#434b50";
    readonly style: "loft";
    readonly form: "grid-rug";
}, {
    readonly id: "loft-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Dunkler Betonboden";
    readonly kind: "finish";
    readonly priceCents: 420;
    readonly dailyStock: 3;
    readonly color: "#565d61";
    readonly style: "loft";
    readonly form: "slab";
}, {
    readonly id: "loft-clock";
    readonly merchantId: "lindenwerk";
    readonly label: "Industrie-Wanduhr (Standdeko)";
    readonly kind: "decoration";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#9ea6aa";
    readonly style: "loft";
    readonly form: "dial";
}, {
    readonly id: "modern-cube";
    readonly merchantId: "lindenwerk";
    readonly label: "Schwebender Look: Kubushocker";
    readonly kind: "furniture";
    readonly priceCents: 630;
    readonly dailyStock: 2;
    readonly color: "#d5d0c6";
    readonly style: "contemporary";
    readonly form: "cube";
}, {
    readonly id: "modern-table";
    readonly merchantId: "lindenwerk";
    readonly label: "Travertin-Beistelltisch";
    readonly kind: "furniture";
    readonly priceCents: 760;
    readonly dailyStock: 2;
    readonly color: "#bfb4a2";
    readonly style: "contemporary";
    readonly form: "plinth-table";
}, {
    readonly id: "modern-lamp";
    readonly merchantId: "lindenwerk";
    readonly label: "Pilzleuchte (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 550;
    readonly dailyStock: 3;
    readonly color: "#d7d2c6";
    readonly style: "contemporary";
    readonly form: "dome-lamp";
}, {
    readonly id: "modern-vase";
    readonly merchantId: "lindenwerk";
    readonly label: "Schwarzes Designobjekt";
    readonly kind: "decoration";
    readonly priceCents: 440;
    readonly dailyStock: 3;
    readonly color: "#303538";
    readonly style: "contemporary";
    readonly form: "ring";
}, {
    readonly id: "modern-print";
    readonly merchantId: "lindenwerk";
    readonly label: "Architekturprint";
    readonly kind: "decoration";
    readonly priceCents: 350;
    readonly dailyStock: 3;
    readonly color: "#b0a79a";
    readonly style: "contemporary";
    readonly form: "poster";
}, {
    readonly id: "modern-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Monochrom-Teppich";
    readonly kind: "textile";
    readonly priceCents: 460;
    readonly dailyStock: 3;
    readonly color: "#aaa9a1";
    readonly style: "contemporary";
    readonly form: "line-rug";
}, {
    readonly id: "modern-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Großformat-Steinfliesen";
    readonly kind: "finish";
    readonly priceCents: 520;
    readonly dailyStock: 3;
    readonly color: "#bdbcb6";
    readonly style: "contemporary";
    readonly form: "slab";
}, {
    readonly id: "modern-tray";
    readonly merchantId: "lindenwerk";
    readonly label: "Rauchglas-Tablett";
    readonly kind: "furniture";
    readonly priceCents: 450;
    readonly dailyStock: 2;
    readonly color: "#777e80";
    readonly style: "contemporary";
    readonly form: "glass-tray";
}, {
    readonly id: "brutal-cube";
    readonly merchantId: "lindenwerk";
    readonly label: "Betonhocker";
    readonly kind: "furniture";
    readonly priceCents: 560;
    readonly dailyStock: 2;
    readonly color: "#8e9294";
    readonly style: "brutalist";
    readonly form: "cube";
}, {
    readonly id: "brutal-table";
    readonly merchantId: "lindenwerk";
    readonly label: "Monolith-Beistelltisch";
    readonly kind: "furniture";
    readonly priceCents: 730;
    readonly dailyStock: 2;
    readonly color: "#777b7e";
    readonly style: "brutalist";
    readonly form: "plinth-table";
}, {
    readonly id: "brutal-sculpture";
    readonly merchantId: "lindenwerk";
    readonly label: "Architektur-Monolith";
    readonly kind: "decoration";
    readonly priceCents: 490;
    readonly dailyStock: 3;
    readonly color: "#a3a6a6";
    readonly style: "brutalist";
    readonly form: "monolith";
}, {
    readonly id: "brutal-lamp";
    readonly merchantId: "lindenwerk";
    readonly label: "Beton-Lichtobjekt (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 480;
    readonly dailyStock: 3;
    readonly color: "#858a89";
    readonly style: "brutalist";
    readonly form: "bar-lamp";
}, {
    readonly id: "brutal-print";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutalismus-Fotoprint";
    readonly kind: "decoration";
    readonly priceCents: 340;
    readonly dailyStock: 3;
    readonly color: "#7e8388";
    readonly style: "brutalist";
    readonly form: "poster";
}, {
    readonly id: "brutal-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Asphalt-Teppich";
    readonly kind: "textile";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#343b40";
    readonly style: "brutalist";
    readonly form: "line-rug";
}, {
    readonly id: "brutal-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Sichtbetonplatten";
    readonly kind: "finish";
    readonly priceCents: 410;
    readonly dailyStock: 3;
    readonly color: "#999c9d";
    readonly style: "brutalist";
    readonly form: "slab";
}, {
    readonly id: "brutal-bowl";
    readonly merchantId: "lindenwerk";
    readonly label: "Steinobjekt, anthrazit";
    readonly kind: "decoration";
    readonly priceCents: 350;
    readonly dailyStock: 3;
    readonly color: "#50565a";
    readonly style: "brutalist";
    readonly form: "ring";
}, {
    readonly id: "mid-stool";
    readonly merchantId: "lindenwerk";
    readonly label: "Kognak-Sitzhocker";
    readonly kind: "furniture";
    readonly priceCents: 660;
    readonly dailyStock: 2;
    readonly color: "#a56b3e";
    readonly style: "midcentury";
    readonly form: "wire-stool";
}, {
    readonly id: "mid-table";
    readonly merchantId: "lindenwerk";
    readonly label: "Nussbaum-Nierentisch";
    readonly kind: "furniture";
    readonly priceCents: 740;
    readonly dailyStock: 2;
    readonly color: "#8d5a40";
    readonly style: "midcentury";
    readonly form: "kidney-table";
}, {
    readonly id: "mid-lamp";
    readonly merchantId: "lindenwerk";
    readonly label: "Messing-Kugelleuchte (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 520;
    readonly dailyStock: 3;
    readonly color: "#b8a16d";
    readonly style: "midcentury";
    readonly form: "dome-lamp";
}, {
    readonly id: "mid-record";
    readonly merchantId: "lindenwerk";
    readonly label: "Plattenspieler (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 760;
    readonly dailyStock: 3;
    readonly color: "#85583d";
    readonly style: "midcentury";
    readonly form: "turntable";
}, {
    readonly id: "mid-print";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro-Grafik";
    readonly kind: "decoration";
    readonly priceCents: 370;
    readonly dailyStock: 3;
    readonly color: "#b66a45";
    readonly style: "midcentury";
    readonly form: "poster";
}, {
    readonly id: "mid-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Retro-Bogen-Teppich";
    readonly kind: "textile";
    readonly priceCents: 480;
    readonly dailyStock: 3;
    readonly color: "#b0915d";
    readonly style: "midcentury";
    readonly form: "arc-rug";
}, {
    readonly id: "mid-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Dunkles Fischgrätparkett";
    readonly kind: "finish";
    readonly priceCents: 550;
    readonly dailyStock: 3;
    readonly color: "#74513d";
    readonly style: "midcentury";
    readonly form: "herringbone";
}, {
    readonly id: "mid-clock";
    readonly merchantId: "lindenwerk";
    readonly label: "Design-Tischuhr";
    readonly kind: "decoration";
    readonly priceCents: 440;
    readonly dailyStock: 3;
    readonly color: "#aa8653";
    readonly style: "midcentury";
    readonly form: "dial";
}, {
    readonly id: "tech-stool";
    readonly merchantId: "lindenwerk";
    readonly label: "Schwarzer Studiohocker";
    readonly kind: "furniture";
    readonly priceCents: 620;
    readonly dailyStock: 2;
    readonly color: "#30373e";
    readonly style: "studio";
    readonly form: "wire-stool";
}, {
    readonly id: "tech-table";
    readonly merchantId: "lindenwerk";
    readonly label: "Kompakter Carbon-Beistelltisch";
    readonly kind: "furniture";
    readonly priceCents: 750;
    readonly dailyStock: 2;
    readonly color: "#313b46";
    readonly style: "studio";
    readonly form: "metal-table";
}, {
    readonly id: "tech-speaker";
    readonly merchantId: "lindenwerk";
    readonly label: "Studiomonitor (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 730;
    readonly dailyStock: 3;
    readonly color: "#363f49";
    readonly style: "studio";
    readonly form: "speaker";
}, {
    readonly id: "tech-controller";
    readonly merchantId: "lindenwerk";
    readonly label: "MIDI-Controller (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 690;
    readonly dailyStock: 3;
    readonly color: "#505966";
    readonly style: "studio";
    readonly form: "controller";
}, {
    readonly id: "tech-light";
    readonly merchantId: "lindenwerk";
    readonly label: "LED-Lichtobjekt (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 490;
    readonly dailyStock: 3;
    readonly color: "#468da8";
    readonly style: "studio";
    readonly form: "bar-lamp";
}, {
    readonly id: "tech-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Studio-Matte";
    readonly kind: "textile";
    readonly priceCents: 430;
    readonly dailyStock: 3;
    readonly color: "#394a59";
    readonly style: "studio";
    readonly form: "grid-rug";
}, {
    readonly id: "tech-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Dunkler Vinylboden";
    readonly kind: "finish";
    readonly priceCents: 460;
    readonly dailyStock: 3;
    readonly color: "#46505b";
    readonly style: "studio";
    readonly form: "slab";
}, {
    readonly id: "tech-headphones";
    readonly merchantId: "lindenwerk";
    readonly label: "Kopfhörer (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 450;
    readonly dailyStock: 3;
    readonly color: "#59616b";
    readonly style: "studio";
    readonly form: "headphones";
}, {
    readonly id: "gallery-stool";
    readonly merchantId: "lindenwerk";
    readonly label: "Kobaltblauer Designhocker";
    readonly kind: "furniture";
    readonly priceCents: 650;
    readonly dailyStock: 2;
    readonly color: "#426b9e";
    readonly style: "gallery";
    readonly form: "cube";
}, {
    readonly id: "gallery-table";
    readonly merchantId: "lindenwerk";
    readonly label: "Roter Metall-Beistelltisch";
    readonly kind: "furniture";
    readonly priceCents: 710;
    readonly dailyStock: 2;
    readonly color: "#a54d43";
    readonly style: "gallery";
    readonly form: "metal-table";
}, {
    readonly id: "gallery-art";
    readonly merchantId: "lindenwerk";
    readonly label: "Abstraktes Kunstobjekt";
    readonly kind: "decoration";
    readonly priceCents: 530;
    readonly dailyStock: 3;
    readonly color: "#b25742";
    readonly style: "gallery";
    readonly form: "monolith";
}, {
    readonly id: "gallery-print";
    readonly merchantId: "lindenwerk";
    readonly label: "Typografie-Kunstprint";
    readonly kind: "decoration";
    readonly priceCents: 380;
    readonly dailyStock: 3;
    readonly color: "#cbaf73";
    readonly style: "gallery";
    readonly form: "poster";
}, {
    readonly id: "gallery-lamp";
    readonly merchantId: "lindenwerk";
    readonly label: "Skulpturleuchte (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 560;
    readonly dailyStock: 3;
    readonly color: "#b66c44";
    readonly style: "gallery";
    readonly form: "bar-lamp";
}, {
    readonly id: "gallery-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Grafischer Bauhaus-Teppich";
    readonly kind: "textile";
    readonly priceCents: 480;
    readonly dailyStock: 3;
    readonly color: "#baab8b";
    readonly style: "gallery";
    readonly form: "arc-rug";
}, {
    readonly id: "gallery-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Terrazzo, monochrom";
    readonly kind: "finish";
    readonly priceCents: 510;
    readonly dailyStock: 3;
    readonly color: "#a9a7a0";
    readonly style: "gallery";
    readonly form: "terrazzo";
}, {
    readonly id: "gallery-frame";
    readonly merchantId: "lindenwerk";
    readonly label: "Gerahmte Farbflächen";
    readonly kind: "decoration";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#517d88";
    readonly style: "gallery";
    readonly form: "poster";
}, {
    readonly id: "loft-snake";
    readonly merchantId: "lindenwerk";
    readonly label: "Sansevieria · schwarzer Topf";
    readonly kind: "decoration";
    readonly priceCents: 420;
    readonly dailyStock: 3;
    readonly color: "#38494a";
    readonly style: "loft";
    readonly form: "planter";
}, {
    readonly id: "cont-monstera";
    readonly merchantId: "lindenwerk";
    readonly label: "Monstera · Steinzeug";
    readonly kind: "decoration";
    readonly priceCents: 580;
    readonly dailyStock: 3;
    readonly color: "#b2aba1";
    readonly style: "contemporary";
    readonly form: "planter";
}, {
    readonly id: "brutal-agave";
    readonly merchantId: "lindenwerk";
    readonly label: "Agave · Betonwürfel";
    readonly kind: "decoration";
    readonly priceCents: 490;
    readonly dailyStock: 3;
    readonly color: "#777b78";
    readonly style: "brutalist";
    readonly form: "planter";
}, {
    readonly id: "mid-rubber";
    readonly merchantId: "lindenwerk";
    readonly label: "Gummibaum · Nussbaumtopf";
    readonly kind: "decoration";
    readonly priceCents: 530;
    readonly dailyStock: 3;
    readonly color: "#976a49";
    readonly style: "midcentury";
    readonly form: "planter";
}, {
    readonly id: "studio-palm";
    readonly merchantId: "lindenwerk";
    readonly label: "Zierpalme · Graphit";
    readonly kind: "decoration";
    readonly priceCents: 560;
    readonly dailyStock: 3;
    readonly color: "#333b43";
    readonly style: "studio";
    readonly form: "planter";
}, {
    readonly id: "gallery-plant";
    readonly merchantId: "lindenwerk";
    readonly label: "Strelitzie · Kobalt";
    readonly kind: "decoration";
    readonly priceCents: 590;
    readonly dailyStock: 3;
    readonly color: "#426b9e";
    readonly style: "gallery";
    readonly form: "planter";
}, {
    readonly id: "loft-tripod";
    readonly merchantId: "lindenwerk";
    readonly label: "Stativleuchte (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 690;
    readonly dailyStock: 3;
    readonly color: "#4c5358";
    readonly style: "loft";
    readonly form: "floor-light";
}, {
    readonly id: "cont-arc";
    readonly merchantId: "lindenwerk";
    readonly label: "Bogenleuchte (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 730;
    readonly dailyStock: 3;
    readonly color: "#c1bdb1";
    readonly style: "contemporary";
    readonly form: "floor-light";
}, {
    readonly id: "brutal-tube";
    readonly merchantId: "lindenwerk";
    readonly label: "Beton-Lichtstele (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 620;
    readonly dailyStock: 3;
    readonly color: "#969a9a";
    readonly style: "brutalist";
    readonly form: "floor-light";
}, {
    readonly id: "mid-shade";
    readonly merchantId: "lindenwerk";
    readonly label: "Messing-Schirmleuchte (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 670;
    readonly dailyStock: 3;
    readonly color: "#b39355";
    readonly style: "midcentury";
    readonly form: "floor-light";
}, {
    readonly id: "studio-tube";
    readonly merchantId: "lindenwerk";
    readonly label: "RGB-Lichtstab (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 570;
    readonly dailyStock: 3;
    readonly color: "#528fae";
    readonly style: "studio";
    readonly form: "floor-light";
}, {
    readonly id: "gallery-orb";
    readonly merchantId: "lindenwerk";
    readonly label: "Kugellicht (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 610;
    readonly dailyStock: 3;
    readonly color: "#ac5444";
    readonly style: "gallery";
    readonly form: "floor-light";
}, {
    readonly id: "loft-radio";
    readonly merchantId: "lindenwerk";
    readonly label: "Industrieradio (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 590;
    readonly dailyStock: 3;
    readonly color: "#555c60";
    readonly style: "loft";
    readonly form: "device";
}, {
    readonly id: "cont-display";
    readonly merchantId: "lindenwerk";
    readonly label: "Smart Display (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 740;
    readonly dailyStock: 3;
    readonly color: "#b4bdc0";
    readonly style: "contemporary";
    readonly form: "device";
}, {
    readonly id: "brutal-radio";
    readonly merchantId: "lindenwerk";
    readonly label: "Beton-Lautsprecher (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 690;
    readonly dailyStock: 3;
    readonly color: "#777d80";
    readonly style: "brutalist";
    readonly form: "device";
}, {
    readonly id: "mid-camera";
    readonly merchantId: "lindenwerk";
    readonly label: "Analogkamera (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 660;
    readonly dailyStock: 3;
    readonly color: "#99734f";
    readonly style: "midcentury";
    readonly form: "device";
}, {
    readonly id: "studio-console";
    readonly merchantId: "lindenwerk";
    readonly label: "Spielekonsole (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 780;
    readonly dailyStock: 3;
    readonly color: "#444b57";
    readonly style: "studio";
    readonly form: "device";
}, {
    readonly id: "gallery-radio";
    readonly merchantId: "lindenwerk";
    readonly label: "Designradio (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 630;
    readonly dailyStock: 3;
    readonly color: "#b45543";
    readonly style: "gallery";
    readonly form: "device";
}, {
    readonly id: "loft-chair";
    readonly merchantId: "lindenwerk";
    readonly label: "Stahl-Loungehocker";
    readonly kind: "furniture";
    readonly priceCents: 740;
    readonly dailyStock: 3;
    readonly color: "#535c62";
    readonly style: "loft";
    readonly form: "compact-seat";
}, {
    readonly id: "cont-chair";
    readonly merchantId: "lindenwerk";
    readonly label: "Kompakter Bouclé-Sitz";
    readonly kind: "furniture";
    readonly priceCents: 760;
    readonly dailyStock: 3;
    readonly color: "#c1beb3";
    readonly style: "contemporary";
    readonly form: "compact-seat";
}, {
    readonly id: "brutal-bench";
    readonly merchantId: "lindenwerk";
    readonly label: "Beton-Sitzblock";
    readonly kind: "furniture";
    readonly priceCents: 690;
    readonly dailyStock: 3;
    readonly color: "#92928b";
    readonly style: "brutalist";
    readonly form: "compact-seat";
}, {
    readonly id: "mid-chair";
    readonly merchantId: "lindenwerk";
    readonly label: "Kognak-Ledersitz";
    readonly kind: "furniture";
    readonly priceCents: 780;
    readonly dailyStock: 3;
    readonly color: "#a66b41";
    readonly style: "midcentury";
    readonly form: "compact-seat";
}, {
    readonly id: "studio-chair";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio-Sitzhocker";
    readonly kind: "furniture";
    readonly priceCents: 710;
    readonly dailyStock: 3;
    readonly color: "#303c4a";
    readonly style: "studio";
    readonly form: "compact-seat";
}, {
    readonly id: "gallery-chair";
    readonly merchantId: "lindenwerk";
    readonly label: "Kobalt-Designsitz";
    readonly kind: "furniture";
    readonly priceCents: 720;
    readonly dailyStock: 3;
    readonly color: "#426ea7";
    readonly style: "gallery";
    readonly form: "compact-seat";
}, {
    readonly id: "loft-wire";
    readonly merchantId: "lindenwerk";
    readonly label: "Drahtskulptur";
    readonly kind: "decoration";
    readonly priceCents: 370;
    readonly dailyStock: 3;
    readonly color: "#69787f";
    readonly style: "loft";
    readonly form: "art-object";
}, {
    readonly id: "cont-vessel";
    readonly merchantId: "lindenwerk";
    readonly label: "Rauchglas-Skulptur";
    readonly kind: "decoration";
    readonly priceCents: 460;
    readonly dailyStock: 3;
    readonly color: "#859c9f";
    readonly style: "contemporary";
    readonly form: "art-object";
}, {
    readonly id: "brutal-arch";
    readonly merchantId: "lindenwerk";
    readonly label: "Beton-Bogenskulptur";
    readonly kind: "decoration";
    readonly priceCents: 470;
    readonly dailyStock: 3;
    readonly color: "#9c9d95";
    readonly style: "brutalist";
    readonly form: "art-object";
}, {
    readonly id: "mid-mask";
    readonly merchantId: "lindenwerk";
    readonly label: "Abstrakte Holzplastik";
    readonly kind: "decoration";
    readonly priceCents: 440;
    readonly dailyStock: 3;
    readonly color: "#a6744c";
    readonly style: "midcentury";
    readonly form: "art-object";
}, {
    readonly id: "studio-figure";
    readonly merchantId: "lindenwerk";
    readonly label: "Chrom-Designfigur";
    readonly kind: "decoration";
    readonly priceCents: 550;
    readonly dailyStock: 3;
    readonly color: "#a5b1bb";
    readonly style: "studio";
    readonly form: "art-object";
}, {
    readonly id: "gallery-stack";
    readonly merchantId: "lindenwerk";
    readonly label: "Bauhaus-Farbskulptur";
    readonly kind: "decoration";
    readonly priceCents: 490;
    readonly dailyStock: 3;
    readonly color: "#b45241";
    readonly style: "gallery";
    readonly form: "art-object";
}, {
    readonly id: "loft-mat";
    readonly merchantId: "farbfaden";
    readonly label: "Graphit-Läufer";
    readonly kind: "textile";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#4a5358";
    readonly style: "loft";
    readonly form: "modern-mat";
}, {
    readonly id: "cont-mat";
    readonly merchantId: "farbfaden";
    readonly label: "Sandfarbener Ovalteppich";
    readonly kind: "textile";
    readonly priceCents: 440;
    readonly dailyStock: 3;
    readonly color: "#bab4a5";
    readonly style: "contemporary";
    readonly form: "modern-mat";
}, {
    readonly id: "brutal-mat";
    readonly merchantId: "farbfaden";
    readonly label: "Asymmetrische Betonoptik-Matte";
    readonly kind: "textile";
    readonly priceCents: 410;
    readonly dailyStock: 3;
    readonly color: "#929794";
    readonly style: "brutalist";
    readonly form: "modern-mat";
}, {
    readonly id: "mid-mat";
    readonly merchantId: "farbfaden";
    readonly label: "Retro-Wellen-Teppich";
    readonly kind: "textile";
    readonly priceCents: 480;
    readonly dailyStock: 3;
    readonly color: "#a8754e";
    readonly style: "midcentury";
    readonly form: "modern-mat";
}, {
    readonly id: "studio-mat";
    readonly merchantId: "farbfaden";
    readonly label: "Akustik-Designmatte";
    readonly kind: "textile";
    readonly priceCents: 430;
    readonly dailyStock: 3;
    readonly color: "#455b70";
    readonly style: "studio";
    readonly form: "modern-mat";
}, {
    readonly id: "gallery-mat";
    readonly merchantId: "farbfaden";
    readonly label: "Grafischer Farbteppich";
    readonly kind: "textile";
    readonly priceCents: 450;
    readonly dailyStock: 3;
    readonly color: "#b65a45";
    readonly style: "gallery";
    readonly form: "modern-mat";
}, {
    readonly id: "loft-full-sofa";
    readonly merchantId: "lindenwerk";
    readonly label: "Loft · Sofa";
    readonly kind: "furniture";
    readonly priceCents: 1600;
    readonly dailyStock: 2;
    readonly color: "#525b61";
    readonly style: "loft";
    readonly form: "full-sofa";
}, {
    readonly id: "loft-full-coffee";
    readonly merchantId: "lindenwerk";
    readonly label: "Loft · Couchtisch";
    readonly kind: "furniture";
    readonly priceCents: 900;
    readonly dailyStock: 2;
    readonly color: "#525b61";
    readonly style: "loft";
    readonly form: "full-coffee";
}, {
    readonly id: "loft-full-bed";
    readonly merchantId: "lindenwerk";
    readonly label: "Loft · Doppelbett";
    readonly kind: "furniture";
    readonly priceCents: 2200;
    readonly dailyStock: 2;
    readonly color: "#525b61";
    readonly style: "loft";
    readonly form: "full-bed";
}, {
    readonly id: "loft-full-cabinet";
    readonly merchantId: "lindenwerk";
    readonly label: "Loft · Sideboard";
    readonly kind: "furniture";
    readonly priceCents: 1300;
    readonly dailyStock: 2;
    readonly color: "#525b61";
    readonly style: "loft";
    readonly form: "full-cabinet";
}, {
    readonly id: "loft-full-kitchen";
    readonly merchantId: "lindenwerk";
    readonly label: "Loft · Küchenmodul";
    readonly kind: "furniture";
    readonly priceCents: 2400;
    readonly dailyStock: 2;
    readonly color: "#525b61";
    readonly style: "loft";
    readonly form: "full-kitchen";
}, {
    readonly id: "loft-full-vanity";
    readonly merchantId: "lindenwerk";
    readonly label: "Loft · Waschtisch";
    readonly kind: "furniture";
    readonly priceCents: 1800;
    readonly dailyStock: 2;
    readonly color: "#525b61";
    readonly style: "loft";
    readonly form: "full-vanity";
}, {
    readonly id: "loft-full-desk";
    readonly merchantId: "lindenwerk";
    readonly label: "Loft · Schreibtisch";
    readonly kind: "furniture";
    readonly priceCents: 1400;
    readonly dailyStock: 2;
    readonly color: "#525b61";
    readonly style: "loft";
    readonly form: "full-desk";
}, {
    readonly id: "loft-full-bench";
    readonly merchantId: "lindenwerk";
    readonly label: "Loft · Trainingsbank";
    readonly kind: "furniture";
    readonly priceCents: 1200;
    readonly dailyStock: 2;
    readonly color: "#525b61";
    readonly style: "loft";
    readonly form: "full-bench";
}, {
    readonly id: "contemporary-full-sofa";
    readonly merchantId: "lindenwerk";
    readonly label: "Contemporary · Sofa";
    readonly kind: "furniture";
    readonly priceCents: 1670;
    readonly dailyStock: 2;
    readonly color: "#b8b6aa";
    readonly style: "contemporary";
    readonly form: "full-sofa";
}, {
    readonly id: "contemporary-full-coffee";
    readonly merchantId: "lindenwerk";
    readonly label: "Contemporary · Couchtisch";
    readonly kind: "furniture";
    readonly priceCents: 970;
    readonly dailyStock: 2;
    readonly color: "#b8b6aa";
    readonly style: "contemporary";
    readonly form: "full-coffee";
}, {
    readonly id: "contemporary-full-bed";
    readonly merchantId: "lindenwerk";
    readonly label: "Contemporary · Doppelbett";
    readonly kind: "furniture";
    readonly priceCents: 2270;
    readonly dailyStock: 2;
    readonly color: "#b8b6aa";
    readonly style: "contemporary";
    readonly form: "full-bed";
}, {
    readonly id: "contemporary-full-cabinet";
    readonly merchantId: "lindenwerk";
    readonly label: "Contemporary · Sideboard";
    readonly kind: "furniture";
    readonly priceCents: 1370;
    readonly dailyStock: 2;
    readonly color: "#b8b6aa";
    readonly style: "contemporary";
    readonly form: "full-cabinet";
}, {
    readonly id: "contemporary-full-kitchen";
    readonly merchantId: "lindenwerk";
    readonly label: "Contemporary · Küchenmodul";
    readonly kind: "furniture";
    readonly priceCents: 2470;
    readonly dailyStock: 2;
    readonly color: "#b8b6aa";
    readonly style: "contemporary";
    readonly form: "full-kitchen";
}, {
    readonly id: "contemporary-full-vanity";
    readonly merchantId: "lindenwerk";
    readonly label: "Contemporary · Waschtisch";
    readonly kind: "furniture";
    readonly priceCents: 1870;
    readonly dailyStock: 2;
    readonly color: "#b8b6aa";
    readonly style: "contemporary";
    readonly form: "full-vanity";
}, {
    readonly id: "contemporary-full-desk";
    readonly merchantId: "lindenwerk";
    readonly label: "Contemporary · Schreibtisch";
    readonly kind: "furniture";
    readonly priceCents: 1470;
    readonly dailyStock: 2;
    readonly color: "#b8b6aa";
    readonly style: "contemporary";
    readonly form: "full-desk";
}, {
    readonly id: "contemporary-full-bench";
    readonly merchantId: "lindenwerk";
    readonly label: "Contemporary · Trainingsbank";
    readonly kind: "furniture";
    readonly priceCents: 1270;
    readonly dailyStock: 2;
    readonly color: "#b8b6aa";
    readonly style: "contemporary";
    readonly form: "full-bench";
}, {
    readonly id: "brutalist-full-sofa";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutal · Sofa";
    readonly kind: "furniture";
    readonly priceCents: 1740;
    readonly dailyStock: 2;
    readonly color: "#8e9291";
    readonly style: "brutalist";
    readonly form: "full-sofa";
}, {
    readonly id: "brutalist-full-coffee";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutal · Couchtisch";
    readonly kind: "furniture";
    readonly priceCents: 1040;
    readonly dailyStock: 2;
    readonly color: "#8e9291";
    readonly style: "brutalist";
    readonly form: "full-coffee";
}, {
    readonly id: "brutalist-full-bed";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutal · Doppelbett";
    readonly kind: "furniture";
    readonly priceCents: 2340;
    readonly dailyStock: 2;
    readonly color: "#8e9291";
    readonly style: "brutalist";
    readonly form: "full-bed";
}, {
    readonly id: "brutalist-full-cabinet";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutal · Sideboard";
    readonly kind: "furniture";
    readonly priceCents: 1440;
    readonly dailyStock: 2;
    readonly color: "#8e9291";
    readonly style: "brutalist";
    readonly form: "full-cabinet";
}, {
    readonly id: "brutalist-full-kitchen";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutal · Küchenmodul";
    readonly kind: "furniture";
    readonly priceCents: 2540;
    readonly dailyStock: 2;
    readonly color: "#8e9291";
    readonly style: "brutalist";
    readonly form: "full-kitchen";
}, {
    readonly id: "brutalist-full-vanity";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutal · Waschtisch";
    readonly kind: "furniture";
    readonly priceCents: 1940;
    readonly dailyStock: 2;
    readonly color: "#8e9291";
    readonly style: "brutalist";
    readonly form: "full-vanity";
}, {
    readonly id: "brutalist-full-desk";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutal · Schreibtisch";
    readonly kind: "furniture";
    readonly priceCents: 1540;
    readonly dailyStock: 2;
    readonly color: "#8e9291";
    readonly style: "brutalist";
    readonly form: "full-desk";
}, {
    readonly id: "brutalist-full-bench";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutal · Trainingsbank";
    readonly kind: "furniture";
    readonly priceCents: 1340;
    readonly dailyStock: 2;
    readonly color: "#8e9291";
    readonly style: "brutalist";
    readonly form: "full-bench";
}, {
    readonly id: "midcentury-full-sofa";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro · Sofa";
    readonly kind: "furniture";
    readonly priceCents: 1810;
    readonly dailyStock: 2;
    readonly color: "#956347";
    readonly style: "midcentury";
    readonly form: "full-sofa";
}, {
    readonly id: "midcentury-full-coffee";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro · Couchtisch";
    readonly kind: "furniture";
    readonly priceCents: 1110;
    readonly dailyStock: 2;
    readonly color: "#956347";
    readonly style: "midcentury";
    readonly form: "full-coffee";
}, {
    readonly id: "midcentury-full-bed";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro · Doppelbett";
    readonly kind: "furniture";
    readonly priceCents: 2410;
    readonly dailyStock: 2;
    readonly color: "#956347";
    readonly style: "midcentury";
    readonly form: "full-bed";
}, {
    readonly id: "midcentury-full-cabinet";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro · Sideboard";
    readonly kind: "furniture";
    readonly priceCents: 1510;
    readonly dailyStock: 2;
    readonly color: "#956347";
    readonly style: "midcentury";
    readonly form: "full-cabinet";
}, {
    readonly id: "midcentury-full-kitchen";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro · Küchenmodul";
    readonly kind: "furniture";
    readonly priceCents: 2610;
    readonly dailyStock: 2;
    readonly color: "#956347";
    readonly style: "midcentury";
    readonly form: "full-kitchen";
}, {
    readonly id: "midcentury-full-vanity";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro · Waschtisch";
    readonly kind: "furniture";
    readonly priceCents: 2010;
    readonly dailyStock: 2;
    readonly color: "#956347";
    readonly style: "midcentury";
    readonly form: "full-vanity";
}, {
    readonly id: "midcentury-full-desk";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro · Schreibtisch";
    readonly kind: "furniture";
    readonly priceCents: 1610;
    readonly dailyStock: 2;
    readonly color: "#956347";
    readonly style: "midcentury";
    readonly form: "full-desk";
}, {
    readonly id: "midcentury-full-bench";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro · Trainingsbank";
    readonly kind: "furniture";
    readonly priceCents: 1410;
    readonly dailyStock: 2;
    readonly color: "#956347";
    readonly style: "midcentury";
    readonly form: "full-bench";
}, {
    readonly id: "studio-full-sofa";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio · Sofa";
    readonly kind: "furniture";
    readonly priceCents: 1880;
    readonly dailyStock: 2;
    readonly color: "#435d71";
    readonly style: "studio";
    readonly form: "full-sofa";
}, {
    readonly id: "studio-full-coffee";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio · Couchtisch";
    readonly kind: "furniture";
    readonly priceCents: 1180;
    readonly dailyStock: 2;
    readonly color: "#435d71";
    readonly style: "studio";
    readonly form: "full-coffee";
}, {
    readonly id: "studio-full-bed";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio · Doppelbett";
    readonly kind: "furniture";
    readonly priceCents: 2480;
    readonly dailyStock: 2;
    readonly color: "#435d71";
    readonly style: "studio";
    readonly form: "full-bed";
}, {
    readonly id: "studio-full-cabinet";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio · Sideboard";
    readonly kind: "furniture";
    readonly priceCents: 1580;
    readonly dailyStock: 2;
    readonly color: "#435d71";
    readonly style: "studio";
    readonly form: "full-cabinet";
}, {
    readonly id: "studio-full-kitchen";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio · Küchenmodul";
    readonly kind: "furniture";
    readonly priceCents: 2680;
    readonly dailyStock: 2;
    readonly color: "#435d71";
    readonly style: "studio";
    readonly form: "full-kitchen";
}, {
    readonly id: "studio-full-vanity";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio · Waschtisch";
    readonly kind: "furniture";
    readonly priceCents: 2080;
    readonly dailyStock: 2;
    readonly color: "#435d71";
    readonly style: "studio";
    readonly form: "full-vanity";
}, {
    readonly id: "studio-full-desk";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio · Schreibtisch";
    readonly kind: "furniture";
    readonly priceCents: 1680;
    readonly dailyStock: 2;
    readonly color: "#435d71";
    readonly style: "studio";
    readonly form: "full-desk";
}, {
    readonly id: "studio-full-bench";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio · Trainingsbank";
    readonly kind: "furniture";
    readonly priceCents: 1480;
    readonly dailyStock: 2;
    readonly color: "#435d71";
    readonly style: "studio";
    readonly form: "full-bench";
}, {
    readonly id: "gallery-full-sofa";
    readonly merchantId: "lindenwerk";
    readonly label: "Gallery · Sofa";
    readonly kind: "furniture";
    readonly priceCents: 1950;
    readonly dailyStock: 2;
    readonly color: "#a64f43";
    readonly style: "gallery";
    readonly form: "full-sofa";
}, {
    readonly id: "gallery-full-coffee";
    readonly merchantId: "lindenwerk";
    readonly label: "Gallery · Couchtisch";
    readonly kind: "furniture";
    readonly priceCents: 1250;
    readonly dailyStock: 2;
    readonly color: "#a64f43";
    readonly style: "gallery";
    readonly form: "full-coffee";
}, {
    readonly id: "gallery-full-bed";
    readonly merchantId: "lindenwerk";
    readonly label: "Gallery · Doppelbett";
    readonly kind: "furniture";
    readonly priceCents: 2550;
    readonly dailyStock: 2;
    readonly color: "#a64f43";
    readonly style: "gallery";
    readonly form: "full-bed";
}, {
    readonly id: "gallery-full-cabinet";
    readonly merchantId: "lindenwerk";
    readonly label: "Gallery · Sideboard";
    readonly kind: "furniture";
    readonly priceCents: 1650;
    readonly dailyStock: 2;
    readonly color: "#a64f43";
    readonly style: "gallery";
    readonly form: "full-cabinet";
}, {
    readonly id: "gallery-full-kitchen";
    readonly merchantId: "lindenwerk";
    readonly label: "Gallery · Küchenmodul";
    readonly kind: "furniture";
    readonly priceCents: 2750;
    readonly dailyStock: 2;
    readonly color: "#a64f43";
    readonly style: "gallery";
    readonly form: "full-kitchen";
}, {
    readonly id: "gallery-full-vanity";
    readonly merchantId: "lindenwerk";
    readonly label: "Gallery · Waschtisch";
    readonly kind: "furniture";
    readonly priceCents: 2150;
    readonly dailyStock: 2;
    readonly color: "#a64f43";
    readonly style: "gallery";
    readonly form: "full-vanity";
}, {
    readonly id: "gallery-full-desk";
    readonly merchantId: "lindenwerk";
    readonly label: "Gallery · Schreibtisch";
    readonly kind: "furniture";
    readonly priceCents: 1750;
    readonly dailyStock: 2;
    readonly color: "#a64f43";
    readonly style: "gallery";
    readonly form: "full-desk";
}, {
    readonly id: "gallery-full-bench";
    readonly merchantId: "lindenwerk";
    readonly label: "Gallery · Trainingsbank";
    readonly kind: "furniture";
    readonly priceCents: 1550;
    readonly dailyStock: 2;
    readonly color: "#a64f43";
    readonly style: "gallery";
    readonly form: "full-bench";
}];
export declare const FURNISHING_STYLES: readonly [{
    readonly id: "loft";
    readonly label: "Urban Loft";
    readonly collection: "urban";
}, {
    readonly id: "contemporary";
    readonly label: "Contemporary";
    readonly collection: "urban";
}, {
    readonly id: "brutalist";
    readonly label: "Brutalismus";
    readonly collection: "urban";
}, {
    readonly id: "midcentury";
    readonly label: "Mid-Century Modern";
    readonly collection: "urban";
}, {
    readonly id: "studio";
    readonly label: "Tech & Music Studio";
    readonly collection: "urban";
}, {
    readonly id: "gallery";
    readonly label: "Urban Gallery";
    readonly collection: "urban";
}, {
    readonly id: "cozy";
    readonly label: "Gemütlich (Bestand)";
    readonly collection: "legacy";
}, {
    readonly id: "natural";
    readonly label: "Natürlich (Bestand)";
    readonly collection: "legacy";
}, {
    readonly id: "minimal";
    readonly label: "Minimalistisch (Bestand)";
    readonly collection: "legacy";
}, {
    readonly id: "industrial";
    readonly label: "Industrial (Bestand)";
    readonly collection: "legacy";
}, {
    readonly id: "creative";
    readonly label: "Kreativ (Bestand)";
    readonly collection: "legacy";
}, {
    readonly id: "classic";
    readonly label: "Klassisch (Bestand)";
    readonly collection: "legacy";
}];
export declare const FURNISHING_CATEGORIES: readonly [{
    readonly id: "living";
    readonly label: "Wohnzimmer";
}, {
    readonly id: "bedroom";
    readonly label: "Schlafzimmer & Stauraum";
}, {
    readonly id: "kitchen";
    readonly label: "Küche";
}, {
    readonly id: "bathroom";
    readonly label: "Badezimmer";
}, {
    readonly id: "workspace";
    readonly label: "Gaming & Arbeitsplatz";
}, {
    readonly id: "fitness";
    readonly label: "Fitness";
}, {
    readonly id: "furniture";
    readonly label: "Kleinmöbel & Sitze";
}, {
    readonly id: "plants";
    readonly label: "Pflanzen & Gefäße";
}, {
    readonly id: "lighting";
    readonly label: "Leuchten (Dekoration)";
}, {
    readonly id: "technology";
    readonly label: "Technik & Musik (Dekoration)";
}, {
    readonly id: "art";
    readonly label: "Kunst & Grafik";
}, {
    readonly id: "textiles";
    readonly label: "Teppiche & Textilien";
}, {
    readonly id: "surfaces";
    readonly label: "Bodenmaterialien";
}, {
    readonly id: "accessories";
    readonly label: "Wohnaccessoires";
}];
export declare function furnishingGeometry(p: {
    form?: string;
}): {
    footprint: {
        readonly w: 2;
        readonly h: 1;
    } | {
        readonly w: 2;
        readonly h: 2;
    } | {
        readonly w: 1;
        readonly h: 2;
    } | {
        w: 1;
        h: 1;
    };
    blocking: boolean;
    affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
    affordanceActive: boolean;
};
export declare function furnishingCategory(p: {
    id: string;
    kind: string;
    form?: string;
}): typeof FURNISHING_CATEGORIES[number]['id'];
declare const products: readonly [{
    readonly id: "floor-cushion";
    readonly merchantId: "lindenwerk";
    readonly label: "Bodenkissen";
    readonly kind: "furniture";
    readonly priceCents: 360;
    readonly dailyStock: 2;
    readonly color: "#bd7045";
    readonly style: "cozy";
}, {
    readonly id: "woven-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Webteppich";
    readonly kind: "textile";
    readonly priceCents: 280;
    readonly dailyStock: 3;
    readonly color: "#698f9f";
    readonly style: "cozy";
}, {
    readonly id: "leaf-pot";
    readonly merchantId: "lindenwerk";
    readonly label: "Kleiner Pflanztopf";
    readonly kind: "decoration";
    readonly priceCents: 180;
    readonly dailyStock: 3;
    readonly color: "#7d9e5d";
    readonly style: "natural";
}, {
    readonly id: "clay-tiles";
    readonly merchantId: "farbfaden";
    readonly label: "Terrakotta-Bodenfliesen";
    readonly kind: "finish";
    readonly priceCents: 320;
    readonly dailyStock: 2;
    readonly color: "#ce8a62";
    readonly style: "classic";
}, {
    readonly id: "sage-tiles";
    readonly merchantId: "farbfaden";
    readonly label: "Salbeigrüne Bodenfliesen";
    readonly kind: "finish";
    readonly priceCents: 320;
    readonly dailyStock: 2;
    readonly color: "#8ba687";
    readonly style: "natural";
}, {
    readonly id: "round-pouf";
    readonly merchantId: "lindenwerk";
    readonly label: "Runder Sitzpouf";
    readonly kind: "furniture";
    readonly priceCents: 450;
    readonly dailyStock: 2;
    readonly color: "#a58bb8";
    readonly style: "creative";
}, {
    readonly id: "floor-tray";
    readonly merchantId: "lindenwerk";
    readonly label: "Niedriges Bodentablett";
    readonly kind: "furniture";
    readonly priceCents: 240;
    readonly dailyStock: 3;
    readonly color: "#bb8750";
    readonly style: "natural";
}, {
    readonly id: "striped-runner";
    readonly merchantId: "farbfaden";
    readonly label: "Gestreifter Läufer";
    readonly kind: "textile";
    readonly priceCents: 340;
    readonly dailyStock: 3;
    readonly color: "#bc8659";
    readonly style: "classic";
}, {
    readonly id: "round-mat";
    readonly merchantId: "farbfaden";
    readonly label: "Runde Bodenmatte";
    readonly kind: "textile";
    readonly priceCents: 260;
    readonly dailyStock: 3;
    readonly color: "#a4a779";
    readonly style: "minimal";
}, {
    readonly id: "vase-ceramic";
    readonly merchantId: "lindenwerk";
    readonly label: "Keramikvase";
    readonly kind: "decoration";
    readonly priceCents: 220;
    readonly dailyStock: 3;
    readonly color: "#a5bdc0";
    readonly style: "minimal";
}, {
    readonly id: "table-lantern";
    readonly merchantId: "lindenwerk";
    readonly label: "Dekolaterne";
    readonly kind: "decoration";
    readonly priceCents: 310;
    readonly dailyStock: 2;
    readonly color: "#d2aa63";
    readonly style: "classic";
}, {
    readonly id: "succulent-bowl";
    readonly merchantId: "lindenwerk";
    readonly label: "Sukkulentenschale";
    readonly kind: "decoration";
    readonly priceCents: 250;
    readonly dailyStock: 3;
    readonly color: "#91a767";
    readonly style: "natural";
}, {
    readonly id: "sand-tiles";
    readonly merchantId: "farbfaden";
    readonly label: "Sandfarbene Bodenfliesen";
    readonly kind: "finish";
    readonly priceCents: 320;
    readonly dailyStock: 2;
    readonly color: "#c9b795";
    readonly style: "minimal";
}, {
    readonly id: "blue-tiles";
    readonly merchantId: "farbfaden";
    readonly label: "Blaue Mosaikfliesen";
    readonly kind: "finish";
    readonly priceCents: 380;
    readonly dailyStock: 2;
    readonly color: "#638ba7";
    readonly style: "creative";
}, {
    readonly id: "oak-stool";
    readonly merchantId: "lindenwerk";
    readonly label: "Eichenhocker";
    readonly kind: "furniture";
    readonly priceCents: 490;
    readonly dailyStock: 2;
    readonly color: "#b98a58";
    readonly style: "natural";
    readonly form: "stool";
}, {
    readonly id: "steel-stool";
    readonly merchantId: "lindenwerk";
    readonly label: "Metallhocker";
    readonly kind: "furniture";
    readonly priceCents: 540;
    readonly dailyStock: 2;
    readonly color: "#86959b";
    readonly style: "industrial";
    readonly form: "stool";
}, {
    readonly id: "velvet-stool";
    readonly merchantId: "lindenwerk";
    readonly label: "Samthocker";
    readonly kind: "furniture";
    readonly priceCents: 620;
    readonly dailyStock: 2;
    readonly color: "#9b5877";
    readonly style: "classic";
    readonly form: "stool";
}, {
    readonly id: "side-table-oak";
    readonly merchantId: "lindenwerk";
    readonly label: "Eichen-Beistelltisch";
    readonly kind: "furniture";
    readonly priceCents: 690;
    readonly dailyStock: 2;
    readonly color: "#b48a62";
    readonly style: "natural";
    readonly form: "table";
}, {
    readonly id: "side-table-black";
    readonly merchantId: "lindenwerk";
    readonly label: "Schwarzer Beistelltisch";
    readonly kind: "furniture";
    readonly priceCents: 720;
    readonly dailyStock: 2;
    readonly color: "#585c60";
    readonly style: "industrial";
    readonly form: "table";
}, {
    readonly id: "side-table-white";
    readonly merchantId: "lindenwerk";
    readonly label: "Weißer Beistelltisch";
    readonly kind: "furniture";
    readonly priceCents: 680;
    readonly dailyStock: 2;
    readonly color: "#e0ddd2";
    readonly style: "minimal";
    readonly form: "table";
}, {
    readonly id: "beanbag";
    readonly merchantId: "lindenwerk";
    readonly label: "Sitzsack";
    readonly kind: "furniture";
    readonly priceCents: 640;
    readonly dailyStock: 2;
    readonly color: "#bf775d";
    readonly style: "cozy";
    readonly form: "beanbag";
}, {
    readonly id: "storage-chest";
    readonly merchantId: "lindenwerk";
    readonly label: "Kleine Holztruhe";
    readonly kind: "furniture";
    readonly priceCents: 780;
    readonly dailyStock: 2;
    readonly color: "#966940";
    readonly style: "classic";
    readonly form: "chest";
}, {
    readonly id: "open-crate";
    readonly merchantId: "lindenwerk";
    readonly label: "Holzkiste";
    readonly kind: "furniture";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#c5a36a";
    readonly style: "natural";
    readonly form: "crate";
}, {
    readonly id: "metal-crate";
    readonly merchantId: "lindenwerk";
    readonly label: "Metallbox";
    readonly kind: "furniture";
    readonly priceCents: 510;
    readonly dailyStock: 2;
    readonly color: "#7e8a94";
    readonly style: "industrial";
    readonly form: "crate";
}, {
    readonly id: "geometric-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Geometrischer Teppich";
    readonly kind: "textile";
    readonly priceCents: 420;
    readonly dailyStock: 3;
    readonly color: "#c5736d";
    readonly style: "creative";
    readonly form: "geometric";
}, {
    readonly id: "cream-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Cremefarbener Teppich";
    readonly kind: "textile";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#d6cbb7";
    readonly style: "minimal";
    readonly form: "border-rug";
}, {
    readonly id: "oriental-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Orientteppich";
    readonly kind: "textile";
    readonly priceCents: 590;
    readonly dailyStock: 2;
    readonly color: "#934d55";
    readonly style: "classic";
    readonly form: "ornate";
}, {
    readonly id: "jute-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Jutematte";
    readonly kind: "textile";
    readonly priceCents: 380;
    readonly dailyStock: 3;
    readonly color: "#b6a079";
    readonly style: "natural";
    readonly form: "jute";
}, {
    readonly id: "dark-runner";
    readonly merchantId: "farbfaden";
    readonly label: "Dunkler Läufer";
    readonly kind: "textile";
    readonly priceCents: 370;
    readonly dailyStock: 3;
    readonly color: "#56616b";
    readonly style: "industrial";
    readonly form: "runner";
}, {
    readonly id: "patchwork-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Patchworkteppich";
    readonly kind: "textile";
    readonly priceCents: 480;
    readonly dailyStock: 3;
    readonly color: "#c58b48";
    readonly style: "creative";
    readonly form: "patchwork";
}, {
    readonly id: "knit-mat";
    readonly merchantId: "farbfaden";
    readonly label: "Strickmatte";
    readonly kind: "textile";
    readonly priceCents: 340;
    readonly dailyStock: 3;
    readonly color: "#bca2ad";
    readonly style: "cozy";
    readonly form: "knit";
}, {
    readonly id: "blue-runner";
    readonly merchantId: "farbfaden";
    readonly label: "Blauer Läufer";
    readonly kind: "textile";
    readonly priceCents: 340;
    readonly dailyStock: 3;
    readonly color: "#678ca6";
    readonly style: "minimal";
    readonly form: "runner";
}, {
    readonly id: "fern-pot";
    readonly merchantId: "lindenwerk";
    readonly label: "Farn im Topf";
    readonly kind: "decoration";
    readonly priceCents: 360;
    readonly dailyStock: 3;
    readonly color: "#649563";
    readonly style: "natural";
    readonly form: "fern";
}, {
    readonly id: "cactus-pot";
    readonly merchantId: "lindenwerk";
    readonly label: "Kaktus";
    readonly kind: "decoration";
    readonly priceCents: 290;
    readonly dailyStock: 3;
    readonly color: "#799b58";
    readonly style: "minimal";
    readonly form: "cactus";
}, {
    readonly id: "flower-pot";
    readonly merchantId: "lindenwerk";
    readonly label: "Blühende Zimmerpflanze";
    readonly kind: "decoration";
    readonly priceCents: 330;
    readonly dailyStock: 3;
    readonly color: "#d98ba6";
    readonly style: "cozy";
    readonly form: "flower";
}, {
    readonly id: "bonsai";
    readonly merchantId: "lindenwerk";
    readonly label: "Bonsai";
    readonly kind: "decoration";
    readonly priceCents: 650;
    readonly dailyStock: 2;
    readonly color: "#709560";
    readonly style: "classic";
    readonly form: "bonsai";
}, {
    readonly id: "stone-bowl";
    readonly merchantId: "lindenwerk";
    readonly label: "Steinschale";
    readonly kind: "decoration";
    readonly priceCents: 310;
    readonly dailyStock: 3;
    readonly color: "#a6a8a2";
    readonly style: "minimal";
    readonly form: "bowl";
}, {
    readonly id: "fruit-bowl";
    readonly merchantId: "lindenwerk";
    readonly label: "Obstschale (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 360;
    readonly dailyStock: 3;
    readonly color: "#b97a52";
    readonly style: "cozy";
    readonly form: "fruit";
}, {
    readonly id: "glass-vase";
    readonly merchantId: "lindenwerk";
    readonly label: "Glasvase";
    readonly kind: "decoration";
    readonly priceCents: 420;
    readonly dailyStock: 3;
    readonly color: "#9bc3c6";
    readonly style: "minimal";
    readonly form: "glass";
}, {
    readonly id: "pattern-vase";
    readonly merchantId: "lindenwerk";
    readonly label: "Gemusterte Vase";
    readonly kind: "decoration";
    readonly priceCents: 460;
    readonly dailyStock: 3;
    readonly color: "#c98751";
    readonly style: "creative";
    readonly form: "vase";
}, {
    readonly id: "candle-set";
    readonly merchantId: "lindenwerk";
    readonly label: "Kerzenset (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 250;
    readonly dailyStock: 3;
    readonly color: "#dfc8a0";
    readonly style: "cozy";
    readonly form: "candles";
}, {
    readonly id: "sculpture";
    readonly merchantId: "lindenwerk";
    readonly label: "Abstrakte Skulptur";
    readonly kind: "decoration";
    readonly priceCents: 550;
    readonly dailyStock: 2;
    readonly color: "#c08e60";
    readonly style: "creative";
    readonly form: "sculpture";
}, {
    readonly id: "book-stack";
    readonly merchantId: "lindenwerk";
    readonly label: "Bücherstapel (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#895b60";
    readonly style: "classic";
    readonly form: "books";
}, {
    readonly id: "record-stack";
    readonly merchantId: "lindenwerk";
    readonly label: "Schallplatten (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 490;
    readonly dailyStock: 2;
    readonly color: "#5f6674";
    readonly style: "creative";
    readonly form: "records";
}, {
    readonly id: "desk-clock";
    readonly merchantId: "lindenwerk";
    readonly label: "Tischuhr (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 420;
    readonly dailyStock: 3;
    readonly color: "#b7a274";
    readonly style: "classic";
    readonly form: "clock";
}, {
    readonly id: "metal-lantern";
    readonly merchantId: "lindenwerk";
    readonly label: "Metalllaterne (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 430;
    readonly dailyStock: 3;
    readonly color: "#75848d";
    readonly style: "industrial";
    readonly form: "lantern";
}, {
    readonly id: "woven-basket";
    readonly merchantId: "lindenwerk";
    readonly label: "Flechtkorb (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 310;
    readonly dailyStock: 3;
    readonly color: "#b8955f";
    readonly style: "natural";
    readonly form: "basket";
}, {
    readonly id: "photo-frame";
    readonly merchantId: "lindenwerk";
    readonly label: "Bilderrahmen (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 300;
    readonly dailyStock: 3;
    readonly color: "#b28b7a";
    readonly style: "cozy";
    readonly form: "frame";
}, {
    readonly id: "oak-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Eichenoptik-Boden";
    readonly kind: "finish";
    readonly priceCents: 450;
    readonly dailyStock: 3;
    readonly color: "#b68b58";
    readonly style: "natural";
    readonly form: "planks";
}, {
    readonly id: "walnut-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Nussbaumoptik-Boden";
    readonly kind: "finish";
    readonly priceCents: 490;
    readonly dailyStock: 2;
    readonly color: "#805e44";
    readonly style: "classic";
    readonly form: "planks";
}, {
    readonly id: "concrete-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Betonoptik-Boden";
    readonly kind: "finish";
    readonly priceCents: 340;
    readonly dailyStock: 3;
    readonly color: "#92979a";
    readonly style: "industrial";
    readonly form: "concrete";
}, {
    readonly id: "white-tiles";
    readonly merchantId: "farbfaden";
    readonly label: "Weiße Bodenfliesen";
    readonly kind: "finish";
    readonly priceCents: 350;
    readonly dailyStock: 3;
    readonly color: "#dad8ce";
    readonly style: "minimal";
    readonly form: "tiles";
}, {
    readonly id: "pattern-tiles";
    readonly merchantId: "farbfaden";
    readonly label: "Bunte Zierfliesen";
    readonly kind: "finish";
    readonly priceCents: 440;
    readonly dailyStock: 3;
    readonly color: "#c38c69";
    readonly style: "creative";
    readonly form: "pattern-tiles";
}, {
    readonly id: "cork-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Korkoptik-Boden";
    readonly kind: "finish";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#c2a176";
    readonly style: "cozy";
    readonly form: "cork";
}, {
    readonly id: "loft-wire-stool";
    readonly merchantId: "lindenwerk";
    readonly label: "Drahtgestell-Hocker";
    readonly kind: "furniture";
    readonly priceCents: 590;
    readonly dailyStock: 2;
    readonly color: "#62696d";
    readonly style: "loft";
    readonly form: "wire-stool";
}, {
    readonly id: "loft-steel-table";
    readonly merchantId: "lindenwerk";
    readonly label: "Stahl-Beistelltisch";
    readonly kind: "furniture";
    readonly priceCents: 730;
    readonly dailyStock: 2;
    readonly color: "#474d52";
    readonly style: "loft";
    readonly form: "metal-table";
}, {
    readonly id: "loft-locker";
    readonly merchantId: "lindenwerk";
    readonly label: "Mini-Stahlspind (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 710;
    readonly dailyStock: 3;
    readonly color: "#48565b";
    readonly style: "loft";
    readonly form: "locker";
}, {
    readonly id: "loft-cage-lamp";
    readonly merchantId: "lindenwerk";
    readonly label: "Käfigleuchte (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 490;
    readonly dailyStock: 3;
    readonly color: "#c4a16c";
    readonly style: "loft";
    readonly form: "cage-lamp";
}, {
    readonly id: "loft-print";
    readonly merchantId: "lindenwerk";
    readonly label: "Schwarzweiß-Stadtfotografie";
    readonly kind: "decoration";
    readonly priceCents: 360;
    readonly dailyStock: 3;
    readonly color: "#68727b";
    readonly style: "loft";
    readonly form: "poster";
}, {
    readonly id: "loft-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Graphit-Teppich";
    readonly kind: "textile";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#434b50";
    readonly style: "loft";
    readonly form: "grid-rug";
}, {
    readonly id: "loft-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Dunkler Betonboden";
    readonly kind: "finish";
    readonly priceCents: 420;
    readonly dailyStock: 3;
    readonly color: "#565d61";
    readonly style: "loft";
    readonly form: "slab";
}, {
    readonly id: "loft-clock";
    readonly merchantId: "lindenwerk";
    readonly label: "Industrie-Wanduhr (Standdeko)";
    readonly kind: "decoration";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#9ea6aa";
    readonly style: "loft";
    readonly form: "dial";
}, {
    readonly id: "modern-cube";
    readonly merchantId: "lindenwerk";
    readonly label: "Schwebender Look: Kubushocker";
    readonly kind: "furniture";
    readonly priceCents: 630;
    readonly dailyStock: 2;
    readonly color: "#d5d0c6";
    readonly style: "contemporary";
    readonly form: "cube";
}, {
    readonly id: "modern-table";
    readonly merchantId: "lindenwerk";
    readonly label: "Travertin-Beistelltisch";
    readonly kind: "furniture";
    readonly priceCents: 760;
    readonly dailyStock: 2;
    readonly color: "#bfb4a2";
    readonly style: "contemporary";
    readonly form: "plinth-table";
}, {
    readonly id: "modern-lamp";
    readonly merchantId: "lindenwerk";
    readonly label: "Pilzleuchte (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 550;
    readonly dailyStock: 3;
    readonly color: "#d7d2c6";
    readonly style: "contemporary";
    readonly form: "dome-lamp";
}, {
    readonly id: "modern-vase";
    readonly merchantId: "lindenwerk";
    readonly label: "Schwarzes Designobjekt";
    readonly kind: "decoration";
    readonly priceCents: 440;
    readonly dailyStock: 3;
    readonly color: "#303538";
    readonly style: "contemporary";
    readonly form: "ring";
}, {
    readonly id: "modern-print";
    readonly merchantId: "lindenwerk";
    readonly label: "Architekturprint";
    readonly kind: "decoration";
    readonly priceCents: 350;
    readonly dailyStock: 3;
    readonly color: "#b0a79a";
    readonly style: "contemporary";
    readonly form: "poster";
}, {
    readonly id: "modern-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Monochrom-Teppich";
    readonly kind: "textile";
    readonly priceCents: 460;
    readonly dailyStock: 3;
    readonly color: "#aaa9a1";
    readonly style: "contemporary";
    readonly form: "line-rug";
}, {
    readonly id: "modern-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Großformat-Steinfliesen";
    readonly kind: "finish";
    readonly priceCents: 520;
    readonly dailyStock: 3;
    readonly color: "#bdbcb6";
    readonly style: "contemporary";
    readonly form: "slab";
}, {
    readonly id: "modern-tray";
    readonly merchantId: "lindenwerk";
    readonly label: "Rauchglas-Tablett";
    readonly kind: "furniture";
    readonly priceCents: 450;
    readonly dailyStock: 2;
    readonly color: "#777e80";
    readonly style: "contemporary";
    readonly form: "glass-tray";
}, {
    readonly id: "brutal-cube";
    readonly merchantId: "lindenwerk";
    readonly label: "Betonhocker";
    readonly kind: "furniture";
    readonly priceCents: 560;
    readonly dailyStock: 2;
    readonly color: "#8e9294";
    readonly style: "brutalist";
    readonly form: "cube";
}, {
    readonly id: "brutal-table";
    readonly merchantId: "lindenwerk";
    readonly label: "Monolith-Beistelltisch";
    readonly kind: "furniture";
    readonly priceCents: 730;
    readonly dailyStock: 2;
    readonly color: "#777b7e";
    readonly style: "brutalist";
    readonly form: "plinth-table";
}, {
    readonly id: "brutal-sculpture";
    readonly merchantId: "lindenwerk";
    readonly label: "Architektur-Monolith";
    readonly kind: "decoration";
    readonly priceCents: 490;
    readonly dailyStock: 3;
    readonly color: "#a3a6a6";
    readonly style: "brutalist";
    readonly form: "monolith";
}, {
    readonly id: "brutal-lamp";
    readonly merchantId: "lindenwerk";
    readonly label: "Beton-Lichtobjekt (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 480;
    readonly dailyStock: 3;
    readonly color: "#858a89";
    readonly style: "brutalist";
    readonly form: "bar-lamp";
}, {
    readonly id: "brutal-print";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutalismus-Fotoprint";
    readonly kind: "decoration";
    readonly priceCents: 340;
    readonly dailyStock: 3;
    readonly color: "#7e8388";
    readonly style: "brutalist";
    readonly form: "poster";
}, {
    readonly id: "brutal-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Asphalt-Teppich";
    readonly kind: "textile";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#343b40";
    readonly style: "brutalist";
    readonly form: "line-rug";
}, {
    readonly id: "brutal-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Sichtbetonplatten";
    readonly kind: "finish";
    readonly priceCents: 410;
    readonly dailyStock: 3;
    readonly color: "#999c9d";
    readonly style: "brutalist";
    readonly form: "slab";
}, {
    readonly id: "brutal-bowl";
    readonly merchantId: "lindenwerk";
    readonly label: "Steinobjekt, anthrazit";
    readonly kind: "decoration";
    readonly priceCents: 350;
    readonly dailyStock: 3;
    readonly color: "#50565a";
    readonly style: "brutalist";
    readonly form: "ring";
}, {
    readonly id: "mid-stool";
    readonly merchantId: "lindenwerk";
    readonly label: "Kognak-Sitzhocker";
    readonly kind: "furniture";
    readonly priceCents: 660;
    readonly dailyStock: 2;
    readonly color: "#a56b3e";
    readonly style: "midcentury";
    readonly form: "wire-stool";
}, {
    readonly id: "mid-table";
    readonly merchantId: "lindenwerk";
    readonly label: "Nussbaum-Nierentisch";
    readonly kind: "furniture";
    readonly priceCents: 740;
    readonly dailyStock: 2;
    readonly color: "#8d5a40";
    readonly style: "midcentury";
    readonly form: "kidney-table";
}, {
    readonly id: "mid-lamp";
    readonly merchantId: "lindenwerk";
    readonly label: "Messing-Kugelleuchte (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 520;
    readonly dailyStock: 3;
    readonly color: "#b8a16d";
    readonly style: "midcentury";
    readonly form: "dome-lamp";
}, {
    readonly id: "mid-record";
    readonly merchantId: "lindenwerk";
    readonly label: "Plattenspieler (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 760;
    readonly dailyStock: 3;
    readonly color: "#85583d";
    readonly style: "midcentury";
    readonly form: "turntable";
}, {
    readonly id: "mid-print";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro-Grafik";
    readonly kind: "decoration";
    readonly priceCents: 370;
    readonly dailyStock: 3;
    readonly color: "#b66a45";
    readonly style: "midcentury";
    readonly form: "poster";
}, {
    readonly id: "mid-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Retro-Bogen-Teppich";
    readonly kind: "textile";
    readonly priceCents: 480;
    readonly dailyStock: 3;
    readonly color: "#b0915d";
    readonly style: "midcentury";
    readonly form: "arc-rug";
}, {
    readonly id: "mid-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Dunkles Fischgrätparkett";
    readonly kind: "finish";
    readonly priceCents: 550;
    readonly dailyStock: 3;
    readonly color: "#74513d";
    readonly style: "midcentury";
    readonly form: "herringbone";
}, {
    readonly id: "mid-clock";
    readonly merchantId: "lindenwerk";
    readonly label: "Design-Tischuhr";
    readonly kind: "decoration";
    readonly priceCents: 440;
    readonly dailyStock: 3;
    readonly color: "#aa8653";
    readonly style: "midcentury";
    readonly form: "dial";
}, {
    readonly id: "tech-stool";
    readonly merchantId: "lindenwerk";
    readonly label: "Schwarzer Studiohocker";
    readonly kind: "furniture";
    readonly priceCents: 620;
    readonly dailyStock: 2;
    readonly color: "#30373e";
    readonly style: "studio";
    readonly form: "wire-stool";
}, {
    readonly id: "tech-table";
    readonly merchantId: "lindenwerk";
    readonly label: "Kompakter Carbon-Beistelltisch";
    readonly kind: "furniture";
    readonly priceCents: 750;
    readonly dailyStock: 2;
    readonly color: "#313b46";
    readonly style: "studio";
    readonly form: "metal-table";
}, {
    readonly id: "tech-speaker";
    readonly merchantId: "lindenwerk";
    readonly label: "Studiomonitor (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 730;
    readonly dailyStock: 3;
    readonly color: "#363f49";
    readonly style: "studio";
    readonly form: "speaker";
}, {
    readonly id: "tech-controller";
    readonly merchantId: "lindenwerk";
    readonly label: "MIDI-Controller (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 690;
    readonly dailyStock: 3;
    readonly color: "#505966";
    readonly style: "studio";
    readonly form: "controller";
}, {
    readonly id: "tech-light";
    readonly merchantId: "lindenwerk";
    readonly label: "LED-Lichtobjekt (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 490;
    readonly dailyStock: 3;
    readonly color: "#468da8";
    readonly style: "studio";
    readonly form: "bar-lamp";
}, {
    readonly id: "tech-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Studio-Matte";
    readonly kind: "textile";
    readonly priceCents: 430;
    readonly dailyStock: 3;
    readonly color: "#394a59";
    readonly style: "studio";
    readonly form: "grid-rug";
}, {
    readonly id: "tech-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Dunkler Vinylboden";
    readonly kind: "finish";
    readonly priceCents: 460;
    readonly dailyStock: 3;
    readonly color: "#46505b";
    readonly style: "studio";
    readonly form: "slab";
}, {
    readonly id: "tech-headphones";
    readonly merchantId: "lindenwerk";
    readonly label: "Kopfhörer (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 450;
    readonly dailyStock: 3;
    readonly color: "#59616b";
    readonly style: "studio";
    readonly form: "headphones";
}, {
    readonly id: "gallery-stool";
    readonly merchantId: "lindenwerk";
    readonly label: "Kobaltblauer Designhocker";
    readonly kind: "furniture";
    readonly priceCents: 650;
    readonly dailyStock: 2;
    readonly color: "#426b9e";
    readonly style: "gallery";
    readonly form: "cube";
}, {
    readonly id: "gallery-table";
    readonly merchantId: "lindenwerk";
    readonly label: "Roter Metall-Beistelltisch";
    readonly kind: "furniture";
    readonly priceCents: 710;
    readonly dailyStock: 2;
    readonly color: "#a54d43";
    readonly style: "gallery";
    readonly form: "metal-table";
}, {
    readonly id: "gallery-art";
    readonly merchantId: "lindenwerk";
    readonly label: "Abstraktes Kunstobjekt";
    readonly kind: "decoration";
    readonly priceCents: 530;
    readonly dailyStock: 3;
    readonly color: "#b25742";
    readonly style: "gallery";
    readonly form: "monolith";
}, {
    readonly id: "gallery-print";
    readonly merchantId: "lindenwerk";
    readonly label: "Typografie-Kunstprint";
    readonly kind: "decoration";
    readonly priceCents: 380;
    readonly dailyStock: 3;
    readonly color: "#cbaf73";
    readonly style: "gallery";
    readonly form: "poster";
}, {
    readonly id: "gallery-lamp";
    readonly merchantId: "lindenwerk";
    readonly label: "Skulpturleuchte (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 560;
    readonly dailyStock: 3;
    readonly color: "#b66c44";
    readonly style: "gallery";
    readonly form: "bar-lamp";
}, {
    readonly id: "gallery-rug";
    readonly merchantId: "farbfaden";
    readonly label: "Grafischer Bauhaus-Teppich";
    readonly kind: "textile";
    readonly priceCents: 480;
    readonly dailyStock: 3;
    readonly color: "#baab8b";
    readonly style: "gallery";
    readonly form: "arc-rug";
}, {
    readonly id: "gallery-floor";
    readonly merchantId: "farbfaden";
    readonly label: "Terrazzo, monochrom";
    readonly kind: "finish";
    readonly priceCents: 510;
    readonly dailyStock: 3;
    readonly color: "#a9a7a0";
    readonly style: "gallery";
    readonly form: "terrazzo";
}, {
    readonly id: "gallery-frame";
    readonly merchantId: "lindenwerk";
    readonly label: "Gerahmte Farbflächen";
    readonly kind: "decoration";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#517d88";
    readonly style: "gallery";
    readonly form: "poster";
}, {
    readonly id: "loft-snake";
    readonly merchantId: "lindenwerk";
    readonly label: "Sansevieria · schwarzer Topf";
    readonly kind: "decoration";
    readonly priceCents: 420;
    readonly dailyStock: 3;
    readonly color: "#38494a";
    readonly style: "loft";
    readonly form: "planter";
}, {
    readonly id: "cont-monstera";
    readonly merchantId: "lindenwerk";
    readonly label: "Monstera · Steinzeug";
    readonly kind: "decoration";
    readonly priceCents: 580;
    readonly dailyStock: 3;
    readonly color: "#b2aba1";
    readonly style: "contemporary";
    readonly form: "planter";
}, {
    readonly id: "brutal-agave";
    readonly merchantId: "lindenwerk";
    readonly label: "Agave · Betonwürfel";
    readonly kind: "decoration";
    readonly priceCents: 490;
    readonly dailyStock: 3;
    readonly color: "#777b78";
    readonly style: "brutalist";
    readonly form: "planter";
}, {
    readonly id: "mid-rubber";
    readonly merchantId: "lindenwerk";
    readonly label: "Gummibaum · Nussbaumtopf";
    readonly kind: "decoration";
    readonly priceCents: 530;
    readonly dailyStock: 3;
    readonly color: "#976a49";
    readonly style: "midcentury";
    readonly form: "planter";
}, {
    readonly id: "studio-palm";
    readonly merchantId: "lindenwerk";
    readonly label: "Zierpalme · Graphit";
    readonly kind: "decoration";
    readonly priceCents: 560;
    readonly dailyStock: 3;
    readonly color: "#333b43";
    readonly style: "studio";
    readonly form: "planter";
}, {
    readonly id: "gallery-plant";
    readonly merchantId: "lindenwerk";
    readonly label: "Strelitzie · Kobalt";
    readonly kind: "decoration";
    readonly priceCents: 590;
    readonly dailyStock: 3;
    readonly color: "#426b9e";
    readonly style: "gallery";
    readonly form: "planter";
}, {
    readonly id: "loft-tripod";
    readonly merchantId: "lindenwerk";
    readonly label: "Stativleuchte (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 690;
    readonly dailyStock: 3;
    readonly color: "#4c5358";
    readonly style: "loft";
    readonly form: "floor-light";
}, {
    readonly id: "cont-arc";
    readonly merchantId: "lindenwerk";
    readonly label: "Bogenleuchte (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 730;
    readonly dailyStock: 3;
    readonly color: "#c1bdb1";
    readonly style: "contemporary";
    readonly form: "floor-light";
}, {
    readonly id: "brutal-tube";
    readonly merchantId: "lindenwerk";
    readonly label: "Beton-Lichtstele (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 620;
    readonly dailyStock: 3;
    readonly color: "#969a9a";
    readonly style: "brutalist";
    readonly form: "floor-light";
}, {
    readonly id: "mid-shade";
    readonly merchantId: "lindenwerk";
    readonly label: "Messing-Schirmleuchte (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 670;
    readonly dailyStock: 3;
    readonly color: "#b39355";
    readonly style: "midcentury";
    readonly form: "floor-light";
}, {
    readonly id: "studio-tube";
    readonly merchantId: "lindenwerk";
    readonly label: "RGB-Lichtstab (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 570;
    readonly dailyStock: 3;
    readonly color: "#528fae";
    readonly style: "studio";
    readonly form: "floor-light";
}, {
    readonly id: "gallery-orb";
    readonly merchantId: "lindenwerk";
    readonly label: "Kugellicht (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 610;
    readonly dailyStock: 3;
    readonly color: "#ac5444";
    readonly style: "gallery";
    readonly form: "floor-light";
}, {
    readonly id: "loft-radio";
    readonly merchantId: "lindenwerk";
    readonly label: "Industrieradio (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 590;
    readonly dailyStock: 3;
    readonly color: "#555c60";
    readonly style: "loft";
    readonly form: "device";
}, {
    readonly id: "cont-display";
    readonly merchantId: "lindenwerk";
    readonly label: "Smart Display (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 740;
    readonly dailyStock: 3;
    readonly color: "#b4bdc0";
    readonly style: "contemporary";
    readonly form: "device";
}, {
    readonly id: "brutal-radio";
    readonly merchantId: "lindenwerk";
    readonly label: "Beton-Lautsprecher (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 690;
    readonly dailyStock: 3;
    readonly color: "#777d80";
    readonly style: "brutalist";
    readonly form: "device";
}, {
    readonly id: "mid-camera";
    readonly merchantId: "lindenwerk";
    readonly label: "Analogkamera (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 660;
    readonly dailyStock: 3;
    readonly color: "#99734f";
    readonly style: "midcentury";
    readonly form: "device";
}, {
    readonly id: "studio-console";
    readonly merchantId: "lindenwerk";
    readonly label: "Spielekonsole (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 780;
    readonly dailyStock: 3;
    readonly color: "#444b57";
    readonly style: "studio";
    readonly form: "device";
}, {
    readonly id: "gallery-radio";
    readonly merchantId: "lindenwerk";
    readonly label: "Designradio (Deko)";
    readonly kind: "decoration";
    readonly priceCents: 630;
    readonly dailyStock: 3;
    readonly color: "#b45543";
    readonly style: "gallery";
    readonly form: "device";
}, {
    readonly id: "loft-chair";
    readonly merchantId: "lindenwerk";
    readonly label: "Stahl-Loungehocker";
    readonly kind: "furniture";
    readonly priceCents: 740;
    readonly dailyStock: 3;
    readonly color: "#535c62";
    readonly style: "loft";
    readonly form: "compact-seat";
}, {
    readonly id: "cont-chair";
    readonly merchantId: "lindenwerk";
    readonly label: "Kompakter Bouclé-Sitz";
    readonly kind: "furniture";
    readonly priceCents: 760;
    readonly dailyStock: 3;
    readonly color: "#c1beb3";
    readonly style: "contemporary";
    readonly form: "compact-seat";
}, {
    readonly id: "brutal-bench";
    readonly merchantId: "lindenwerk";
    readonly label: "Beton-Sitzblock";
    readonly kind: "furniture";
    readonly priceCents: 690;
    readonly dailyStock: 3;
    readonly color: "#92928b";
    readonly style: "brutalist";
    readonly form: "compact-seat";
}, {
    readonly id: "mid-chair";
    readonly merchantId: "lindenwerk";
    readonly label: "Kognak-Ledersitz";
    readonly kind: "furniture";
    readonly priceCents: 780;
    readonly dailyStock: 3;
    readonly color: "#a66b41";
    readonly style: "midcentury";
    readonly form: "compact-seat";
}, {
    readonly id: "studio-chair";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio-Sitzhocker";
    readonly kind: "furniture";
    readonly priceCents: 710;
    readonly dailyStock: 3;
    readonly color: "#303c4a";
    readonly style: "studio";
    readonly form: "compact-seat";
}, {
    readonly id: "gallery-chair";
    readonly merchantId: "lindenwerk";
    readonly label: "Kobalt-Designsitz";
    readonly kind: "furniture";
    readonly priceCents: 720;
    readonly dailyStock: 3;
    readonly color: "#426ea7";
    readonly style: "gallery";
    readonly form: "compact-seat";
}, {
    readonly id: "loft-wire";
    readonly merchantId: "lindenwerk";
    readonly label: "Drahtskulptur";
    readonly kind: "decoration";
    readonly priceCents: 370;
    readonly dailyStock: 3;
    readonly color: "#69787f";
    readonly style: "loft";
    readonly form: "art-object";
}, {
    readonly id: "cont-vessel";
    readonly merchantId: "lindenwerk";
    readonly label: "Rauchglas-Skulptur";
    readonly kind: "decoration";
    readonly priceCents: 460;
    readonly dailyStock: 3;
    readonly color: "#859c9f";
    readonly style: "contemporary";
    readonly form: "art-object";
}, {
    readonly id: "brutal-arch";
    readonly merchantId: "lindenwerk";
    readonly label: "Beton-Bogenskulptur";
    readonly kind: "decoration";
    readonly priceCents: 470;
    readonly dailyStock: 3;
    readonly color: "#9c9d95";
    readonly style: "brutalist";
    readonly form: "art-object";
}, {
    readonly id: "mid-mask";
    readonly merchantId: "lindenwerk";
    readonly label: "Abstrakte Holzplastik";
    readonly kind: "decoration";
    readonly priceCents: 440;
    readonly dailyStock: 3;
    readonly color: "#a6744c";
    readonly style: "midcentury";
    readonly form: "art-object";
}, {
    readonly id: "studio-figure";
    readonly merchantId: "lindenwerk";
    readonly label: "Chrom-Designfigur";
    readonly kind: "decoration";
    readonly priceCents: 550;
    readonly dailyStock: 3;
    readonly color: "#a5b1bb";
    readonly style: "studio";
    readonly form: "art-object";
}, {
    readonly id: "gallery-stack";
    readonly merchantId: "lindenwerk";
    readonly label: "Bauhaus-Farbskulptur";
    readonly kind: "decoration";
    readonly priceCents: 490;
    readonly dailyStock: 3;
    readonly color: "#b45241";
    readonly style: "gallery";
    readonly form: "art-object";
}, {
    readonly id: "loft-mat";
    readonly merchantId: "farbfaden";
    readonly label: "Graphit-Läufer";
    readonly kind: "textile";
    readonly priceCents: 390;
    readonly dailyStock: 3;
    readonly color: "#4a5358";
    readonly style: "loft";
    readonly form: "modern-mat";
}, {
    readonly id: "cont-mat";
    readonly merchantId: "farbfaden";
    readonly label: "Sandfarbener Ovalteppich";
    readonly kind: "textile";
    readonly priceCents: 440;
    readonly dailyStock: 3;
    readonly color: "#bab4a5";
    readonly style: "contemporary";
    readonly form: "modern-mat";
}, {
    readonly id: "brutal-mat";
    readonly merchantId: "farbfaden";
    readonly label: "Asymmetrische Betonoptik-Matte";
    readonly kind: "textile";
    readonly priceCents: 410;
    readonly dailyStock: 3;
    readonly color: "#929794";
    readonly style: "brutalist";
    readonly form: "modern-mat";
}, {
    readonly id: "mid-mat";
    readonly merchantId: "farbfaden";
    readonly label: "Retro-Wellen-Teppich";
    readonly kind: "textile";
    readonly priceCents: 480;
    readonly dailyStock: 3;
    readonly color: "#a8754e";
    readonly style: "midcentury";
    readonly form: "modern-mat";
}, {
    readonly id: "studio-mat";
    readonly merchantId: "farbfaden";
    readonly label: "Akustik-Designmatte";
    readonly kind: "textile";
    readonly priceCents: 430;
    readonly dailyStock: 3;
    readonly color: "#455b70";
    readonly style: "studio";
    readonly form: "modern-mat";
}, {
    readonly id: "gallery-mat";
    readonly merchantId: "farbfaden";
    readonly label: "Grafischer Farbteppich";
    readonly kind: "textile";
    readonly priceCents: 450;
    readonly dailyStock: 3;
    readonly color: "#b65a45";
    readonly style: "gallery";
    readonly form: "modern-mat";
}, {
    readonly id: "loft-full-sofa";
    readonly merchantId: "lindenwerk";
    readonly label: "Loft · Sofa";
    readonly kind: "furniture";
    readonly priceCents: 1600;
    readonly dailyStock: 2;
    readonly color: "#525b61";
    readonly style: "loft";
    readonly form: "full-sofa";
}, {
    readonly id: "loft-full-coffee";
    readonly merchantId: "lindenwerk";
    readonly label: "Loft · Couchtisch";
    readonly kind: "furniture";
    readonly priceCents: 900;
    readonly dailyStock: 2;
    readonly color: "#525b61";
    readonly style: "loft";
    readonly form: "full-coffee";
}, {
    readonly id: "loft-full-bed";
    readonly merchantId: "lindenwerk";
    readonly label: "Loft · Doppelbett";
    readonly kind: "furniture";
    readonly priceCents: 2200;
    readonly dailyStock: 2;
    readonly color: "#525b61";
    readonly style: "loft";
    readonly form: "full-bed";
}, {
    readonly id: "loft-full-cabinet";
    readonly merchantId: "lindenwerk";
    readonly label: "Loft · Sideboard";
    readonly kind: "furniture";
    readonly priceCents: 1300;
    readonly dailyStock: 2;
    readonly color: "#525b61";
    readonly style: "loft";
    readonly form: "full-cabinet";
}, {
    readonly id: "loft-full-kitchen";
    readonly merchantId: "lindenwerk";
    readonly label: "Loft · Küchenmodul";
    readonly kind: "furniture";
    readonly priceCents: 2400;
    readonly dailyStock: 2;
    readonly color: "#525b61";
    readonly style: "loft";
    readonly form: "full-kitchen";
}, {
    readonly id: "loft-full-vanity";
    readonly merchantId: "lindenwerk";
    readonly label: "Loft · Waschtisch";
    readonly kind: "furniture";
    readonly priceCents: 1800;
    readonly dailyStock: 2;
    readonly color: "#525b61";
    readonly style: "loft";
    readonly form: "full-vanity";
}, {
    readonly id: "loft-full-desk";
    readonly merchantId: "lindenwerk";
    readonly label: "Loft · Schreibtisch";
    readonly kind: "furniture";
    readonly priceCents: 1400;
    readonly dailyStock: 2;
    readonly color: "#525b61";
    readonly style: "loft";
    readonly form: "full-desk";
}, {
    readonly id: "loft-full-bench";
    readonly merchantId: "lindenwerk";
    readonly label: "Loft · Trainingsbank";
    readonly kind: "furniture";
    readonly priceCents: 1200;
    readonly dailyStock: 2;
    readonly color: "#525b61";
    readonly style: "loft";
    readonly form: "full-bench";
}, {
    readonly id: "contemporary-full-sofa";
    readonly merchantId: "lindenwerk";
    readonly label: "Contemporary · Sofa";
    readonly kind: "furniture";
    readonly priceCents: 1670;
    readonly dailyStock: 2;
    readonly color: "#b8b6aa";
    readonly style: "contemporary";
    readonly form: "full-sofa";
}, {
    readonly id: "contemporary-full-coffee";
    readonly merchantId: "lindenwerk";
    readonly label: "Contemporary · Couchtisch";
    readonly kind: "furniture";
    readonly priceCents: 970;
    readonly dailyStock: 2;
    readonly color: "#b8b6aa";
    readonly style: "contemporary";
    readonly form: "full-coffee";
}, {
    readonly id: "contemporary-full-bed";
    readonly merchantId: "lindenwerk";
    readonly label: "Contemporary · Doppelbett";
    readonly kind: "furniture";
    readonly priceCents: 2270;
    readonly dailyStock: 2;
    readonly color: "#b8b6aa";
    readonly style: "contemporary";
    readonly form: "full-bed";
}, {
    readonly id: "contemporary-full-cabinet";
    readonly merchantId: "lindenwerk";
    readonly label: "Contemporary · Sideboard";
    readonly kind: "furniture";
    readonly priceCents: 1370;
    readonly dailyStock: 2;
    readonly color: "#b8b6aa";
    readonly style: "contemporary";
    readonly form: "full-cabinet";
}, {
    readonly id: "contemporary-full-kitchen";
    readonly merchantId: "lindenwerk";
    readonly label: "Contemporary · Küchenmodul";
    readonly kind: "furniture";
    readonly priceCents: 2470;
    readonly dailyStock: 2;
    readonly color: "#b8b6aa";
    readonly style: "contemporary";
    readonly form: "full-kitchen";
}, {
    readonly id: "contemporary-full-vanity";
    readonly merchantId: "lindenwerk";
    readonly label: "Contemporary · Waschtisch";
    readonly kind: "furniture";
    readonly priceCents: 1870;
    readonly dailyStock: 2;
    readonly color: "#b8b6aa";
    readonly style: "contemporary";
    readonly form: "full-vanity";
}, {
    readonly id: "contemporary-full-desk";
    readonly merchantId: "lindenwerk";
    readonly label: "Contemporary · Schreibtisch";
    readonly kind: "furniture";
    readonly priceCents: 1470;
    readonly dailyStock: 2;
    readonly color: "#b8b6aa";
    readonly style: "contemporary";
    readonly form: "full-desk";
}, {
    readonly id: "contemporary-full-bench";
    readonly merchantId: "lindenwerk";
    readonly label: "Contemporary · Trainingsbank";
    readonly kind: "furniture";
    readonly priceCents: 1270;
    readonly dailyStock: 2;
    readonly color: "#b8b6aa";
    readonly style: "contemporary";
    readonly form: "full-bench";
}, {
    readonly id: "brutalist-full-sofa";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutal · Sofa";
    readonly kind: "furniture";
    readonly priceCents: 1740;
    readonly dailyStock: 2;
    readonly color: "#8e9291";
    readonly style: "brutalist";
    readonly form: "full-sofa";
}, {
    readonly id: "brutalist-full-coffee";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutal · Couchtisch";
    readonly kind: "furniture";
    readonly priceCents: 1040;
    readonly dailyStock: 2;
    readonly color: "#8e9291";
    readonly style: "brutalist";
    readonly form: "full-coffee";
}, {
    readonly id: "brutalist-full-bed";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutal · Doppelbett";
    readonly kind: "furniture";
    readonly priceCents: 2340;
    readonly dailyStock: 2;
    readonly color: "#8e9291";
    readonly style: "brutalist";
    readonly form: "full-bed";
}, {
    readonly id: "brutalist-full-cabinet";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutal · Sideboard";
    readonly kind: "furniture";
    readonly priceCents: 1440;
    readonly dailyStock: 2;
    readonly color: "#8e9291";
    readonly style: "brutalist";
    readonly form: "full-cabinet";
}, {
    readonly id: "brutalist-full-kitchen";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutal · Küchenmodul";
    readonly kind: "furniture";
    readonly priceCents: 2540;
    readonly dailyStock: 2;
    readonly color: "#8e9291";
    readonly style: "brutalist";
    readonly form: "full-kitchen";
}, {
    readonly id: "brutalist-full-vanity";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutal · Waschtisch";
    readonly kind: "furniture";
    readonly priceCents: 1940;
    readonly dailyStock: 2;
    readonly color: "#8e9291";
    readonly style: "brutalist";
    readonly form: "full-vanity";
}, {
    readonly id: "brutalist-full-desk";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutal · Schreibtisch";
    readonly kind: "furniture";
    readonly priceCents: 1540;
    readonly dailyStock: 2;
    readonly color: "#8e9291";
    readonly style: "brutalist";
    readonly form: "full-desk";
}, {
    readonly id: "brutalist-full-bench";
    readonly merchantId: "lindenwerk";
    readonly label: "Brutal · Trainingsbank";
    readonly kind: "furniture";
    readonly priceCents: 1340;
    readonly dailyStock: 2;
    readonly color: "#8e9291";
    readonly style: "brutalist";
    readonly form: "full-bench";
}, {
    readonly id: "midcentury-full-sofa";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro · Sofa";
    readonly kind: "furniture";
    readonly priceCents: 1810;
    readonly dailyStock: 2;
    readonly color: "#956347";
    readonly style: "midcentury";
    readonly form: "full-sofa";
}, {
    readonly id: "midcentury-full-coffee";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro · Couchtisch";
    readonly kind: "furniture";
    readonly priceCents: 1110;
    readonly dailyStock: 2;
    readonly color: "#956347";
    readonly style: "midcentury";
    readonly form: "full-coffee";
}, {
    readonly id: "midcentury-full-bed";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro · Doppelbett";
    readonly kind: "furniture";
    readonly priceCents: 2410;
    readonly dailyStock: 2;
    readonly color: "#956347";
    readonly style: "midcentury";
    readonly form: "full-bed";
}, {
    readonly id: "midcentury-full-cabinet";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro · Sideboard";
    readonly kind: "furniture";
    readonly priceCents: 1510;
    readonly dailyStock: 2;
    readonly color: "#956347";
    readonly style: "midcentury";
    readonly form: "full-cabinet";
}, {
    readonly id: "midcentury-full-kitchen";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro · Küchenmodul";
    readonly kind: "furniture";
    readonly priceCents: 2610;
    readonly dailyStock: 2;
    readonly color: "#956347";
    readonly style: "midcentury";
    readonly form: "full-kitchen";
}, {
    readonly id: "midcentury-full-vanity";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro · Waschtisch";
    readonly kind: "furniture";
    readonly priceCents: 2010;
    readonly dailyStock: 2;
    readonly color: "#956347";
    readonly style: "midcentury";
    readonly form: "full-vanity";
}, {
    readonly id: "midcentury-full-desk";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro · Schreibtisch";
    readonly kind: "furniture";
    readonly priceCents: 1610;
    readonly dailyStock: 2;
    readonly color: "#956347";
    readonly style: "midcentury";
    readonly form: "full-desk";
}, {
    readonly id: "midcentury-full-bench";
    readonly merchantId: "lindenwerk";
    readonly label: "Retro · Trainingsbank";
    readonly kind: "furniture";
    readonly priceCents: 1410;
    readonly dailyStock: 2;
    readonly color: "#956347";
    readonly style: "midcentury";
    readonly form: "full-bench";
}, {
    readonly id: "studio-full-sofa";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio · Sofa";
    readonly kind: "furniture";
    readonly priceCents: 1880;
    readonly dailyStock: 2;
    readonly color: "#435d71";
    readonly style: "studio";
    readonly form: "full-sofa";
}, {
    readonly id: "studio-full-coffee";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio · Couchtisch";
    readonly kind: "furniture";
    readonly priceCents: 1180;
    readonly dailyStock: 2;
    readonly color: "#435d71";
    readonly style: "studio";
    readonly form: "full-coffee";
}, {
    readonly id: "studio-full-bed";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio · Doppelbett";
    readonly kind: "furniture";
    readonly priceCents: 2480;
    readonly dailyStock: 2;
    readonly color: "#435d71";
    readonly style: "studio";
    readonly form: "full-bed";
}, {
    readonly id: "studio-full-cabinet";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio · Sideboard";
    readonly kind: "furniture";
    readonly priceCents: 1580;
    readonly dailyStock: 2;
    readonly color: "#435d71";
    readonly style: "studio";
    readonly form: "full-cabinet";
}, {
    readonly id: "studio-full-kitchen";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio · Küchenmodul";
    readonly kind: "furniture";
    readonly priceCents: 2680;
    readonly dailyStock: 2;
    readonly color: "#435d71";
    readonly style: "studio";
    readonly form: "full-kitchen";
}, {
    readonly id: "studio-full-vanity";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio · Waschtisch";
    readonly kind: "furniture";
    readonly priceCents: 2080;
    readonly dailyStock: 2;
    readonly color: "#435d71";
    readonly style: "studio";
    readonly form: "full-vanity";
}, {
    readonly id: "studio-full-desk";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio · Schreibtisch";
    readonly kind: "furniture";
    readonly priceCents: 1680;
    readonly dailyStock: 2;
    readonly color: "#435d71";
    readonly style: "studio";
    readonly form: "full-desk";
}, {
    readonly id: "studio-full-bench";
    readonly merchantId: "lindenwerk";
    readonly label: "Studio · Trainingsbank";
    readonly kind: "furniture";
    readonly priceCents: 1480;
    readonly dailyStock: 2;
    readonly color: "#435d71";
    readonly style: "studio";
    readonly form: "full-bench";
}, {
    readonly id: "gallery-full-sofa";
    readonly merchantId: "lindenwerk";
    readonly label: "Gallery · Sofa";
    readonly kind: "furniture";
    readonly priceCents: 1950;
    readonly dailyStock: 2;
    readonly color: "#a64f43";
    readonly style: "gallery";
    readonly form: "full-sofa";
}, {
    readonly id: "gallery-full-coffee";
    readonly merchantId: "lindenwerk";
    readonly label: "Gallery · Couchtisch";
    readonly kind: "furniture";
    readonly priceCents: 1250;
    readonly dailyStock: 2;
    readonly color: "#a64f43";
    readonly style: "gallery";
    readonly form: "full-coffee";
}, {
    readonly id: "gallery-full-bed";
    readonly merchantId: "lindenwerk";
    readonly label: "Gallery · Doppelbett";
    readonly kind: "furniture";
    readonly priceCents: 2550;
    readonly dailyStock: 2;
    readonly color: "#a64f43";
    readonly style: "gallery";
    readonly form: "full-bed";
}, {
    readonly id: "gallery-full-cabinet";
    readonly merchantId: "lindenwerk";
    readonly label: "Gallery · Sideboard";
    readonly kind: "furniture";
    readonly priceCents: 1650;
    readonly dailyStock: 2;
    readonly color: "#a64f43";
    readonly style: "gallery";
    readonly form: "full-cabinet";
}, {
    readonly id: "gallery-full-kitchen";
    readonly merchantId: "lindenwerk";
    readonly label: "Gallery · Küchenmodul";
    readonly kind: "furniture";
    readonly priceCents: 2750;
    readonly dailyStock: 2;
    readonly color: "#a64f43";
    readonly style: "gallery";
    readonly form: "full-kitchen";
}, {
    readonly id: "gallery-full-vanity";
    readonly merchantId: "lindenwerk";
    readonly label: "Gallery · Waschtisch";
    readonly kind: "furniture";
    readonly priceCents: 2150;
    readonly dailyStock: 2;
    readonly color: "#a64f43";
    readonly style: "gallery";
    readonly form: "full-vanity";
}, {
    readonly id: "gallery-full-desk";
    readonly merchantId: "lindenwerk";
    readonly label: "Gallery · Schreibtisch";
    readonly kind: "furniture";
    readonly priceCents: 1750;
    readonly dailyStock: 2;
    readonly color: "#a64f43";
    readonly style: "gallery";
    readonly form: "full-desk";
}, {
    readonly id: "gallery-full-bench";
    readonly merchantId: "lindenwerk";
    readonly label: "Gallery · Trainingsbank";
    readonly kind: "furniture";
    readonly priceCents: 1550;
    readonly dailyStock: 2;
    readonly color: "#a64f43";
    readonly style: "gallery";
    readonly form: "full-bench";
}];
type ProductId = typeof products[number]['id'];
type Tile = {
    x: number;
    y: number;
};
type Scope = 'PRIVATE' | 'SHARED' | 'PUBLIC';
export type Fund = 'PERSONAL' | 'COTTAGE' | 'COMMUNITY' | 'EARNED';
type ProposalView = {
    id: string;
    actorId: string;
    status: string;
    electorate: string[];
    votes: Record<string, string>;
    productId: string | null;
    roomId: string | null;
    tile: Tile | null;
    used: boolean;
};
type UseSession = {
    actorId: string;
    target: Tile;
    reservedAt: number;
    startedAt: number | null;
    observedAt: number;
    minutes: number;
    repairHammerId?: string;
};
type UseReceipt = {
    actorId: string;
    at: number;
    minutes: number;
    outcome: 'COMPLETED' | 'INTERRUPTED' | 'CANCELLED';
};
type Order = {
    id: string;
    actorId: string;
    productId: ProductId;
    priceCents: number;
    fund: Fund;
    proposalId: string | null;
    roomId: string;
    tile: Tile;
    orderedAt: number;
    dueAt: number;
    deliveredAt: number | null;
    collectedAt: number | null;
    placedAt: number | null;
    use?: UseSession;
    lastUse?: UseReceipt;
    condition?: number;
    lastRepair?: UseReceipt;
};
export interface FurnishingState {
    orders: Order[];
    architect: {
        personId: string;
        proposalId: string;
        appointedAt: number;
    } | null;
}
export type FurnishingAction = {
    type: 'FURNISH_PROPOSE' | 'FURNISH_ORDER';
    actorId: string;
    productId: ProductId;
    roomId: string;
    tile: Tile;
    proposalId: string | null;
} | {
    type: 'FURNISH_DELIVER';
    actorId: 'world';
    orderId: string;
} | {
    type: 'FURNISH_COLLECT' | 'FURNISH_PLACE';
    actorId: string;
    orderId: string;
} | {
    type: 'FURNISH_USE_RESERVE';
    actorId: string;
    orderId: string;
    tile: Tile;
} | {
    type: 'FURNISH_USE_REPAIR';
    actorId: string;
    orderId: string;
    tile: Tile;
    hammerId: string;
} | {
    type: 'FURNISH_USE_START' | 'FURNISH_USE_CANCEL';
    actorId: string;
    orderId: string;
} | {
    type: 'FURNISH_USE_OBSERVE';
    actorId: 'world';
    orderId: string;
} | {
    type: 'FURNISH_MOVE';
    actorId: string;
    orderId: string;
    tile: Tile;
} | {
    type: 'FURNISH_NOMINATE' | 'FURNISH_APPOINT';
    actorId: string;
    proposalId: string;
};
export declare const FURNISHING_EVENTS: readonly ["FurnishingOrderedV1", "FurnishingDeliveredV1", "FurnishingCollectedV1", "FurnishingPlacedV1", "FurnishingMovedV1", "FurnishingArchitectAppointedV1", "FurnishingUseReservedV1", "FurnishingUseStartedV1", "FurnishingUseMinuteV1", "FurnishingUseCompletedV1", "FurnishingUseInterruptedV1", "FurnishingUseCancelledV1"];
export declare const furnishingPhysicsEnabled: (s: DomainStateV2) => boolean;
export declare function designSummary(productId: string, roomId: string, tile: Tile): string;
export declare function projectFurnishingUses(s: DomainStateV2): {
    needs: {
        energy: number;
        social: number;
        stress: number;
    };
    condition?: number | undefined;
    maxCondition?: number | undefined;
    repairNeeded?: boolean | undefined;
    repairEligible?: boolean | undefined;
    repairHammerId?: string | null | undefined;
    orderId: string;
    actorId: string;
    productId: "candle-set" | "floor-cushion" | "woven-rug" | "leaf-pot" | "clay-tiles" | "sage-tiles" | "round-pouf" | "floor-tray" | "striped-runner" | "round-mat" | "vase-ceramic" | "table-lantern" | "succulent-bowl" | "sand-tiles" | "blue-tiles" | "oak-stool" | "steel-stool" | "velvet-stool" | "side-table-oak" | "side-table-black" | "side-table-white" | "beanbag" | "storage-chest" | "open-crate" | "metal-crate" | "geometric-rug" | "cream-rug" | "oriental-rug" | "jute-rug" | "dark-runner" | "patchwork-rug" | "knit-mat" | "blue-runner" | "fern-pot" | "cactus-pot" | "flower-pot" | "bonsai" | "stone-bowl" | "fruit-bowl" | "glass-vase" | "pattern-vase" | "sculpture" | "book-stack" | "record-stack" | "desk-clock" | "metal-lantern" | "woven-basket" | "photo-frame" | "oak-floor" | "walnut-floor" | "concrete-floor" | "white-tiles" | "pattern-tiles" | "cork-floor" | "loft-wire-stool" | "loft-steel-table" | "loft-locker" | "loft-cage-lamp" | "loft-print" | "loft-rug" | "loft-floor" | "loft-clock" | "modern-cube" | "modern-table" | "modern-lamp" | "modern-vase" | "modern-print" | "modern-rug" | "modern-floor" | "modern-tray" | "brutal-cube" | "brutal-table" | "brutal-sculpture" | "brutal-lamp" | "brutal-print" | "brutal-rug" | "brutal-floor" | "brutal-bowl" | "mid-stool" | "mid-table" | "mid-lamp" | "mid-record" | "mid-print" | "mid-rug" | "mid-floor" | "mid-clock" | "tech-stool" | "tech-table" | "tech-speaker" | "tech-controller" | "tech-light" | "tech-rug" | "tech-floor" | "tech-headphones" | "gallery-stool" | "gallery-table" | "gallery-art" | "gallery-print" | "gallery-lamp" | "gallery-rug" | "gallery-floor" | "gallery-frame" | "loft-snake" | "cont-monstera" | "brutal-agave" | "mid-rubber" | "studio-palm" | "gallery-plant" | "loft-tripod" | "cont-arc" | "brutal-tube" | "mid-shade" | "studio-tube" | "gallery-orb" | "loft-radio" | "cont-display" | "brutal-radio" | "mid-camera" | "studio-console" | "gallery-radio" | "loft-chair" | "cont-chair" | "brutal-bench" | "mid-chair" | "studio-chair" | "gallery-chair" | "loft-wire" | "cont-vessel" | "brutal-arch" | "mid-mask" | "studio-figure" | "gallery-stack" | "loft-mat" | "cont-mat" | "brutal-mat" | "mid-mat" | "studio-mat" | "gallery-mat" | "loft-full-sofa" | "loft-full-coffee" | "loft-full-bed" | "loft-full-cabinet" | "loft-full-kitchen" | "loft-full-vanity" | "loft-full-desk" | "loft-full-bench" | "contemporary-full-sofa" | "contemporary-full-coffee" | "contemporary-full-bed" | "contemporary-full-cabinet" | "contemporary-full-kitchen" | "contemporary-full-vanity" | "contemporary-full-desk" | "contemporary-full-bench" | "brutalist-full-sofa" | "brutalist-full-coffee" | "brutalist-full-bed" | "brutalist-full-cabinet" | "brutalist-full-kitchen" | "brutalist-full-vanity" | "brutalist-full-desk" | "brutalist-full-bench" | "midcentury-full-sofa" | "midcentury-full-coffee" | "midcentury-full-bed" | "midcentury-full-cabinet" | "midcentury-full-kitchen" | "midcentury-full-vanity" | "midcentury-full-desk" | "midcentury-full-bench" | "studio-full-sofa" | "studio-full-coffee" | "studio-full-bed" | "studio-full-cabinet" | "studio-full-kitchen" | "studio-full-vanity" | "studio-full-desk" | "studio-full-bench" | "gallery-full-sofa" | "gallery-full-coffee" | "gallery-full-bed" | "gallery-full-cabinet" | "gallery-full-kitchen" | "gallery-full-vanity" | "gallery-full-desk" | "gallery-full-bench";
    capability: {
        readonly kind: "RELAX";
        readonly duration: 12;
        readonly energy: 3;
        readonly stress: -8;
    } | {
        readonly kind: "NAP";
        readonly duration: 25;
        readonly energy: 12;
        readonly stress: -4;
    } | {
        readonly kind: "TRAIN";
        readonly duration: 15;
        readonly energy: -8;
        readonly stress: -6;
    };
    accessTiles: Tile[];
    use: UseSession | null;
    lastUse: UseReceipt | null;
    eligible: boolean;
}[];
export declare function prepareFurnishingAction(s: DomainStateV2, a: FurnishingAction): Change;
export declare function applyFurnishingEvent(s: DomainStateV2, type: string, p: Record<string, any>): void;
export declare function validateFurnishings(s: DomainStateV2): undefined;
export declare function projectFurnishings(s: DomainStateV2, { includeSpots }?: {
    includeSpots?: boolean | undefined;
}): {
    merchants: readonly [{
        readonly id: "lindenwerk";
        readonly name: "Lindenwerk";
        readonly deliveryMinutes: 90;
    }, {
        readonly id: "farbfaden";
        readonly name: "Farbe & Faden";
        readonly deliveryMinutes: 60;
    }];
    styles: readonly [{
        readonly id: "loft";
        readonly label: "Urban Loft";
        readonly collection: "urban";
    }, {
        readonly id: "contemporary";
        readonly label: "Contemporary";
        readonly collection: "urban";
    }, {
        readonly id: "brutalist";
        readonly label: "Brutalismus";
        readonly collection: "urban";
    }, {
        readonly id: "midcentury";
        readonly label: "Mid-Century Modern";
        readonly collection: "urban";
    }, {
        readonly id: "studio";
        readonly label: "Tech & Music Studio";
        readonly collection: "urban";
    }, {
        readonly id: "gallery";
        readonly label: "Urban Gallery";
        readonly collection: "urban";
    }, {
        readonly id: "cozy";
        readonly label: "Gemütlich (Bestand)";
        readonly collection: "legacy";
    }, {
        readonly id: "natural";
        readonly label: "Natürlich (Bestand)";
        readonly collection: "legacy";
    }, {
        readonly id: "minimal";
        readonly label: "Minimalistisch (Bestand)";
        readonly collection: "legacy";
    }, {
        readonly id: "industrial";
        readonly label: "Industrial (Bestand)";
        readonly collection: "legacy";
    }, {
        readonly id: "creative";
        readonly label: "Kreativ (Bestand)";
        readonly collection: "legacy";
    }, {
        readonly id: "classic";
        readonly label: "Klassisch (Bestand)";
        readonly collection: "legacy";
    }];
    categories: readonly [{
        readonly id: "living";
        readonly label: "Wohnzimmer";
    }, {
        readonly id: "bedroom";
        readonly label: "Schlafzimmer & Stauraum";
    }, {
        readonly id: "kitchen";
        readonly label: "Küche";
    }, {
        readonly id: "bathroom";
        readonly label: "Badezimmer";
    }, {
        readonly id: "workspace";
        readonly label: "Gaming & Arbeitsplatz";
    }, {
        readonly id: "fitness";
        readonly label: "Fitness";
    }, {
        readonly id: "furniture";
        readonly label: "Kleinmöbel & Sitze";
    }, {
        readonly id: "plants";
        readonly label: "Pflanzen & Gefäße";
    }, {
        readonly id: "lighting";
        readonly label: "Leuchten (Dekoration)";
    }, {
        readonly id: "technology";
        readonly label: "Technik & Musik (Dekoration)";
    }, {
        readonly id: "art";
        readonly label: "Kunst & Grafik";
    }, {
        readonly id: "textiles";
        readonly label: "Teppiche & Textilien";
    }, {
        readonly id: "surfaces";
        readonly label: "Bodenmaterialien";
    }, {
        readonly id: "accessories";
        readonly label: "Wohnaccessoires";
    }];
    products: ({
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "floor-cushion";
        merchantId: "lindenwerk";
        label: "Bodenkissen";
        kind: "furniture";
        priceCents: 360;
        dailyStock: 2;
        color: "#bd7045";
        style: "cozy";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "woven-rug";
        merchantId: "farbfaden";
        label: "Webteppich";
        kind: "textile";
        priceCents: 280;
        dailyStock: 3;
        color: "#698f9f";
        style: "cozy";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "leaf-pot";
        merchantId: "lindenwerk";
        label: "Kleiner Pflanztopf";
        kind: "decoration";
        priceCents: 180;
        dailyStock: 3;
        color: "#7d9e5d";
        style: "natural";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "clay-tiles";
        merchantId: "farbfaden";
        label: "Terrakotta-Bodenfliesen";
        kind: "finish";
        priceCents: 320;
        dailyStock: 2;
        color: "#ce8a62";
        style: "classic";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "sage-tiles";
        merchantId: "farbfaden";
        label: "Salbeigrüne Bodenfliesen";
        kind: "finish";
        priceCents: 320;
        dailyStock: 2;
        color: "#8ba687";
        style: "natural";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "round-pouf";
        merchantId: "lindenwerk";
        label: "Runder Sitzpouf";
        kind: "furniture";
        priceCents: 450;
        dailyStock: 2;
        color: "#a58bb8";
        style: "creative";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "floor-tray";
        merchantId: "lindenwerk";
        label: "Niedriges Bodentablett";
        kind: "furniture";
        priceCents: 240;
        dailyStock: 3;
        color: "#bb8750";
        style: "natural";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "striped-runner";
        merchantId: "farbfaden";
        label: "Gestreifter Läufer";
        kind: "textile";
        priceCents: 340;
        dailyStock: 3;
        color: "#bc8659";
        style: "classic";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "round-mat";
        merchantId: "farbfaden";
        label: "Runde Bodenmatte";
        kind: "textile";
        priceCents: 260;
        dailyStock: 3;
        color: "#a4a779";
        style: "minimal";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "vase-ceramic";
        merchantId: "lindenwerk";
        label: "Keramikvase";
        kind: "decoration";
        priceCents: 220;
        dailyStock: 3;
        color: "#a5bdc0";
        style: "minimal";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "table-lantern";
        merchantId: "lindenwerk";
        label: "Dekolaterne";
        kind: "decoration";
        priceCents: 310;
        dailyStock: 2;
        color: "#d2aa63";
        style: "classic";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "succulent-bowl";
        merchantId: "lindenwerk";
        label: "Sukkulentenschale";
        kind: "decoration";
        priceCents: 250;
        dailyStock: 3;
        color: "#91a767";
        style: "natural";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "sand-tiles";
        merchantId: "farbfaden";
        label: "Sandfarbene Bodenfliesen";
        kind: "finish";
        priceCents: 320;
        dailyStock: 2;
        color: "#c9b795";
        style: "minimal";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "blue-tiles";
        merchantId: "farbfaden";
        label: "Blaue Mosaikfliesen";
        kind: "finish";
        priceCents: 380;
        dailyStock: 2;
        color: "#638ba7";
        style: "creative";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "oak-stool";
        merchantId: "lindenwerk";
        label: "Eichenhocker";
        kind: "furniture";
        priceCents: 490;
        dailyStock: 2;
        color: "#b98a58";
        style: "natural";
        form: "stool";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "steel-stool";
        merchantId: "lindenwerk";
        label: "Metallhocker";
        kind: "furniture";
        priceCents: 540;
        dailyStock: 2;
        color: "#86959b";
        style: "industrial";
        form: "stool";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "velvet-stool";
        merchantId: "lindenwerk";
        label: "Samthocker";
        kind: "furniture";
        priceCents: 620;
        dailyStock: 2;
        color: "#9b5877";
        style: "classic";
        form: "stool";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "side-table-oak";
        merchantId: "lindenwerk";
        label: "Eichen-Beistelltisch";
        kind: "furniture";
        priceCents: 690;
        dailyStock: 2;
        color: "#b48a62";
        style: "natural";
        form: "table";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "side-table-black";
        merchantId: "lindenwerk";
        label: "Schwarzer Beistelltisch";
        kind: "furniture";
        priceCents: 720;
        dailyStock: 2;
        color: "#585c60";
        style: "industrial";
        form: "table";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "side-table-white";
        merchantId: "lindenwerk";
        label: "Weißer Beistelltisch";
        kind: "furniture";
        priceCents: 680;
        dailyStock: 2;
        color: "#e0ddd2";
        style: "minimal";
        form: "table";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "beanbag";
        merchantId: "lindenwerk";
        label: "Sitzsack";
        kind: "furniture";
        priceCents: 640;
        dailyStock: 2;
        color: "#bf775d";
        style: "cozy";
        form: "beanbag";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "storage-chest";
        merchantId: "lindenwerk";
        label: "Kleine Holztruhe";
        kind: "furniture";
        priceCents: 780;
        dailyStock: 2;
        color: "#966940";
        style: "classic";
        form: "chest";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "open-crate";
        merchantId: "lindenwerk";
        label: "Holzkiste";
        kind: "furniture";
        priceCents: 390;
        dailyStock: 3;
        color: "#c5a36a";
        style: "natural";
        form: "crate";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "metal-crate";
        merchantId: "lindenwerk";
        label: "Metallbox";
        kind: "furniture";
        priceCents: 510;
        dailyStock: 2;
        color: "#7e8a94";
        style: "industrial";
        form: "crate";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "geometric-rug";
        merchantId: "farbfaden";
        label: "Geometrischer Teppich";
        kind: "textile";
        priceCents: 420;
        dailyStock: 3;
        color: "#c5736d";
        style: "creative";
        form: "geometric";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "cream-rug";
        merchantId: "farbfaden";
        label: "Cremefarbener Teppich";
        kind: "textile";
        priceCents: 390;
        dailyStock: 3;
        color: "#d6cbb7";
        style: "minimal";
        form: "border-rug";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "oriental-rug";
        merchantId: "farbfaden";
        label: "Orientteppich";
        kind: "textile";
        priceCents: 590;
        dailyStock: 2;
        color: "#934d55";
        style: "classic";
        form: "ornate";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "jute-rug";
        merchantId: "farbfaden";
        label: "Jutematte";
        kind: "textile";
        priceCents: 380;
        dailyStock: 3;
        color: "#b6a079";
        style: "natural";
        form: "jute";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "dark-runner";
        merchantId: "farbfaden";
        label: "Dunkler Läufer";
        kind: "textile";
        priceCents: 370;
        dailyStock: 3;
        color: "#56616b";
        style: "industrial";
        form: "runner";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "patchwork-rug";
        merchantId: "farbfaden";
        label: "Patchworkteppich";
        kind: "textile";
        priceCents: 480;
        dailyStock: 3;
        color: "#c58b48";
        style: "creative";
        form: "patchwork";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "knit-mat";
        merchantId: "farbfaden";
        label: "Strickmatte";
        kind: "textile";
        priceCents: 340;
        dailyStock: 3;
        color: "#bca2ad";
        style: "cozy";
        form: "knit";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "blue-runner";
        merchantId: "farbfaden";
        label: "Blauer Läufer";
        kind: "textile";
        priceCents: 340;
        dailyStock: 3;
        color: "#678ca6";
        style: "minimal";
        form: "runner";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "fern-pot";
        merchantId: "lindenwerk";
        label: "Farn im Topf";
        kind: "decoration";
        priceCents: 360;
        dailyStock: 3;
        color: "#649563";
        style: "natural";
        form: "fern";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "cactus-pot";
        merchantId: "lindenwerk";
        label: "Kaktus";
        kind: "decoration";
        priceCents: 290;
        dailyStock: 3;
        color: "#799b58";
        style: "minimal";
        form: "cactus";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "flower-pot";
        merchantId: "lindenwerk";
        label: "Blühende Zimmerpflanze";
        kind: "decoration";
        priceCents: 330;
        dailyStock: 3;
        color: "#d98ba6";
        style: "cozy";
        form: "flower";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "bonsai";
        merchantId: "lindenwerk";
        label: "Bonsai";
        kind: "decoration";
        priceCents: 650;
        dailyStock: 2;
        color: "#709560";
        style: "classic";
        form: "bonsai";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "stone-bowl";
        merchantId: "lindenwerk";
        label: "Steinschale";
        kind: "decoration";
        priceCents: 310;
        dailyStock: 3;
        color: "#a6a8a2";
        style: "minimal";
        form: "bowl";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "fruit-bowl";
        merchantId: "lindenwerk";
        label: "Obstschale (Deko)";
        kind: "decoration";
        priceCents: 360;
        dailyStock: 3;
        color: "#b97a52";
        style: "cozy";
        form: "fruit";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "glass-vase";
        merchantId: "lindenwerk";
        label: "Glasvase";
        kind: "decoration";
        priceCents: 420;
        dailyStock: 3;
        color: "#9bc3c6";
        style: "minimal";
        form: "glass";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "pattern-vase";
        merchantId: "lindenwerk";
        label: "Gemusterte Vase";
        kind: "decoration";
        priceCents: 460;
        dailyStock: 3;
        color: "#c98751";
        style: "creative";
        form: "vase";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "candle-set";
        merchantId: "lindenwerk";
        label: "Kerzenset (Deko)";
        kind: "decoration";
        priceCents: 250;
        dailyStock: 3;
        color: "#dfc8a0";
        style: "cozy";
        form: "candles";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "sculpture";
        merchantId: "lindenwerk";
        label: "Abstrakte Skulptur";
        kind: "decoration";
        priceCents: 550;
        dailyStock: 2;
        color: "#c08e60";
        style: "creative";
        form: "sculpture";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "book-stack";
        merchantId: "lindenwerk";
        label: "Bücherstapel (Deko)";
        kind: "decoration";
        priceCents: 390;
        dailyStock: 3;
        color: "#895b60";
        style: "classic";
        form: "books";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "record-stack";
        merchantId: "lindenwerk";
        label: "Schallplatten (Deko)";
        kind: "decoration";
        priceCents: 490;
        dailyStock: 2;
        color: "#5f6674";
        style: "creative";
        form: "records";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "desk-clock";
        merchantId: "lindenwerk";
        label: "Tischuhr (Deko)";
        kind: "decoration";
        priceCents: 420;
        dailyStock: 3;
        color: "#b7a274";
        style: "classic";
        form: "clock";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "metal-lantern";
        merchantId: "lindenwerk";
        label: "Metalllaterne (Deko)";
        kind: "decoration";
        priceCents: 430;
        dailyStock: 3;
        color: "#75848d";
        style: "industrial";
        form: "lantern";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "woven-basket";
        merchantId: "lindenwerk";
        label: "Flechtkorb (Deko)";
        kind: "decoration";
        priceCents: 310;
        dailyStock: 3;
        color: "#b8955f";
        style: "natural";
        form: "basket";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "photo-frame";
        merchantId: "lindenwerk";
        label: "Bilderrahmen (Deko)";
        kind: "decoration";
        priceCents: 300;
        dailyStock: 3;
        color: "#b28b7a";
        style: "cozy";
        form: "frame";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "oak-floor";
        merchantId: "farbfaden";
        label: "Eichenoptik-Boden";
        kind: "finish";
        priceCents: 450;
        dailyStock: 3;
        color: "#b68b58";
        style: "natural";
        form: "planks";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "walnut-floor";
        merchantId: "farbfaden";
        label: "Nussbaumoptik-Boden";
        kind: "finish";
        priceCents: 490;
        dailyStock: 2;
        color: "#805e44";
        style: "classic";
        form: "planks";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "concrete-floor";
        merchantId: "farbfaden";
        label: "Betonoptik-Boden";
        kind: "finish";
        priceCents: 340;
        dailyStock: 3;
        color: "#92979a";
        style: "industrial";
        form: "concrete";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "white-tiles";
        merchantId: "farbfaden";
        label: "Weiße Bodenfliesen";
        kind: "finish";
        priceCents: 350;
        dailyStock: 3;
        color: "#dad8ce";
        style: "minimal";
        form: "tiles";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "pattern-tiles";
        merchantId: "farbfaden";
        label: "Bunte Zierfliesen";
        kind: "finish";
        priceCents: 440;
        dailyStock: 3;
        color: "#c38c69";
        style: "creative";
        form: "pattern-tiles";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "cork-floor";
        merchantId: "farbfaden";
        label: "Korkoptik-Boden";
        kind: "finish";
        priceCents: 390;
        dailyStock: 3;
        color: "#c2a176";
        style: "cozy";
        form: "cork";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-wire-stool";
        merchantId: "lindenwerk";
        label: "Drahtgestell-Hocker";
        kind: "furniture";
        priceCents: 590;
        dailyStock: 2;
        color: "#62696d";
        style: "loft";
        form: "wire-stool";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-steel-table";
        merchantId: "lindenwerk";
        label: "Stahl-Beistelltisch";
        kind: "furniture";
        priceCents: 730;
        dailyStock: 2;
        color: "#474d52";
        style: "loft";
        form: "metal-table";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-locker";
        merchantId: "lindenwerk";
        label: "Mini-Stahlspind (Deko)";
        kind: "decoration";
        priceCents: 710;
        dailyStock: 3;
        color: "#48565b";
        style: "loft";
        form: "locker";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-cage-lamp";
        merchantId: "lindenwerk";
        label: "Käfigleuchte (Deko)";
        kind: "decoration";
        priceCents: 490;
        dailyStock: 3;
        color: "#c4a16c";
        style: "loft";
        form: "cage-lamp";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-print";
        merchantId: "lindenwerk";
        label: "Schwarzweiß-Stadtfotografie";
        kind: "decoration";
        priceCents: 360;
        dailyStock: 3;
        color: "#68727b";
        style: "loft";
        form: "poster";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-rug";
        merchantId: "farbfaden";
        label: "Graphit-Teppich";
        kind: "textile";
        priceCents: 390;
        dailyStock: 3;
        color: "#434b50";
        style: "loft";
        form: "grid-rug";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-floor";
        merchantId: "farbfaden";
        label: "Dunkler Betonboden";
        kind: "finish";
        priceCents: 420;
        dailyStock: 3;
        color: "#565d61";
        style: "loft";
        form: "slab";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-clock";
        merchantId: "lindenwerk";
        label: "Industrie-Wanduhr (Standdeko)";
        kind: "decoration";
        priceCents: 390;
        dailyStock: 3;
        color: "#9ea6aa";
        style: "loft";
        form: "dial";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "modern-cube";
        merchantId: "lindenwerk";
        label: "Schwebender Look: Kubushocker";
        kind: "furniture";
        priceCents: 630;
        dailyStock: 2;
        color: "#d5d0c6";
        style: "contemporary";
        form: "cube";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "modern-table";
        merchantId: "lindenwerk";
        label: "Travertin-Beistelltisch";
        kind: "furniture";
        priceCents: 760;
        dailyStock: 2;
        color: "#bfb4a2";
        style: "contemporary";
        form: "plinth-table";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "modern-lamp";
        merchantId: "lindenwerk";
        label: "Pilzleuchte (Deko)";
        kind: "decoration";
        priceCents: 550;
        dailyStock: 3;
        color: "#d7d2c6";
        style: "contemporary";
        form: "dome-lamp";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "modern-vase";
        merchantId: "lindenwerk";
        label: "Schwarzes Designobjekt";
        kind: "decoration";
        priceCents: 440;
        dailyStock: 3;
        color: "#303538";
        style: "contemporary";
        form: "ring";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "modern-print";
        merchantId: "lindenwerk";
        label: "Architekturprint";
        kind: "decoration";
        priceCents: 350;
        dailyStock: 3;
        color: "#b0a79a";
        style: "contemporary";
        form: "poster";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "modern-rug";
        merchantId: "farbfaden";
        label: "Monochrom-Teppich";
        kind: "textile";
        priceCents: 460;
        dailyStock: 3;
        color: "#aaa9a1";
        style: "contemporary";
        form: "line-rug";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "modern-floor";
        merchantId: "farbfaden";
        label: "Großformat-Steinfliesen";
        kind: "finish";
        priceCents: 520;
        dailyStock: 3;
        color: "#bdbcb6";
        style: "contemporary";
        form: "slab";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "modern-tray";
        merchantId: "lindenwerk";
        label: "Rauchglas-Tablett";
        kind: "furniture";
        priceCents: 450;
        dailyStock: 2;
        color: "#777e80";
        style: "contemporary";
        form: "glass-tray";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutal-cube";
        merchantId: "lindenwerk";
        label: "Betonhocker";
        kind: "furniture";
        priceCents: 560;
        dailyStock: 2;
        color: "#8e9294";
        style: "brutalist";
        form: "cube";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutal-table";
        merchantId: "lindenwerk";
        label: "Monolith-Beistelltisch";
        kind: "furniture";
        priceCents: 730;
        dailyStock: 2;
        color: "#777b7e";
        style: "brutalist";
        form: "plinth-table";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutal-sculpture";
        merchantId: "lindenwerk";
        label: "Architektur-Monolith";
        kind: "decoration";
        priceCents: 490;
        dailyStock: 3;
        color: "#a3a6a6";
        style: "brutalist";
        form: "monolith";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutal-lamp";
        merchantId: "lindenwerk";
        label: "Beton-Lichtobjekt (Deko)";
        kind: "decoration";
        priceCents: 480;
        dailyStock: 3;
        color: "#858a89";
        style: "brutalist";
        form: "bar-lamp";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutal-print";
        merchantId: "lindenwerk";
        label: "Brutalismus-Fotoprint";
        kind: "decoration";
        priceCents: 340;
        dailyStock: 3;
        color: "#7e8388";
        style: "brutalist";
        form: "poster";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutal-rug";
        merchantId: "farbfaden";
        label: "Asphalt-Teppich";
        kind: "textile";
        priceCents: 390;
        dailyStock: 3;
        color: "#343b40";
        style: "brutalist";
        form: "line-rug";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutal-floor";
        merchantId: "farbfaden";
        label: "Sichtbetonplatten";
        kind: "finish";
        priceCents: 410;
        dailyStock: 3;
        color: "#999c9d";
        style: "brutalist";
        form: "slab";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutal-bowl";
        merchantId: "lindenwerk";
        label: "Steinobjekt, anthrazit";
        kind: "decoration";
        priceCents: 350;
        dailyStock: 3;
        color: "#50565a";
        style: "brutalist";
        form: "ring";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "mid-stool";
        merchantId: "lindenwerk";
        label: "Kognak-Sitzhocker";
        kind: "furniture";
        priceCents: 660;
        dailyStock: 2;
        color: "#a56b3e";
        style: "midcentury";
        form: "wire-stool";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "mid-table";
        merchantId: "lindenwerk";
        label: "Nussbaum-Nierentisch";
        kind: "furniture";
        priceCents: 740;
        dailyStock: 2;
        color: "#8d5a40";
        style: "midcentury";
        form: "kidney-table";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "mid-lamp";
        merchantId: "lindenwerk";
        label: "Messing-Kugelleuchte (Deko)";
        kind: "decoration";
        priceCents: 520;
        dailyStock: 3;
        color: "#b8a16d";
        style: "midcentury";
        form: "dome-lamp";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "mid-record";
        merchantId: "lindenwerk";
        label: "Plattenspieler (Deko)";
        kind: "decoration";
        priceCents: 760;
        dailyStock: 3;
        color: "#85583d";
        style: "midcentury";
        form: "turntable";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "mid-print";
        merchantId: "lindenwerk";
        label: "Retro-Grafik";
        kind: "decoration";
        priceCents: 370;
        dailyStock: 3;
        color: "#b66a45";
        style: "midcentury";
        form: "poster";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "mid-rug";
        merchantId: "farbfaden";
        label: "Retro-Bogen-Teppich";
        kind: "textile";
        priceCents: 480;
        dailyStock: 3;
        color: "#b0915d";
        style: "midcentury";
        form: "arc-rug";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "mid-floor";
        merchantId: "farbfaden";
        label: "Dunkles Fischgrätparkett";
        kind: "finish";
        priceCents: 550;
        dailyStock: 3;
        color: "#74513d";
        style: "midcentury";
        form: "herringbone";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "mid-clock";
        merchantId: "lindenwerk";
        label: "Design-Tischuhr";
        kind: "decoration";
        priceCents: 440;
        dailyStock: 3;
        color: "#aa8653";
        style: "midcentury";
        form: "dial";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "tech-stool";
        merchantId: "lindenwerk";
        label: "Schwarzer Studiohocker";
        kind: "furniture";
        priceCents: 620;
        dailyStock: 2;
        color: "#30373e";
        style: "studio";
        form: "wire-stool";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "tech-table";
        merchantId: "lindenwerk";
        label: "Kompakter Carbon-Beistelltisch";
        kind: "furniture";
        priceCents: 750;
        dailyStock: 2;
        color: "#313b46";
        style: "studio";
        form: "metal-table";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "tech-speaker";
        merchantId: "lindenwerk";
        label: "Studiomonitor (Deko)";
        kind: "decoration";
        priceCents: 730;
        dailyStock: 3;
        color: "#363f49";
        style: "studio";
        form: "speaker";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "tech-controller";
        merchantId: "lindenwerk";
        label: "MIDI-Controller (Deko)";
        kind: "decoration";
        priceCents: 690;
        dailyStock: 3;
        color: "#505966";
        style: "studio";
        form: "controller";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "tech-light";
        merchantId: "lindenwerk";
        label: "LED-Lichtobjekt (Deko)";
        kind: "decoration";
        priceCents: 490;
        dailyStock: 3;
        color: "#468da8";
        style: "studio";
        form: "bar-lamp";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "tech-rug";
        merchantId: "farbfaden";
        label: "Studio-Matte";
        kind: "textile";
        priceCents: 430;
        dailyStock: 3;
        color: "#394a59";
        style: "studio";
        form: "grid-rug";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "tech-floor";
        merchantId: "farbfaden";
        label: "Dunkler Vinylboden";
        kind: "finish";
        priceCents: 460;
        dailyStock: 3;
        color: "#46505b";
        style: "studio";
        form: "slab";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "tech-headphones";
        merchantId: "lindenwerk";
        label: "Kopfhörer (Deko)";
        kind: "decoration";
        priceCents: 450;
        dailyStock: 3;
        color: "#59616b";
        style: "studio";
        form: "headphones";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-stool";
        merchantId: "lindenwerk";
        label: "Kobaltblauer Designhocker";
        kind: "furniture";
        priceCents: 650;
        dailyStock: 2;
        color: "#426b9e";
        style: "gallery";
        form: "cube";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-table";
        merchantId: "lindenwerk";
        label: "Roter Metall-Beistelltisch";
        kind: "furniture";
        priceCents: 710;
        dailyStock: 2;
        color: "#a54d43";
        style: "gallery";
        form: "metal-table";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-art";
        merchantId: "lindenwerk";
        label: "Abstraktes Kunstobjekt";
        kind: "decoration";
        priceCents: 530;
        dailyStock: 3;
        color: "#b25742";
        style: "gallery";
        form: "monolith";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-print";
        merchantId: "lindenwerk";
        label: "Typografie-Kunstprint";
        kind: "decoration";
        priceCents: 380;
        dailyStock: 3;
        color: "#cbaf73";
        style: "gallery";
        form: "poster";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-lamp";
        merchantId: "lindenwerk";
        label: "Skulpturleuchte (Deko)";
        kind: "decoration";
        priceCents: 560;
        dailyStock: 3;
        color: "#b66c44";
        style: "gallery";
        form: "bar-lamp";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-rug";
        merchantId: "farbfaden";
        label: "Grafischer Bauhaus-Teppich";
        kind: "textile";
        priceCents: 480;
        dailyStock: 3;
        color: "#baab8b";
        style: "gallery";
        form: "arc-rug";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-floor";
        merchantId: "farbfaden";
        label: "Terrazzo, monochrom";
        kind: "finish";
        priceCents: 510;
        dailyStock: 3;
        color: "#a9a7a0";
        style: "gallery";
        form: "terrazzo";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-frame";
        merchantId: "lindenwerk";
        label: "Gerahmte Farbflächen";
        kind: "decoration";
        priceCents: 390;
        dailyStock: 3;
        color: "#517d88";
        style: "gallery";
        form: "poster";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-snake";
        merchantId: "lindenwerk";
        label: "Sansevieria · schwarzer Topf";
        kind: "decoration";
        priceCents: 420;
        dailyStock: 3;
        color: "#38494a";
        style: "loft";
        form: "planter";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "cont-monstera";
        merchantId: "lindenwerk";
        label: "Monstera · Steinzeug";
        kind: "decoration";
        priceCents: 580;
        dailyStock: 3;
        color: "#b2aba1";
        style: "contemporary";
        form: "planter";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutal-agave";
        merchantId: "lindenwerk";
        label: "Agave · Betonwürfel";
        kind: "decoration";
        priceCents: 490;
        dailyStock: 3;
        color: "#777b78";
        style: "brutalist";
        form: "planter";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "mid-rubber";
        merchantId: "lindenwerk";
        label: "Gummibaum · Nussbaumtopf";
        kind: "decoration";
        priceCents: 530;
        dailyStock: 3;
        color: "#976a49";
        style: "midcentury";
        form: "planter";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "studio-palm";
        merchantId: "lindenwerk";
        label: "Zierpalme · Graphit";
        kind: "decoration";
        priceCents: 560;
        dailyStock: 3;
        color: "#333b43";
        style: "studio";
        form: "planter";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-plant";
        merchantId: "lindenwerk";
        label: "Strelitzie · Kobalt";
        kind: "decoration";
        priceCents: 590;
        dailyStock: 3;
        color: "#426b9e";
        style: "gallery";
        form: "planter";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-tripod";
        merchantId: "lindenwerk";
        label: "Stativleuchte (Deko)";
        kind: "decoration";
        priceCents: 690;
        dailyStock: 3;
        color: "#4c5358";
        style: "loft";
        form: "floor-light";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "cont-arc";
        merchantId: "lindenwerk";
        label: "Bogenleuchte (Deko)";
        kind: "decoration";
        priceCents: 730;
        dailyStock: 3;
        color: "#c1bdb1";
        style: "contemporary";
        form: "floor-light";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutal-tube";
        merchantId: "lindenwerk";
        label: "Beton-Lichtstele (Deko)";
        kind: "decoration";
        priceCents: 620;
        dailyStock: 3;
        color: "#969a9a";
        style: "brutalist";
        form: "floor-light";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "mid-shade";
        merchantId: "lindenwerk";
        label: "Messing-Schirmleuchte (Deko)";
        kind: "decoration";
        priceCents: 670;
        dailyStock: 3;
        color: "#b39355";
        style: "midcentury";
        form: "floor-light";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "studio-tube";
        merchantId: "lindenwerk";
        label: "RGB-Lichtstab (Deko)";
        kind: "decoration";
        priceCents: 570;
        dailyStock: 3;
        color: "#528fae";
        style: "studio";
        form: "floor-light";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-orb";
        merchantId: "lindenwerk";
        label: "Kugellicht (Deko)";
        kind: "decoration";
        priceCents: 610;
        dailyStock: 3;
        color: "#ac5444";
        style: "gallery";
        form: "floor-light";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-radio";
        merchantId: "lindenwerk";
        label: "Industrieradio (Deko)";
        kind: "decoration";
        priceCents: 590;
        dailyStock: 3;
        color: "#555c60";
        style: "loft";
        form: "device";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "cont-display";
        merchantId: "lindenwerk";
        label: "Smart Display (Deko)";
        kind: "decoration";
        priceCents: 740;
        dailyStock: 3;
        color: "#b4bdc0";
        style: "contemporary";
        form: "device";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutal-radio";
        merchantId: "lindenwerk";
        label: "Beton-Lautsprecher (Deko)";
        kind: "decoration";
        priceCents: 690;
        dailyStock: 3;
        color: "#777d80";
        style: "brutalist";
        form: "device";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "mid-camera";
        merchantId: "lindenwerk";
        label: "Analogkamera (Deko)";
        kind: "decoration";
        priceCents: 660;
        dailyStock: 3;
        color: "#99734f";
        style: "midcentury";
        form: "device";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "studio-console";
        merchantId: "lindenwerk";
        label: "Spielekonsole (Deko)";
        kind: "decoration";
        priceCents: 780;
        dailyStock: 3;
        color: "#444b57";
        style: "studio";
        form: "device";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-radio";
        merchantId: "lindenwerk";
        label: "Designradio (Deko)";
        kind: "decoration";
        priceCents: 630;
        dailyStock: 3;
        color: "#b45543";
        style: "gallery";
        form: "device";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-chair";
        merchantId: "lindenwerk";
        label: "Stahl-Loungehocker";
        kind: "furniture";
        priceCents: 740;
        dailyStock: 3;
        color: "#535c62";
        style: "loft";
        form: "compact-seat";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "cont-chair";
        merchantId: "lindenwerk";
        label: "Kompakter Bouclé-Sitz";
        kind: "furniture";
        priceCents: 760;
        dailyStock: 3;
        color: "#c1beb3";
        style: "contemporary";
        form: "compact-seat";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutal-bench";
        merchantId: "lindenwerk";
        label: "Beton-Sitzblock";
        kind: "furniture";
        priceCents: 690;
        dailyStock: 3;
        color: "#92928b";
        style: "brutalist";
        form: "compact-seat";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "mid-chair";
        merchantId: "lindenwerk";
        label: "Kognak-Ledersitz";
        kind: "furniture";
        priceCents: 780;
        dailyStock: 3;
        color: "#a66b41";
        style: "midcentury";
        form: "compact-seat";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "studio-chair";
        merchantId: "lindenwerk";
        label: "Studio-Sitzhocker";
        kind: "furniture";
        priceCents: 710;
        dailyStock: 3;
        color: "#303c4a";
        style: "studio";
        form: "compact-seat";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-chair";
        merchantId: "lindenwerk";
        label: "Kobalt-Designsitz";
        kind: "furniture";
        priceCents: 720;
        dailyStock: 3;
        color: "#426ea7";
        style: "gallery";
        form: "compact-seat";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-wire";
        merchantId: "lindenwerk";
        label: "Drahtskulptur";
        kind: "decoration";
        priceCents: 370;
        dailyStock: 3;
        color: "#69787f";
        style: "loft";
        form: "art-object";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "cont-vessel";
        merchantId: "lindenwerk";
        label: "Rauchglas-Skulptur";
        kind: "decoration";
        priceCents: 460;
        dailyStock: 3;
        color: "#859c9f";
        style: "contemporary";
        form: "art-object";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutal-arch";
        merchantId: "lindenwerk";
        label: "Beton-Bogenskulptur";
        kind: "decoration";
        priceCents: 470;
        dailyStock: 3;
        color: "#9c9d95";
        style: "brutalist";
        form: "art-object";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "mid-mask";
        merchantId: "lindenwerk";
        label: "Abstrakte Holzplastik";
        kind: "decoration";
        priceCents: 440;
        dailyStock: 3;
        color: "#a6744c";
        style: "midcentury";
        form: "art-object";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "studio-figure";
        merchantId: "lindenwerk";
        label: "Chrom-Designfigur";
        kind: "decoration";
        priceCents: 550;
        dailyStock: 3;
        color: "#a5b1bb";
        style: "studio";
        form: "art-object";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-stack";
        merchantId: "lindenwerk";
        label: "Bauhaus-Farbskulptur";
        kind: "decoration";
        priceCents: 490;
        dailyStock: 3;
        color: "#b45241";
        style: "gallery";
        form: "art-object";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-mat";
        merchantId: "farbfaden";
        label: "Graphit-Läufer";
        kind: "textile";
        priceCents: 390;
        dailyStock: 3;
        color: "#4a5358";
        style: "loft";
        form: "modern-mat";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "cont-mat";
        merchantId: "farbfaden";
        label: "Sandfarbener Ovalteppich";
        kind: "textile";
        priceCents: 440;
        dailyStock: 3;
        color: "#bab4a5";
        style: "contemporary";
        form: "modern-mat";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutal-mat";
        merchantId: "farbfaden";
        label: "Asymmetrische Betonoptik-Matte";
        kind: "textile";
        priceCents: 410;
        dailyStock: 3;
        color: "#929794";
        style: "brutalist";
        form: "modern-mat";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "mid-mat";
        merchantId: "farbfaden";
        label: "Retro-Wellen-Teppich";
        kind: "textile";
        priceCents: 480;
        dailyStock: 3;
        color: "#a8754e";
        style: "midcentury";
        form: "modern-mat";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "studio-mat";
        merchantId: "farbfaden";
        label: "Akustik-Designmatte";
        kind: "textile";
        priceCents: 430;
        dailyStock: 3;
        color: "#455b70";
        style: "studio";
        form: "modern-mat";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-mat";
        merchantId: "farbfaden";
        label: "Grafischer Farbteppich";
        kind: "textile";
        priceCents: 450;
        dailyStock: 3;
        color: "#b65a45";
        style: "gallery";
        form: "modern-mat";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-full-sofa";
        merchantId: "lindenwerk";
        label: "Loft · Sofa";
        kind: "furniture";
        priceCents: 1600;
        dailyStock: 2;
        color: "#525b61";
        style: "loft";
        form: "full-sofa";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-full-coffee";
        merchantId: "lindenwerk";
        label: "Loft · Couchtisch";
        kind: "furniture";
        priceCents: 900;
        dailyStock: 2;
        color: "#525b61";
        style: "loft";
        form: "full-coffee";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-full-bed";
        merchantId: "lindenwerk";
        label: "Loft · Doppelbett";
        kind: "furniture";
        priceCents: 2200;
        dailyStock: 2;
        color: "#525b61";
        style: "loft";
        form: "full-bed";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-full-cabinet";
        merchantId: "lindenwerk";
        label: "Loft · Sideboard";
        kind: "furniture";
        priceCents: 1300;
        dailyStock: 2;
        color: "#525b61";
        style: "loft";
        form: "full-cabinet";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-full-kitchen";
        merchantId: "lindenwerk";
        label: "Loft · Küchenmodul";
        kind: "furniture";
        priceCents: 2400;
        dailyStock: 2;
        color: "#525b61";
        style: "loft";
        form: "full-kitchen";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-full-vanity";
        merchantId: "lindenwerk";
        label: "Loft · Waschtisch";
        kind: "furniture";
        priceCents: 1800;
        dailyStock: 2;
        color: "#525b61";
        style: "loft";
        form: "full-vanity";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-full-desk";
        merchantId: "lindenwerk";
        label: "Loft · Schreibtisch";
        kind: "furniture";
        priceCents: 1400;
        dailyStock: 2;
        color: "#525b61";
        style: "loft";
        form: "full-desk";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "loft-full-bench";
        merchantId: "lindenwerk";
        label: "Loft · Trainingsbank";
        kind: "furniture";
        priceCents: 1200;
        dailyStock: 2;
        color: "#525b61";
        style: "loft";
        form: "full-bench";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "contemporary-full-sofa";
        merchantId: "lindenwerk";
        label: "Contemporary · Sofa";
        kind: "furniture";
        priceCents: 1670;
        dailyStock: 2;
        color: "#b8b6aa";
        style: "contemporary";
        form: "full-sofa";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "contemporary-full-coffee";
        merchantId: "lindenwerk";
        label: "Contemporary · Couchtisch";
        kind: "furniture";
        priceCents: 970;
        dailyStock: 2;
        color: "#b8b6aa";
        style: "contemporary";
        form: "full-coffee";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "contemporary-full-bed";
        merchantId: "lindenwerk";
        label: "Contemporary · Doppelbett";
        kind: "furniture";
        priceCents: 2270;
        dailyStock: 2;
        color: "#b8b6aa";
        style: "contemporary";
        form: "full-bed";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "contemporary-full-cabinet";
        merchantId: "lindenwerk";
        label: "Contemporary · Sideboard";
        kind: "furniture";
        priceCents: 1370;
        dailyStock: 2;
        color: "#b8b6aa";
        style: "contemporary";
        form: "full-cabinet";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "contemporary-full-kitchen";
        merchantId: "lindenwerk";
        label: "Contemporary · Küchenmodul";
        kind: "furniture";
        priceCents: 2470;
        dailyStock: 2;
        color: "#b8b6aa";
        style: "contemporary";
        form: "full-kitchen";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "contemporary-full-vanity";
        merchantId: "lindenwerk";
        label: "Contemporary · Waschtisch";
        kind: "furniture";
        priceCents: 1870;
        dailyStock: 2;
        color: "#b8b6aa";
        style: "contemporary";
        form: "full-vanity";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "contemporary-full-desk";
        merchantId: "lindenwerk";
        label: "Contemporary · Schreibtisch";
        kind: "furniture";
        priceCents: 1470;
        dailyStock: 2;
        color: "#b8b6aa";
        style: "contemporary";
        form: "full-desk";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "contemporary-full-bench";
        merchantId: "lindenwerk";
        label: "Contemporary · Trainingsbank";
        kind: "furniture";
        priceCents: 1270;
        dailyStock: 2;
        color: "#b8b6aa";
        style: "contemporary";
        form: "full-bench";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutalist-full-sofa";
        merchantId: "lindenwerk";
        label: "Brutal · Sofa";
        kind: "furniture";
        priceCents: 1740;
        dailyStock: 2;
        color: "#8e9291";
        style: "brutalist";
        form: "full-sofa";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutalist-full-coffee";
        merchantId: "lindenwerk";
        label: "Brutal · Couchtisch";
        kind: "furniture";
        priceCents: 1040;
        dailyStock: 2;
        color: "#8e9291";
        style: "brutalist";
        form: "full-coffee";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutalist-full-bed";
        merchantId: "lindenwerk";
        label: "Brutal · Doppelbett";
        kind: "furniture";
        priceCents: 2340;
        dailyStock: 2;
        color: "#8e9291";
        style: "brutalist";
        form: "full-bed";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutalist-full-cabinet";
        merchantId: "lindenwerk";
        label: "Brutal · Sideboard";
        kind: "furniture";
        priceCents: 1440;
        dailyStock: 2;
        color: "#8e9291";
        style: "brutalist";
        form: "full-cabinet";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutalist-full-kitchen";
        merchantId: "lindenwerk";
        label: "Brutal · Küchenmodul";
        kind: "furniture";
        priceCents: 2540;
        dailyStock: 2;
        color: "#8e9291";
        style: "brutalist";
        form: "full-kitchen";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutalist-full-vanity";
        merchantId: "lindenwerk";
        label: "Brutal · Waschtisch";
        kind: "furniture";
        priceCents: 1940;
        dailyStock: 2;
        color: "#8e9291";
        style: "brutalist";
        form: "full-vanity";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutalist-full-desk";
        merchantId: "lindenwerk";
        label: "Brutal · Schreibtisch";
        kind: "furniture";
        priceCents: 1540;
        dailyStock: 2;
        color: "#8e9291";
        style: "brutalist";
        form: "full-desk";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "brutalist-full-bench";
        merchantId: "lindenwerk";
        label: "Brutal · Trainingsbank";
        kind: "furniture";
        priceCents: 1340;
        dailyStock: 2;
        color: "#8e9291";
        style: "brutalist";
        form: "full-bench";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "midcentury-full-sofa";
        merchantId: "lindenwerk";
        label: "Retro · Sofa";
        kind: "furniture";
        priceCents: 1810;
        dailyStock: 2;
        color: "#956347";
        style: "midcentury";
        form: "full-sofa";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "midcentury-full-coffee";
        merchantId: "lindenwerk";
        label: "Retro · Couchtisch";
        kind: "furniture";
        priceCents: 1110;
        dailyStock: 2;
        color: "#956347";
        style: "midcentury";
        form: "full-coffee";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "midcentury-full-bed";
        merchantId: "lindenwerk";
        label: "Retro · Doppelbett";
        kind: "furniture";
        priceCents: 2410;
        dailyStock: 2;
        color: "#956347";
        style: "midcentury";
        form: "full-bed";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "midcentury-full-cabinet";
        merchantId: "lindenwerk";
        label: "Retro · Sideboard";
        kind: "furniture";
        priceCents: 1510;
        dailyStock: 2;
        color: "#956347";
        style: "midcentury";
        form: "full-cabinet";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "midcentury-full-kitchen";
        merchantId: "lindenwerk";
        label: "Retro · Küchenmodul";
        kind: "furniture";
        priceCents: 2610;
        dailyStock: 2;
        color: "#956347";
        style: "midcentury";
        form: "full-kitchen";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "midcentury-full-vanity";
        merchantId: "lindenwerk";
        label: "Retro · Waschtisch";
        kind: "furniture";
        priceCents: 2010;
        dailyStock: 2;
        color: "#956347";
        style: "midcentury";
        form: "full-vanity";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "midcentury-full-desk";
        merchantId: "lindenwerk";
        label: "Retro · Schreibtisch";
        kind: "furniture";
        priceCents: 1610;
        dailyStock: 2;
        color: "#956347";
        style: "midcentury";
        form: "full-desk";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "midcentury-full-bench";
        merchantId: "lindenwerk";
        label: "Retro · Trainingsbank";
        kind: "furniture";
        priceCents: 1410;
        dailyStock: 2;
        color: "#956347";
        style: "midcentury";
        form: "full-bench";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "studio-full-sofa";
        merchantId: "lindenwerk";
        label: "Studio · Sofa";
        kind: "furniture";
        priceCents: 1880;
        dailyStock: 2;
        color: "#435d71";
        style: "studio";
        form: "full-sofa";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "studio-full-coffee";
        merchantId: "lindenwerk";
        label: "Studio · Couchtisch";
        kind: "furniture";
        priceCents: 1180;
        dailyStock: 2;
        color: "#435d71";
        style: "studio";
        form: "full-coffee";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "studio-full-bed";
        merchantId: "lindenwerk";
        label: "Studio · Doppelbett";
        kind: "furniture";
        priceCents: 2480;
        dailyStock: 2;
        color: "#435d71";
        style: "studio";
        form: "full-bed";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "studio-full-cabinet";
        merchantId: "lindenwerk";
        label: "Studio · Sideboard";
        kind: "furniture";
        priceCents: 1580;
        dailyStock: 2;
        color: "#435d71";
        style: "studio";
        form: "full-cabinet";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "studio-full-kitchen";
        merchantId: "lindenwerk";
        label: "Studio · Küchenmodul";
        kind: "furniture";
        priceCents: 2680;
        dailyStock: 2;
        color: "#435d71";
        style: "studio";
        form: "full-kitchen";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "studio-full-vanity";
        merchantId: "lindenwerk";
        label: "Studio · Waschtisch";
        kind: "furniture";
        priceCents: 2080;
        dailyStock: 2;
        color: "#435d71";
        style: "studio";
        form: "full-vanity";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "studio-full-desk";
        merchantId: "lindenwerk";
        label: "Studio · Schreibtisch";
        kind: "furniture";
        priceCents: 1680;
        dailyStock: 2;
        color: "#435d71";
        style: "studio";
        form: "full-desk";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "studio-full-bench";
        merchantId: "lindenwerk";
        label: "Studio · Trainingsbank";
        kind: "furniture";
        priceCents: 1480;
        dailyStock: 2;
        color: "#435d71";
        style: "studio";
        form: "full-bench";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-full-sofa";
        merchantId: "lindenwerk";
        label: "Gallery · Sofa";
        kind: "furniture";
        priceCents: 1950;
        dailyStock: 2;
        color: "#a64f43";
        style: "gallery";
        form: "full-sofa";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-full-coffee";
        merchantId: "lindenwerk";
        label: "Gallery · Couchtisch";
        kind: "furniture";
        priceCents: 1250;
        dailyStock: 2;
        color: "#a64f43";
        style: "gallery";
        form: "full-coffee";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-full-bed";
        merchantId: "lindenwerk";
        label: "Gallery · Doppelbett";
        kind: "furniture";
        priceCents: 2550;
        dailyStock: 2;
        color: "#a64f43";
        style: "gallery";
        form: "full-bed";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-full-cabinet";
        merchantId: "lindenwerk";
        label: "Gallery · Sideboard";
        kind: "furniture";
        priceCents: 1650;
        dailyStock: 2;
        color: "#a64f43";
        style: "gallery";
        form: "full-cabinet";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-full-kitchen";
        merchantId: "lindenwerk";
        label: "Gallery · Küchenmodul";
        kind: "furniture";
        priceCents: 2750;
        dailyStock: 2;
        color: "#a64f43";
        style: "gallery";
        form: "full-kitchen";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-full-vanity";
        merchantId: "lindenwerk";
        label: "Gallery · Waschtisch";
        kind: "furniture";
        priceCents: 2150;
        dailyStock: 2;
        color: "#a64f43";
        style: "gallery";
        form: "full-vanity";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-full-desk";
        merchantId: "lindenwerk";
        label: "Gallery · Schreibtisch";
        kind: "furniture";
        priceCents: 1750;
        dailyStock: 2;
        color: "#a64f43";
        style: "gallery";
        form: "full-desk";
    } | {
        blocking: boolean;
        affordanceActive: boolean;
        layer: string;
        stock: number;
        footprint: {
            readonly w: 2;
            readonly h: 1;
        } | {
            readonly w: 2;
            readonly h: 2;
        } | {
            readonly w: 1;
            readonly h: 2;
        } | {
            w: 1;
            h: 1;
        };
        affordance: "work" | "storage" | "sit" | "surface" | "sleep" | "prepare-food" | "wash" | "exercise" | null;
        category: "technology" | "workspace" | "furniture" | "living" | "bedroom" | "kitchen" | "bathroom" | "fitness" | "plants" | "lighting" | "art" | "textiles" | "surfaces" | "accessories";
        id: "gallery-full-bench";
        merchantId: "lindenwerk";
        label: "Gallery · Trainingsbank";
        kind: "furniture";
        priceCents: 1550;
        dailyStock: 2;
        color: "#a64f43";
        style: "gallery";
        form: "full-bench";
    })[];
    pickup: {
        x: any;
        y: any;
    };
    rooms: {
        spots?: Tile[] | undefined;
        spotsByFootprint?: {
            [k: string]: Tile[];
        } | undefined;
        x: number;
        y: number;
        w: number;
        h: number;
        id: string;
        label: string;
        scope: Scope;
        ownerId: string | null;
    }[];
    budgets: {
        [k: string]: number;
    };
    orders: {
        blocking?: boolean | undefined;
        accessTiles?: Tile[] | undefined;
        moveAccess?: {
            [k: string]: Tile[];
        } | undefined;
        capability?: {
            readonly kind: "RELAX";
            readonly duration: 12;
            readonly energy: 3;
            readonly stress: -8;
        } | {
            readonly kind: "NAP";
            readonly duration: 25;
            readonly energy: 12;
            readonly stress: -4;
        } | {
            readonly kind: "TRAIN";
            readonly duration: 15;
            readonly energy: -8;
            readonly stress: -6;
        } | undefined;
        status: string;
        moveSpots: {
            x: number;
            y: number;
        }[];
        condition?: number;
        maxCondition?: number | undefined;
        id: string;
        actorId: string;
        productId: ProductId;
        priceCents: number;
        fund: Fund;
        proposalId: string | null;
        roomId: string;
        tile: Tile;
        orderedAt: number;
        dueAt: number;
        deliveredAt: number | null;
        collectedAt: number | null;
        placedAt: number | null;
        use?: UseSession;
        lastUse?: UseReceipt;
        lastRepair?: UseReceipt;
    }[];
    proposals: ProposalView[];
    experience: {
        personId: string;
        projects: number;
        variety: number;
    }[];
    candidateId: string | null;
    architect: {
        personId: string;
        proposalId: string;
        appointedAt: number;
    } | null;
} | null;
