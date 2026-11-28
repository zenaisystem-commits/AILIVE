import { day, list, communityReserve, earnedAllowance } from './domain-furnishing-finance.js';
export { furnishingSpent, communityReserve, earnedAllowance } from './domain-furnishing-finance.js';
import { toolBusy, furnishingHammer, applyToolWear } from './domain-tool-state.js';
import { gardenActorJob } from './domain-garden-state.js';
import { WorldError } from './types.js';
import { clone } from './canonical.js';
import { cottageMember } from './domain-cottage-state.js';
import { siteContains, constructionSite, CONSTRUCTION_BLUEPRINTS, CONSTRUCTION_PARCELS } from './construction-catalog.js';
import { P07_ROOM_SITE } from './domain-residential-housing.js';
import { minimumDailyBasket } from './domain-admission-supply.js';
import { prepareCommunityAction } from './domain-community-consent.js';
import { localPath } from './local-space-path.js';
import { accrueDomainNeeds } from './domain-recovery.js';
import { lifeHunger } from './domain-life-needs.js';
import { FOOD_POLICY_THRESHOLD_V1 } from './life-policy.js';
import { workshopOnDuty } from './domain-workshop-state.js';
import { careActivity, careNeeds } from './domain-house-care.js';
import { runningAction } from './domain-action-state.js';
import { contactBusy } from './domain-contact-activity.js';
import { constructionBlock, constructionOnDuty } from './domain-construction-worker-policy.js';
import { marketOnDuty } from './local-market-state.js';
const merchants = [
    {
        id: 'lindenwerk',
        name: 'Lindenwerk',
        deliveryMinutes: 90
    },
    {
        id: 'farbfaden',
        name: 'Farbe & Faden',
        deliveryMinutes: 60
    }
];
export const FURNISHING_PRODUCTS = [
    {
        id: 'floor-cushion',
        merchantId: 'lindenwerk',
        label: 'Bodenkissen',
        kind: 'furniture',
        priceCents: 360,
        dailyStock: 2,
        color: '#bd7045',
        style: 'cozy'
    },
    {
        id: 'woven-rug',
        merchantId: 'farbfaden',
        label: 'Webteppich',
        kind: 'textile',
        priceCents: 280,
        dailyStock: 3,
        color: '#698f9f',
        style: 'cozy'
    },
    {
        id: 'leaf-pot',
        merchantId: 'lindenwerk',
        label: 'Kleiner Pflanztopf',
        kind: 'decoration',
        priceCents: 180,
        dailyStock: 3,
        color: '#7d9e5d',
        style: 'natural'
    },
    {
        id: 'clay-tiles',
        merchantId: 'farbfaden',
        label: 'Terrakotta-Bodenfliesen',
        kind: 'finish',
        priceCents: 320,
        dailyStock: 2,
        color: '#ce8a62',
        style: 'classic'
    },
    {
        id: 'sage-tiles',
        merchantId: 'farbfaden',
        label: 'Salbeigrüne Bodenfliesen',
        kind: 'finish',
        priceCents: 320,
        dailyStock: 2,
        color: '#8ba687',
        style: 'natural'
    },
    {
        id: 'round-pouf',
        merchantId: 'lindenwerk',
        label: 'Runder Sitzpouf',
        kind: 'furniture',
        priceCents: 450,
        dailyStock: 2,
        color: '#a58bb8',
        style: 'creative'
    },
    {
        id: 'floor-tray',
        merchantId: 'lindenwerk',
        label: 'Niedriges Bodentablett',
        kind: 'furniture',
        priceCents: 240,
        dailyStock: 3,
        color: '#bb8750',
        style: 'natural'
    },
    {
        id: 'striped-runner',
        merchantId: 'farbfaden',
        label: 'Gestreifter Läufer',
        kind: 'textile',
        priceCents: 340,
        dailyStock: 3,
        color: '#bc8659',
        style: 'classic'
    },
    {
        id: 'round-mat',
        merchantId: 'farbfaden',
        label: 'Runde Bodenmatte',
        kind: 'textile',
        priceCents: 260,
        dailyStock: 3,
        color: '#a4a779',
        style: 'minimal'
    },
    {
        id: 'vase-ceramic',
        merchantId: 'lindenwerk',
        label: 'Keramikvase',
        kind: 'decoration',
        priceCents: 220,
        dailyStock: 3,
        color: '#a5bdc0',
        style: 'minimal'
    },
    {
        id: 'table-lantern',
        merchantId: 'lindenwerk',
        label: 'Dekolaterne',
        kind: 'decoration',
        priceCents: 310,
        dailyStock: 2,
        color: '#d2aa63',
        style: 'classic'
    },
    {
        id: 'succulent-bowl',
        merchantId: 'lindenwerk',
        label: 'Sukkulentenschale',
        kind: 'decoration',
        priceCents: 250,
        dailyStock: 3,
        color: '#91a767',
        style: 'natural'
    },
    {
        id: 'sand-tiles',
        merchantId: 'farbfaden',
        label: 'Sandfarbene Bodenfliesen',
        kind: 'finish',
        priceCents: 320,
        dailyStock: 2,
        color: '#c9b795',
        style: 'minimal'
    },
    {
        id: 'blue-tiles',
        merchantId: 'farbfaden',
        label: 'Blaue Mosaikfliesen',
        kind: 'finish',
        priceCents: 380,
        dailyStock: 2,
        color: '#638ba7',
        style: 'creative'
    },
    {
        id: 'oak-stool',
        merchantId: 'lindenwerk',
        label: 'Eichenhocker',
        kind: 'furniture',
        priceCents: 490,
        dailyStock: 2,
        color: '#b98a58',
        style: 'natural',
        form: 'stool'
    },
    {
        id: 'steel-stool',
        merchantId: 'lindenwerk',
        label: 'Metallhocker',
        kind: 'furniture',
        priceCents: 540,
        dailyStock: 2,
        color: '#86959b',
        style: 'industrial',
        form: 'stool'
    },
    {
        id: 'velvet-stool',
        merchantId: 'lindenwerk',
        label: 'Samthocker',
        kind: 'furniture',
        priceCents: 620,
        dailyStock: 2,
        color: '#9b5877',
        style: 'classic',
        form: 'stool'
    },
    {
        id: 'side-table-oak',
        merchantId: 'lindenwerk',
        label: 'Eichen-Beistelltisch',
        kind: 'furniture',
        priceCents: 690,
        dailyStock: 2,
        color: '#b48a62',
        style: 'natural',
        form: 'table'
    },
    {
        id: 'side-table-black',
        merchantId: 'lindenwerk',
        label: 'Schwarzer Beistelltisch',
        kind: 'furniture',
        priceCents: 720,
        dailyStock: 2,
        color: '#585c60',
        style: 'industrial',
        form: 'table'
    },
    {
        id: 'side-table-white',
        merchantId: 'lindenwerk',
        label: 'Weißer Beistelltisch',
        kind: 'furniture',
        priceCents: 680,
        dailyStock: 2,
        color: '#e0ddd2',
        style: 'minimal',
        form: 'table'
    },
    {
        id: 'beanbag',
        merchantId: 'lindenwerk',
        label: 'Sitzsack',
        kind: 'furniture',
        priceCents: 640,
        dailyStock: 2,
        color: '#bf775d',
        style: 'cozy',
        form: 'beanbag'
    },
    {
        id: 'storage-chest',
        merchantId: 'lindenwerk',
        label: 'Kleine Holztruhe',
        kind: 'furniture',
        priceCents: 780,
        dailyStock: 2,
        color: '#966940',
        style: 'classic',
        form: 'chest'
    },
    {
        id: 'open-crate',
        merchantId: 'lindenwerk',
        label: 'Holzkiste',
        kind: 'furniture',
        priceCents: 390,
        dailyStock: 3,
        color: '#c5a36a',
        style: 'natural',
        form: 'crate'
    },
    {
        id: 'metal-crate',
        merchantId: 'lindenwerk',
        label: 'Metallbox',
        kind: 'furniture',
        priceCents: 510,
        dailyStock: 2,
        color: '#7e8a94',
        style: 'industrial',
        form: 'crate'
    },
    {
        id: 'geometric-rug',
        merchantId: 'farbfaden',
        label: 'Geometrischer Teppich',
        kind: 'textile',
        priceCents: 420,
        dailyStock: 3,
        color: '#c5736d',
        style: 'creative',
        form: 'geometric'
    },
    {
        id: 'cream-rug',
        merchantId: 'farbfaden',
        label: 'Cremefarbener Teppich',
        kind: 'textile',
        priceCents: 390,
        dailyStock: 3,
        color: '#d6cbb7',
        style: 'minimal',
        form: 'border-rug'
    },
    {
        id: 'oriental-rug',
        merchantId: 'farbfaden',
        label: 'Orientteppich',
        kind: 'textile',
        priceCents: 590,
        dailyStock: 2,
        color: '#934d55',
        style: 'classic',
        form: 'ornate'
    },
    {
        id: 'jute-rug',
        merchantId: 'farbfaden',
        label: 'Jutematte',
        kind: 'textile',
        priceCents: 380,
        dailyStock: 3,
        color: '#b6a079',
        style: 'natural',
        form: 'jute'
    },
    {
        id: 'dark-runner',
        merchantId: 'farbfaden',
        label: 'Dunkler Läufer',
        kind: 'textile',
        priceCents: 370,
        dailyStock: 3,
        color: '#56616b',
        style: 'industrial',
        form: 'runner'
    },
    {
        id: 'patchwork-rug',
        merchantId: 'farbfaden',
        label: 'Patchworkteppich',
        kind: 'textile',
        priceCents: 480,
        dailyStock: 3,
        color: '#c58b48',
        style: 'creative',
        form: 'patchwork'
    },
    {
        id: 'knit-mat',
        merchantId: 'farbfaden',
        label: 'Strickmatte',
        kind: 'textile',
        priceCents: 340,
        dailyStock: 3,
        color: '#bca2ad',
        style: 'cozy',
        form: 'knit'
    },
    {
        id: 'blue-runner',
        merchantId: 'farbfaden',
        label: 'Blauer Läufer',
        kind: 'textile',
        priceCents: 340,
        dailyStock: 3,
        color: '#678ca6',
        style: 'minimal',
        form: 'runner'
    },
    {
        id: 'fern-pot',
        merchantId: 'lindenwerk',
        label: 'Farn im Topf',
        kind: 'decoration',
        priceCents: 360,
        dailyStock: 3,
        color: '#649563',
        style: 'natural',
        form: 'fern'
    },
    {
        id: 'cactus-pot',
        merchantId: 'lindenwerk',
        label: 'Kaktus',
        kind: 'decoration',
        priceCents: 290,
        dailyStock: 3,
        color: '#799b58',
        style: 'minimal',
        form: 'cactus'
    },
    {
        id: 'flower-pot',
        merchantId: 'lindenwerk',
        label: 'Blühende Zimmerpflanze',
        kind: 'decoration',
        priceCents: 330,
        dailyStock: 3,
        color: '#d98ba6',
        style: 'cozy',
        form: 'flower'
    },
    {
        id: 'bonsai',
        merchantId: 'lindenwerk',
        label: 'Bonsai',
        kind: 'decoration',
        priceCents: 650,
        dailyStock: 2,
        color: '#709560',
        style: 'classic',
        form: 'bonsai'
    },
    {
        id: 'stone-bowl',
        merchantId: 'lindenwerk',
        label: 'Steinschale',
        kind: 'decoration',
        priceCents: 310,
        dailyStock: 3,
        color: '#a6a8a2',
        style: 'minimal',
        form: 'bowl'
    },
    {
        id: 'fruit-bowl',
        merchantId: 'lindenwerk',
        label: 'Obstschale (Deko)',
        kind: 'decoration',
        priceCents: 360,
        dailyStock: 3,
        color: '#b97a52',
        style: 'cozy',
        form: 'fruit'
    },
    {
        id: 'glass-vase',
        merchantId: 'lindenwerk',
        label: 'Glasvase',
        kind: 'decoration',
        priceCents: 420,
        dailyStock: 3,
        color: '#9bc3c6',
        style: 'minimal',
        form: 'glass'
    },
    {
        id: 'pattern-vase',
        merchantId: 'lindenwerk',
        label: 'Gemusterte Vase',
        kind: 'decoration',
        priceCents: 460,
        dailyStock: 3,
        color: '#c98751',
        style: 'creative',
        form: 'vase'
    },
    {
        id: 'candle-set',
        merchantId: 'lindenwerk',
        label: 'Kerzenset (Deko)',
        kind: 'decoration',
        priceCents: 250,
        dailyStock: 3,
        color: '#dfc8a0',
        style: 'cozy',
        form: 'candles'
    },
    {
        id: 'sculpture',
        merchantId: 'lindenwerk',
        label: 'Abstrakte Skulptur',
        kind: 'decoration',
        priceCents: 550,
        dailyStock: 2,
        color: '#c08e60',
        style: 'creative',
        form: 'sculpture'
    },
    {
        id: 'book-stack',
        merchantId: 'lindenwerk',
        label: 'Bücherstapel (Deko)',
        kind: 'decoration',
        priceCents: 390,
        dailyStock: 3,
        color: '#895b60',
        style: 'classic',
        form: 'books'
    },
    {
        id: 'record-stack',
        merchantId: 'lindenwerk',
        label: 'Schallplatten (Deko)',
        kind: 'decoration',
        priceCents: 490,
        dailyStock: 2,
        color: '#5f6674',
        style: 'creative',
        form: 'records'
    },
    {
        id: 'desk-clock',
        merchantId: 'lindenwerk',
        label: 'Tischuhr (Deko)',
        kind: 'decoration',
        priceCents: 420,
        dailyStock: 3,
        color: '#b7a274',
        style: 'classic',
        form: 'clock'
    },
    {
        id: 'metal-lantern',
        merchantId: 'lindenwerk',
        label: 'Metalllaterne (Deko)',
        kind: 'decoration',
        priceCents: 430,
        dailyStock: 3,
        color: '#75848d',
        style: 'industrial',
        form: 'lantern'
    },
    {
        id: 'woven-basket',
        merchantId: 'lindenwerk',
        label: 'Flechtkorb (Deko)',
        kind: 'decoration',
        priceCents: 310,
        dailyStock: 3,
        color: '#b8955f',
        style: 'natural',
        form: 'basket'
    },
    {
        id: 'photo-frame',
        merchantId: 'lindenwerk',
        label: 'Bilderrahmen (Deko)',
        kind: 'decoration',
        priceCents: 300,
        dailyStock: 3,
        color: '#b28b7a',
        style: 'cozy',
        form: 'frame'
    },
    {
        id: 'oak-floor',
        merchantId: 'farbfaden',
        label: 'Eichenoptik-Boden',
        kind: 'finish',
        priceCents: 450,
        dailyStock: 3,
        color: '#b68b58',
        style: 'natural',
        form: 'planks'
    },
    {
        id: 'walnut-floor',
        merchantId: 'farbfaden',
        label: 'Nussbaumoptik-Boden',
        kind: 'finish',
        priceCents: 490,
        dailyStock: 2,
        color: '#805e44',
        style: 'classic',
        form: 'planks'
    },
    {
        id: 'concrete-floor',
        merchantId: 'farbfaden',
        label: 'Betonoptik-Boden',
        kind: 'finish',
        priceCents: 340,
        dailyStock: 3,
        color: '#92979a',
        style: 'industrial',
        form: 'concrete'
    },
    {
        id: 'white-tiles',
        merchantId: 'farbfaden',
        label: 'Weiße Bodenfliesen',
        kind: 'finish',
        priceCents: 350,
        dailyStock: 3,
        color: '#dad8ce',
        style: 'minimal',
        form: 'tiles'
    },
    {
        id: 'pattern-tiles',
        merchantId: 'farbfaden',
        label: 'Bunte Zierfliesen',
        kind: 'finish',
        priceCents: 440,
        dailyStock: 3,
        color: '#c38c69',
        style: 'creative',
        form: 'pattern-tiles'
    },
    {
        id: 'cork-floor',
        merchantId: 'farbfaden',
        label: 'Korkoptik-Boden',
        kind: 'finish',
        priceCents: 390,
        dailyStock: 3,
        color: '#c2a176',
        style: 'cozy',
        form: 'cork'
    },
    {
        id: 'loft-wire-stool',
        merchantId: 'lindenwerk',
        label: 'Drahtgestell-Hocker',
        kind: 'furniture',
        priceCents: 590,
        dailyStock: 2,
        color: '#62696d',
        style: 'loft',
        form: 'wire-stool'
    },
    {
        id: 'loft-steel-table',
        merchantId: 'lindenwerk',
        label: 'Stahl-Beistelltisch',
        kind: 'furniture',
        priceCents: 730,
        dailyStock: 2,
        color: '#474d52',
        style: 'loft',
        form: 'metal-table'
    },
    {
        id: 'loft-locker',
        merchantId: 'lindenwerk',
        label: 'Mini-Stahlspind (Deko)',
        kind: 'decoration',
        priceCents: 710,
        dailyStock: 3,
        color: '#48565b',
        style: 'loft',
        form: 'locker'
    },
    {
        id: 'loft-cage-lamp',
        merchantId: 'lindenwerk',
        label: 'Käfigleuchte (Deko)',
        kind: 'decoration',
        priceCents: 490,
        dailyStock: 3,
        color: '#c4a16c',
        style: 'loft',
        form: 'cage-lamp'
    },
    {
        id: 'loft-print',
        merchantId: 'lindenwerk',
        label: 'Schwarzweiß-Stadtfotografie',
        kind: 'decoration',
        priceCents: 360,
        dailyStock: 3,
        color: '#68727b',
        style: 'loft',
        form: 'poster'
    },
    {
        id: 'loft-rug',
        merchantId: 'farbfaden',
        label: 'Graphit-Teppich',
        kind: 'textile',
        priceCents: 390,
        dailyStock: 3,
        color: '#434b50',
        style: 'loft',
        form: 'grid-rug'
    },
    {
        id: 'loft-floor',
        merchantId: 'farbfaden',
        label: 'Dunkler Betonboden',
        kind: 'finish',
        priceCents: 420,
        dailyStock: 3,
        color: '#565d61',
        style: 'loft',
        form: 'slab'
    },
    {
        id: 'loft-clock',
        merchantId: 'lindenwerk',
        label: 'Industrie-Wanduhr (Standdeko)',
        kind: 'decoration',
        priceCents: 390,
        dailyStock: 3,
        color: '#9ea6aa',
        style: 'loft',
        form: 'dial'
    },
    {
        id: 'modern-cube',
        merchantId: 'lindenwerk',
        label: 'Schwebender Look: Kubushocker',
        kind: 'furniture',
        priceCents: 630,
        dailyStock: 2,
        color: '#d5d0c6',
        style: 'contemporary',
        form: 'cube'
    },
    {
        id: 'modern-table',
        merchantId: 'lindenwerk',
        label: 'Travertin-Beistelltisch',
        kind: 'furniture',
        priceCents: 760,
        dailyStock: 2,
        color: '#bfb4a2',
        style: 'contemporary',
        form: 'plinth-table'
    },
    {
        id: 'modern-lamp',
        merchantId: 'lindenwerk',
        label: 'Pilzleuchte (Deko)',
        kind: 'decoration',
        priceCents: 550,
        dailyStock: 3,
        color: '#d7d2c6',
        style: 'contemporary',
        form: 'dome-lamp'
    },
    {
        id: 'modern-vase',
        merchantId: 'lindenwerk',
        label: 'Schwarzes Designobjekt',
        kind: 'decoration',
        priceCents: 440,
        dailyStock: 3,
        color: '#303538',
        style: 'contemporary',
        form: 'ring'
    },
    {
        id: 'modern-print',
        merchantId: 'lindenwerk',
        label: 'Architekturprint',
        kind: 'decoration',
        priceCents: 350,
        dailyStock: 3,
        color: '#b0a79a',
        style: 'contemporary',
        form: 'poster'
    },
    {
        id: 'modern-rug',
        merchantId: 'farbfaden',
        label: 'Monochrom-Teppich',
        kind: 'textile',
        priceCents: 460,
        dailyStock: 3,
        color: '#aaa9a1',
        style: 'contemporary',
        form: 'line-rug'
    },
    {
        id: 'modern-floor',
        merchantId: 'farbfaden',
        label: 'Großformat-Steinfliesen',
        kind: 'finish',
        priceCents: 520,
        dailyStock: 3,
        color: '#bdbcb6',
        style: 'contemporary',
        form: 'slab'
    },
    {
        id: 'modern-tray',
        merchantId: 'lindenwerk',
        label: 'Rauchglas-Tablett',
        kind: 'furniture',
        priceCents: 450,
        dailyStock: 2,
        color: '#777e80',
        style: 'contemporary',
        form: 'glass-tray'
    },
    {
        id: 'brutal-cube',
        merchantId: 'lindenwerk',
        label: 'Betonhocker',
        kind: 'furniture',
        priceCents: 560,
        dailyStock: 2,
        color: '#8e9294',
        style: 'brutalist',
        form: 'cube'
    },
    {
        id: 'brutal-table',
        merchantId: 'lindenwerk',
        label: 'Monolith-Beistelltisch',
        kind: 'furniture',
        priceCents: 730,
        dailyStock: 2,
        color: '#777b7e',
        style: 'brutalist',
        form: 'plinth-table'
    },
    {
        id: 'brutal-sculpture',
        merchantId: 'lindenwerk',
        label: 'Architektur-Monolith',
        kind: 'decoration',
        priceCents: 490,
        dailyStock: 3,
        color: '#a3a6a6',
        style: 'brutalist',
        form: 'monolith'
    },
    {
        id: 'brutal-lamp',
        merchantId: 'lindenwerk',
        label: 'Beton-Lichtobjekt (Deko)',
        kind: 'decoration',
        priceCents: 480,
        dailyStock: 3,
        color: '#858a89',
        style: 'brutalist',
        form: 'bar-lamp'
    },
    {
        id: 'brutal-print',
        merchantId: 'lindenwerk',
        label: 'Brutalismus-Fotoprint',
        kind: 'decoration',
        priceCents: 340,
        dailyStock: 3,
        color: '#7e8388',
        style: 'brutalist',
        form: 'poster'
    },
    {
        id: 'brutal-rug',
        merchantId: 'farbfaden',
        label: 'Asphalt-Teppich',
        kind: 'textile',
        priceCents: 390,
        dailyStock: 3,
        color: '#343b40',
        style: 'brutalist',
        form: 'line-rug'
    },
    {
        id: 'brutal-floor',
        merchantId: 'farbfaden',
        label: 'Sichtbetonplatten',
        kind: 'finish',
        priceCents: 410,
        dailyStock: 3,
        color: '#999c9d',
        style: 'brutalist',
        form: 'slab'
    },
    {
        id: 'brutal-bowl',
        merchantId: 'lindenwerk',
        label: 'Steinobjekt, anthrazit',
        kind: 'decoration',
        priceCents: 350,
        dailyStock: 3,
        color: '#50565a',
        style: 'brutalist',
        form: 'ring'
    },
    {
        id: 'mid-stool',
        merchantId: 'lindenwerk',
        label: 'Kognak-Sitzhocker',
        kind: 'furniture',
        priceCents: 660,
        dailyStock: 2,
        color: '#a56b3e',
        style: 'midcentury',
        form: 'wire-stool'
    },
    {
        id: 'mid-table',
        merchantId: 'lindenwerk',
        label: 'Nussbaum-Nierentisch',
        kind: 'furniture',
        priceCents: 740,
        dailyStock: 2,
        color: '#8d5a40',
        style: 'midcentury',
        form: 'kidney-table'
    },
    {
        id: 'mid-lamp',
        merchantId: 'lindenwerk',
        label: 'Messing-Kugelleuchte (Deko)',
        kind: 'decoration',
        priceCents: 520,
        dailyStock: 3,
        color: '#b8a16d',
        style: 'midcentury',
        form: 'dome-lamp'
    },
    {
        id: 'mid-record',
        merchantId: 'lindenwerk',
        label: 'Plattenspieler (Deko)',
        kind: 'decoration',
        priceCents: 760,
        dailyStock: 3,
        color: '#85583d',
        style: 'midcentury',
        form: 'turntable'
    },
    {
        id: 'mid-print',
        merchantId: 'lindenwerk',
        label: 'Retro-Grafik',
        kind: 'decoration',
        priceCents: 370,
        dailyStock: 3,
        color: '#b66a45',
        style: 'midcentury',
        form: 'poster'
    },
    {
        id: 'mid-rug',
        merchantId: 'farbfaden',
        label: 'Retro-Bogen-Teppich',
        kind: 'textile',
        priceCents: 480,
        dailyStock: 3,
        color: '#b0915d',
        style: 'midcentury',
        form: 'arc-rug'
    },
    {
        id: 'mid-floor',
        merchantId: 'farbfaden',
        label: 'Dunkles Fischgrätparkett',
        kind: 'finish',
        priceCents: 550,
        dailyStock: 3,
        color: '#74513d',
        style: 'midcentury',
        form: 'herringbone'
    },
    {
        id: 'mid-clock',
        merchantId: 'lindenwerk',
        label: 'Design-Tischuhr',
        kind: 'decoration',
        priceCents: 440,
        dailyStock: 3,
        color: '#aa8653',
        style: 'midcentury',
        form: 'dial'
    },
    {
        id: 'tech-stool',
        merchantId: 'lindenwerk',
        label: 'Schwarzer Studiohocker',
        kind: 'furniture',
        priceCents: 620,
        dailyStock: 2,
        color: '#30373e',
        style: 'studio',
        form: 'wire-stool'
    },
    {
        id: 'tech-table',
        merchantId: 'lindenwerk',
        label: 'Kompakter Carbon-Beistelltisch',
        kind: 'furniture',
        priceCents: 750,
        dailyStock: 2,
        color: '#313b46',
        style: 'studio',
        form: 'metal-table'
    },
    {
        id: 'tech-speaker',
        merchantId: 'lindenwerk',
        label: 'Studiomonitor (Deko)',
        kind: 'decoration',
        priceCents: 730,
        dailyStock: 3,
        color: '#363f49',
        style: 'studio',
        form: 'speaker'
    },
    {
        id: 'tech-controller',
        merchantId: 'lindenwerk',
        label: 'MIDI-Controller (Deko)',
        kind: 'decoration',
        priceCents: 690,
        dailyStock: 3,
        color: '#505966',
        style: 'studio',
        form: 'controller'
    },
    {
        id: 'tech-light',
        merchantId: 'lindenwerk',
        label: 'LED-Lichtobjekt (Deko)',
        kind: 'decoration',
        priceCents: 490,
        dailyStock: 3,
        color: '#468da8',
        style: 'studio',
        form: 'bar-lamp'
    },
    {
        id: 'tech-rug',
        merchantId: 'farbfaden',
        label: 'Studio-Matte',
        kind: 'textile',
        priceCents: 430,
        dailyStock: 3,
        color: '#394a59',
        style: 'studio',
        form: 'grid-rug'
    },
    {
        id: 'tech-floor',
        merchantId: 'farbfaden',
        label: 'Dunkler Vinylboden',
        kind: 'finish',
        priceCents: 460,
        dailyStock: 3,
        color: '#46505b',
        style: 'studio',
        form: 'slab'
    },
    {
        id: 'tech-headphones',
        merchantId: 'lindenwerk',
        label: 'Kopfhörer (Deko)',
        kind: 'decoration',
        priceCents: 450,
        dailyStock: 3,
        color: '#59616b',
        style: 'studio',
        form: 'headphones'
    },
    {
        id: 'gallery-stool',
        merchantId: 'lindenwerk',
        label: 'Kobaltblauer Designhocker',
        kind: 'furniture',
        priceCents: 650,
        dailyStock: 2,
        color: '#426b9e',
        style: 'gallery',
        form: 'cube'
    },
    {
        id: 'gallery-table',
        merchantId: 'lindenwerk',
        label: 'Roter Metall-Beistelltisch',
        kind: 'furniture',
        priceCents: 710,
        dailyStock: 2,
        color: '#a54d43',
        style: 'gallery',
        form: 'metal-table'
    },
    {
        id: 'gallery-art',
        merchantId: 'lindenwerk',
        label: 'Abstraktes Kunstobjekt',
        kind: 'decoration',
        priceCents: 530,
        dailyStock: 3,
        color: '#b25742',
        style: 'gallery',
        form: 'monolith'
    },
    {
        id: 'gallery-print',
        merchantId: 'lindenwerk',
        label: 'Typografie-Kunstprint',
        kind: 'decoration',
        priceCents: 380,
        dailyStock: 3,
        color: '#cbaf73',
        style: 'gallery',
        form: 'poster'
    },
    {
        id: 'gallery-lamp',
        merchantId: 'lindenwerk',
        label: 'Skulpturleuchte (Deko)',
        kind: 'decoration',
        priceCents: 560,
        dailyStock: 3,
        color: '#b66c44',
        style: 'gallery',
        form: 'bar-lamp'
    },
    {
        id: 'gallery-rug',
        merchantId: 'farbfaden',
        label: 'Grafischer Bauhaus-Teppich',
        kind: 'textile',
        priceCents: 480,
        dailyStock: 3,
        color: '#baab8b',
        style: 'gallery',
        form: 'arc-rug'
    },
    {
        id: 'gallery-floor',
        merchantId: 'farbfaden',
        label: 'Terrazzo, monochrom',
        kind: 'finish',
        priceCents: 510,
        dailyStock: 3,
        color: '#a9a7a0',
        style: 'gallery',
        form: 'terrazzo'
    },
    {
        id: 'gallery-frame',
        merchantId: 'lindenwerk',
        label: 'Gerahmte Farbflächen',
        kind: 'decoration',
        priceCents: 390,
        dailyStock: 3,
        color: '#517d88',
        style: 'gallery',
        form: 'poster'
    },
    {
        id: 'loft-snake',
        merchantId: 'lindenwerk',
        label: 'Sansevieria · schwarzer Topf',
        kind: 'decoration',
        priceCents: 420,
        dailyStock: 3,
        color: '#38494a',
        style: 'loft',
        form: 'planter'
    },
    {
        id: 'cont-monstera',
        merchantId: 'lindenwerk',
        label: 'Monstera · Steinzeug',
        kind: 'decoration',
        priceCents: 580,
        dailyStock: 3,
        color: '#b2aba1',
        style: 'contemporary',
        form: 'planter'
    },
    {
        id: 'brutal-agave',
        merchantId: 'lindenwerk',
        label: 'Agave · Betonwürfel',
        kind: 'decoration',
        priceCents: 490,
        dailyStock: 3,
        color: '#777b78',
        style: 'brutalist',
        form: 'planter'
    },
    {
        id: 'mid-rubber',
        merchantId: 'lindenwerk',
        label: 'Gummibaum · Nussbaumtopf',
        kind: 'decoration',
        priceCents: 530,
        dailyStock: 3,
        color: '#976a49',
        style: 'midcentury',
        form: 'planter'
    },
    {
        id: 'studio-palm',
        merchantId: 'lindenwerk',
        label: 'Zierpalme · Graphit',
        kind: 'decoration',
        priceCents: 560,
        dailyStock: 3,
        color: '#333b43',
        style: 'studio',
        form: 'planter'
    },
    {
        id: 'gallery-plant',
        merchantId: 'lindenwerk',
        label: 'Strelitzie · Kobalt',
        kind: 'decoration',
        priceCents: 590,
        dailyStock: 3,
        color: '#426b9e',
        style: 'gallery',
        form: 'planter'
    },
    {
        id: 'loft-tripod',
        merchantId: 'lindenwerk',
        label: 'Stativleuchte (Deko)',
        kind: 'decoration',
        priceCents: 690,
        dailyStock: 3,
        color: '#4c5358',
        style: 'loft',
        form: 'floor-light'
    },
    {
        id: 'cont-arc',
        merchantId: 'lindenwerk',
        label: 'Bogenleuchte (Deko)',
        kind: 'decoration',
        priceCents: 730,
        dailyStock: 3,
        color: '#c1bdb1',
        style: 'contemporary',
        form: 'floor-light'
    },
    {
        id: 'brutal-tube',
        merchantId: 'lindenwerk',
        label: 'Beton-Lichtstele (Deko)',
        kind: 'decoration',
        priceCents: 620,
        dailyStock: 3,
        color: '#969a9a',
        style: 'brutalist',
        form: 'floor-light'
    },
    {
        id: 'mid-shade',
        merchantId: 'lindenwerk',
        label: 'Messing-Schirmleuchte (Deko)',
        kind: 'decoration',
        priceCents: 670,
        dailyStock: 3,
        color: '#b39355',
        style: 'midcentury',
        form: 'floor-light'
    },
    {
        id: 'studio-tube',
        merchantId: 'lindenwerk',
        label: 'RGB-Lichtstab (Deko)',
        kind: 'decoration',
        priceCents: 570,
        dailyStock: 3,
        color: '#528fae',
        style: 'studio',
        form: 'floor-light'
    },
    {
        id: 'gallery-orb',
        merchantId: 'lindenwerk',
        label: 'Kugellicht (Deko)',
        kind: 'decoration',
        priceCents: 610,
        dailyStock: 3,
        color: '#ac5444',
        style: 'gallery',
        form: 'floor-light'
    },
    {
        id: 'loft-radio',
        merchantId: 'lindenwerk',
        label: 'Industrieradio (Deko)',
        kind: 'decoration',
        priceCents: 590,
        dailyStock: 3,
        color: '#555c60',
        style: 'loft',
        form: 'device'
    },
    {
        id: 'cont-display',
        merchantId: 'lindenwerk',
        label: 'Smart Display (Deko)',
        kind: 'decoration',
        priceCents: 740,
        dailyStock: 3,
        color: '#b4bdc0',
        style: 'contemporary',
        form: 'device'
    },
    {
        id: 'brutal-radio',
        merchantId: 'lindenwerk',
        label: 'Beton-Lautsprecher (Deko)',
        kind: 'decoration',
        priceCents: 690,
        dailyStock: 3,
        color: '#777d80',
        style: 'brutalist',
        form: 'device'
    },
    {
        id: 'mid-camera',
        merchantId: 'lindenwerk',
        label: 'Analogkamera (Deko)',
        kind: 'decoration',
        priceCents: 660,
        dailyStock: 3,
        color: '#99734f',
        style: 'midcentury',
        form: 'device'
    },
    {
        id: 'studio-console',
        merchantId: 'lindenwerk',
        label: 'Spielekonsole (Deko)',
        kind: 'decoration',
        priceCents: 780,
        dailyStock: 3,
        color: '#444b57',
        style: 'studio',
        form: 'device'
    },
    {
        id: 'gallery-radio',
        merchantId: 'lindenwerk',
        label: 'Designradio (Deko)',
        kind: 'decoration',
        priceCents: 630,
        dailyStock: 3,
        color: '#b45543',
        style: 'gallery',
        form: 'device'
    },
    {
        id: 'loft-chair',
        merchantId: 'lindenwerk',
        label: 'Stahl-Loungehocker',
        kind: 'furniture',
        priceCents: 740,
        dailyStock: 3,
        color: '#535c62',
        style: 'loft',
        form: 'compact-seat'
    },
    {
        id: 'cont-chair',
        merchantId: 'lindenwerk',
        label: 'Kompakter Bouclé-Sitz',
        kind: 'furniture',
        priceCents: 760,
        dailyStock: 3,
        color: '#c1beb3',
        style: 'contemporary',
        form: 'compact-seat'
    },
    {
        id: 'brutal-bench',
        merchantId: 'lindenwerk',
        label: 'Beton-Sitzblock',
        kind: 'furniture',
        priceCents: 690,
        dailyStock: 3,
        color: '#92928b',
        style: 'brutalist',
        form: 'compact-seat'
    },
    {
        id: 'mid-chair',
        merchantId: 'lindenwerk',
        label: 'Kognak-Ledersitz',
        kind: 'furniture',
        priceCents: 780,
        dailyStock: 3,
        color: '#a66b41',
        style: 'midcentury',
        form: 'compact-seat'
    },
    {
        id: 'studio-chair',
        merchantId: 'lindenwerk',
        label: 'Studio-Sitzhocker',
        kind: 'furniture',
        priceCents: 710,
        dailyStock: 3,
        color: '#303c4a',
        style: 'studio',
        form: 'compact-seat'
    },
    {
        id: 'gallery-chair',
        merchantId: 'lindenwerk',
        label: 'Kobalt-Designsitz',
        kind: 'furniture',
        priceCents: 720,
        dailyStock: 3,
        color: '#426ea7',
        style: 'gallery',
        form: 'compact-seat'
    },
    {
        id: 'loft-wire',
        merchantId: 'lindenwerk',
        label: 'Drahtskulptur',
        kind: 'decoration',
        priceCents: 370,
        dailyStock: 3,
        color: '#69787f',
        style: 'loft',
        form: 'art-object'
    },
    {
        id: 'cont-vessel',
        merchantId: 'lindenwerk',
        label: 'Rauchglas-Skulptur',
        kind: 'decoration',
        priceCents: 460,
        dailyStock: 3,
        color: '#859c9f',
        style: 'contemporary',
        form: 'art-object'
    },
    {
        id: 'brutal-arch',
        merchantId: 'lindenwerk',
        label: 'Beton-Bogenskulptur',
        kind: 'decoration',
        priceCents: 470,
        dailyStock: 3,
        color: '#9c9d95',
        style: 'brutalist',
        form: 'art-object'
    },
    {
        id: 'mid-mask',
        merchantId: 'lindenwerk',
        label: 'Abstrakte Holzplastik',
        kind: 'decoration',
        priceCents: 440,
        dailyStock: 3,
        color: '#a6744c',
        style: 'midcentury',
        form: 'art-object'
    },
    {
        id: 'studio-figure',
        merchantId: 'lindenwerk',
        label: 'Chrom-Designfigur',
        kind: 'decoration',
        priceCents: 550,
        dailyStock: 3,
        color: '#a5b1bb',
        style: 'studio',
        form: 'art-object'
    },
    {
        id: 'gallery-stack',
        merchantId: 'lindenwerk',
        label: 'Bauhaus-Farbskulptur',
        kind: 'decoration',
        priceCents: 490,
        dailyStock: 3,
        color: '#b45241',
        style: 'gallery',
        form: 'art-object'
    },
    {
        id: 'loft-mat',
        merchantId: 'farbfaden',
        label: 'Graphit-Läufer',
        kind: 'textile',
        priceCents: 390,
        dailyStock: 3,
        color: '#4a5358',
        style: 'loft',
        form: 'modern-mat'
    },
    {
        id: 'cont-mat',
        merchantId: 'farbfaden',
        label: 'Sandfarbener Ovalteppich',
        kind: 'textile',
        priceCents: 440,
        dailyStock: 3,
        color: '#bab4a5',
        style: 'contemporary',
        form: 'modern-mat'
    },
    {
        id: 'brutal-mat',
        merchantId: 'farbfaden',
        label: 'Asymmetrische Betonoptik-Matte',
        kind: 'textile',
        priceCents: 410,
        dailyStock: 3,
        color: '#929794',
        style: 'brutalist',
        form: 'modern-mat'
    },
    {
        id: 'mid-mat',
        merchantId: 'farbfaden',
        label: 'Retro-Wellen-Teppich',
        kind: 'textile',
        priceCents: 480,
        dailyStock: 3,
        color: '#a8754e',
        style: 'midcentury',
        form: 'modern-mat'
    },
    {
        id: 'studio-mat',
        merchantId: 'farbfaden',
        label: 'Akustik-Designmatte',
        kind: 'textile',
        priceCents: 430,
        dailyStock: 3,
        color: '#455b70',
        style: 'studio',
        form: 'modern-mat'
    },
    {
        id: 'gallery-mat',
        merchantId: 'farbfaden',
        label: 'Grafischer Farbteppich',
        kind: 'textile',
        priceCents: 450,
        dailyStock: 3,
        color: '#b65a45',
        style: 'gallery',
        form: 'modern-mat'
    },
    {
        id: 'loft-full-sofa',
        merchantId: 'lindenwerk',
        label: 'Loft · Sofa',
        kind: 'furniture',
        priceCents: 1600,
        dailyStock: 2,
        color: '#525b61',
        style: 'loft',
        form: 'full-sofa'
    },
    {
        id: 'loft-full-coffee',
        merchantId: 'lindenwerk',
        label: 'Loft · Couchtisch',
        kind: 'furniture',
        priceCents: 900,
        dailyStock: 2,
        color: '#525b61',
        style: 'loft',
        form: 'full-coffee'
    },
    {
        id: 'loft-full-bed',
        merchantId: 'lindenwerk',
        label: 'Loft · Doppelbett',
        kind: 'furniture',
        priceCents: 2200,
        dailyStock: 2,
        color: '#525b61',
        style: 'loft',
        form: 'full-bed'
    },
    {
        id: 'loft-full-cabinet',
        merchantId: 'lindenwerk',
        label: 'Loft · Sideboard',
        kind: 'furniture',
        priceCents: 1300,
        dailyStock: 2,
        color: '#525b61',
        style: 'loft',
        form: 'full-cabinet'
    },
    {
        id: 'loft-full-kitchen',
        merchantId: 'lindenwerk',
        label: 'Loft · Küchenmodul',
        kind: 'furniture',
        priceCents: 2400,
        dailyStock: 2,
        color: '#525b61',
        style: 'loft',
        form: 'full-kitchen'
    },
    {
        id: 'loft-full-vanity',
        merchantId: 'lindenwerk',
        label: 'Loft · Waschtisch',
        kind: 'furniture',
        priceCents: 1800,
        dailyStock: 2,
        color: '#525b61',
        style: 'loft',
        form: 'full-vanity'
    },
    {
        id: 'loft-full-desk',
        merchantId: 'lindenwerk',
        label: 'Loft · Schreibtisch',
        kind: 'furniture',
        priceCents: 1400,
        dailyStock: 2,
        color: '#525b61',
        style: 'loft',
        form: 'full-desk'
    },
    {
        id: 'loft-full-bench',
        merchantId: 'lindenwerk',
        label: 'Loft · Trainingsbank',
        kind: 'furniture',
        priceCents: 1200,
        dailyStock: 2,
        color: '#525b61',
        style: 'loft',
        form: 'full-bench'
    },
    {
        id: 'contemporary-full-sofa',
        merchantId: 'lindenwerk',
        label: 'Contemporary · Sofa',
        kind: 'furniture',
        priceCents: 1670,
        dailyStock: 2,
        color: '#b8b6aa',
        style: 'contemporary',
        form: 'full-sofa'
    },
    {
        id: 'contemporary-full-coffee',
        merchantId: 'lindenwerk',
        label: 'Contemporary · Couchtisch',
        kind: 'furniture',
        priceCents: 970,
        dailyStock: 2,
        color: '#b8b6aa',
        style: 'contemporary',
        form: 'full-coffee'
    },
    {
        id: 'contemporary-full-bed',
        merchantId: 'lindenwerk',
        label: 'Contemporary · Doppelbett',
        kind: 'furniture',
        priceCents: 2270,
        dailyStock: 2,
        color: '#b8b6aa',
        style: 'contemporary',
        form: 'full-bed'
    },
    {
        id: 'contemporary-full-cabinet',
        merchantId: 'lindenwerk',
        label: 'Contemporary · Sideboard',
        kind: 'furniture',
        priceCents: 1370,
        dailyStock: 2,
        color: '#b8b6aa',
        style: 'contemporary',
        form: 'full-cabinet'
    },
    {
        id: 'contemporary-full-kitchen',
        merchantId: 'lindenwerk',
        label: 'Contemporary · Küchenmodul',
        kind: 'furniture',
        priceCents: 2470,
        dailyStock: 2,
        color: '#b8b6aa',
        style: 'contemporary',
        form: 'full-kitchen'
    },
    {
        id: 'contemporary-full-vanity',
        merchantId: 'lindenwerk',
        label: 'Contemporary · Waschtisch',
        kind: 'furniture',
        priceCents: 1870,
        dailyStock: 2,
        color: '#b8b6aa',
        style: 'contemporary',
        form: 'full-vanity'
    },
    {
        id: 'contemporary-full-desk',
        merchantId: 'lindenwerk',
        label: 'Contemporary · Schreibtisch',
        kind: 'furniture',
        priceCents: 1470,
        dailyStock: 2,
        color: '#b8b6aa',
        style: 'contemporary',
        form: 'full-desk'
    },
    {
        id: 'contemporary-full-bench',
        merchantId: 'lindenwerk',
        label: 'Contemporary · Trainingsbank',
        kind: 'furniture',
        priceCents: 1270,
        dailyStock: 2,
        color: '#b8b6aa',
        style: 'contemporary',
        form: 'full-bench'
    },
    {
        id: 'brutalist-full-sofa',
        merchantId: 'lindenwerk',
        label: 'Brutal · Sofa',
        kind: 'furniture',
        priceCents: 1740,
        dailyStock: 2,
        color: '#8e9291',
        style: 'brutalist',
        form: 'full-sofa'
    },
    {
        id: 'brutalist-full-coffee',
        merchantId: 'lindenwerk',
        label: 'Brutal · Couchtisch',
        kind: 'furniture',
        priceCents: 1040,
        dailyStock: 2,
        color: '#8e9291',
        style: 'brutalist',
        form: 'full-coffee'
    },
    {
        id: 'brutalist-full-bed',
        merchantId: 'lindenwerk',
        label: 'Brutal · Doppelbett',
        kind: 'furniture',
        priceCents: 2340,
        dailyStock: 2,
        color: '#8e9291',
        style: 'brutalist',
        form: 'full-bed'
    },
    {
        id: 'brutalist-full-cabinet',
        merchantId: 'lindenwerk',
        label: 'Brutal · Sideboard',
        kind: 'furniture',
        priceCents: 1440,
        dailyStock: 2,
        color: '#8e9291',
        style: 'brutalist',
        form: 'full-cabinet'
    },
    {
        id: 'brutalist-full-kitchen',
        merchantId: 'lindenwerk',
        label: 'Brutal · Küchenmodul',
        kind: 'furniture',
        priceCents: 2540,
        dailyStock: 2,
        color: '#8e9291',
        style: 'brutalist',
        form: 'full-kitchen'
    },
    {
        id: 'brutalist-full-vanity',
        merchantId: 'lindenwerk',
        label: 'Brutal · Waschtisch',
        kind: 'furniture',
        priceCents: 1940,
        dailyStock: 2,
        color: '#8e9291',
        style: 'brutalist',
        form: 'full-vanity'
    },
    {
        id: 'brutalist-full-desk',
        merchantId: 'lindenwerk',
        label: 'Brutal · Schreibtisch',
        kind: 'furniture',
        priceCents: 1540,
        dailyStock: 2,
        color: '#8e9291',
        style: 'brutalist',
        form: 'full-desk'
    },
    {
        id: 'brutalist-full-bench',
        merchantId: 'lindenwerk',
        label: 'Brutal · Trainingsbank',
        kind: 'furniture',
        priceCents: 1340,
        dailyStock: 2,
        color: '#8e9291',
        style: 'brutalist',
        form: 'full-bench'
    },
    {
        id: 'midcentury-full-sofa',
        merchantId: 'lindenwerk',
        label: 'Retro · Sofa',
        kind: 'furniture',
        priceCents: 1810,
        dailyStock: 2,
        color: '#956347',
        style: 'midcentury',
        form: 'full-sofa'
    },
    {
        id: 'midcentury-full-coffee',
        merchantId: 'lindenwerk',
        label: 'Retro · Couchtisch',
        kind: 'furniture',
        priceCents: 1110,
        dailyStock: 2,
        color: '#956347',
        style: 'midcentury',
        form: 'full-coffee'
    },
    {
        id: 'midcentury-full-bed',
        merchantId: 'lindenwerk',
        label: 'Retro · Doppelbett',
        kind: 'furniture',
        priceCents: 2410,
        dailyStock: 2,
        color: '#956347',
        style: 'midcentury',
        form: 'full-bed'
    },
    {
        id: 'midcentury-full-cabinet',
        merchantId: 'lindenwerk',
        label: 'Retro · Sideboard',
        kind: 'furniture',
        priceCents: 1510,
        dailyStock: 2,
        color: '#956347',
        style: 'midcentury',
        form: 'full-cabinet'
    },
    {
        id: 'midcentury-full-kitchen',
        merchantId: 'lindenwerk',
        label: 'Retro · Küchenmodul',
        kind: 'furniture',
        priceCents: 2610,
        dailyStock: 2,
        color: '#956347',
        style: 'midcentury',
        form: 'full-kitchen'
    },
    {
        id: 'midcentury-full-vanity',
        merchantId: 'lindenwerk',
        label: 'Retro · Waschtisch',
        kind: 'furniture',
        priceCents: 2010,
        dailyStock: 2,
        color: '#956347',
        style: 'midcentury',
        form: 'full-vanity'
    },
    {
        id: 'midcentury-full-desk',
        merchantId: 'lindenwerk',
        label: 'Retro · Schreibtisch',
        kind: 'furniture',
        priceCents: 1610,
        dailyStock: 2,
        color: '#956347',
        style: 'midcentury',
        form: 'full-desk'
    },
    {
        id: 'midcentury-full-bench',
        merchantId: 'lindenwerk',
        label: 'Retro · Trainingsbank',
        kind: 'furniture',
        priceCents: 1410,
        dailyStock: 2,
        color: '#956347',
        style: 'midcentury',
        form: 'full-bench'
    },
    {
        id: 'studio-full-sofa',
        merchantId: 'lindenwerk',
        label: 'Studio · Sofa',
        kind: 'furniture',
        priceCents: 1880,
        dailyStock: 2,
        color: '#435d71',
        style: 'studio',
        form: 'full-sofa'
    },
    {
        id: 'studio-full-coffee',
        merchantId: 'lindenwerk',
        label: 'Studio · Couchtisch',
        kind: 'furniture',
        priceCents: 1180,
        dailyStock: 2,
        color: '#435d71',
        style: 'studio',
        form: 'full-coffee'
    },
    {
        id: 'studio-full-bed',
        merchantId: 'lindenwerk',
        label: 'Studio · Doppelbett',
        kind: 'furniture',
        priceCents: 2480,
        dailyStock: 2,
        color: '#435d71',
        style: 'studio',
        form: 'full-bed'
    },
    {
        id: 'studio-full-cabinet',
        merchantId: 'lindenwerk',
        label: 'Studio · Sideboard',
        kind: 'furniture',
        priceCents: 1580,
        dailyStock: 2,
        color: '#435d71',
        style: 'studio',
        form: 'full-cabinet'
    },
    {
        id: 'studio-full-kitchen',
        merchantId: 'lindenwerk',
        label: 'Studio · Küchenmodul',
        kind: 'furniture',
        priceCents: 2680,
        dailyStock: 2,
        color: '#435d71',
        style: 'studio',
        form: 'full-kitchen'
    },
    {
        id: 'studio-full-vanity',
        merchantId: 'lindenwerk',
        label: 'Studio · Waschtisch',
        kind: 'furniture',
        priceCents: 2080,
        dailyStock: 2,
        color: '#435d71',
        style: 'studio',
        form: 'full-vanity'
    },
    {
        id: 'studio-full-desk',
        merchantId: 'lindenwerk',
        label: 'Studio · Schreibtisch',
        kind: 'furniture',
        priceCents: 1680,
        dailyStock: 2,
        color: '#435d71',
        style: 'studio',
        form: 'full-desk'
    },
    {
        id: 'studio-full-bench',
        merchantId: 'lindenwerk',
        label: 'Studio · Trainingsbank',
        kind: 'furniture',
        priceCents: 1480,
        dailyStock: 2,
        color: '#435d71',
        style: 'studio',
        form: 'full-bench'
    },
    {
        id: 'gallery-full-sofa',
        merchantId: 'lindenwerk',
        label: 'Gallery · Sofa',
        kind: 'furniture',
        priceCents: 1950,
        dailyStock: 2,
        color: '#a64f43',
        style: 'gallery',
        form: 'full-sofa'
    },
    {
        id: 'gallery-full-coffee',
        merchantId: 'lindenwerk',
        label: 'Gallery · Couchtisch',
        kind: 'furniture',
        priceCents: 1250,
        dailyStock: 2,
        color: '#a64f43',
        style: 'gallery',
        form: 'full-coffee'
    },
    {
        id: 'gallery-full-bed',
        merchantId: 'lindenwerk',
        label: 'Gallery · Doppelbett',
        kind: 'furniture',
        priceCents: 2550,
        dailyStock: 2,
        color: '#a64f43',
        style: 'gallery',
        form: 'full-bed'
    },
    {
        id: 'gallery-full-cabinet',
        merchantId: 'lindenwerk',
        label: 'Gallery · Sideboard',
        kind: 'furniture',
        priceCents: 1650,
        dailyStock: 2,
        color: '#a64f43',
        style: 'gallery',
        form: 'full-cabinet'
    },
    {
        id: 'gallery-full-kitchen',
        merchantId: 'lindenwerk',
        label: 'Gallery · Küchenmodul',
        kind: 'furniture',
        priceCents: 2750,
        dailyStock: 2,
        color: '#a64f43',
        style: 'gallery',
        form: 'full-kitchen'
    },
    {
        id: 'gallery-full-vanity',
        merchantId: 'lindenwerk',
        label: 'Gallery · Waschtisch',
        kind: 'furniture',
        priceCents: 2150,
        dailyStock: 2,
        color: '#a64f43',
        style: 'gallery',
        form: 'full-vanity'
    },
    {
        id: 'gallery-full-desk',
        merchantId: 'lindenwerk',
        label: 'Gallery · Schreibtisch',
        kind: 'furniture',
        priceCents: 1750,
        dailyStock: 2,
        color: '#a64f43',
        style: 'gallery',
        form: 'full-desk'
    },
    {
        id: 'gallery-full-bench',
        merchantId: 'lindenwerk',
        label: 'Gallery · Trainingsbank',
        kind: 'furniture',
        priceCents: 1550,
        dailyStock: 2,
        color: '#a64f43',
        style: 'gallery',
        form: 'full-bench'
    }
];
export const FURNISHING_STYLES = [
    {
        id: 'loft',
        label: 'Urban Loft',
        collection: 'urban'
    },
    {
        id: 'contemporary',
        label: 'Contemporary',
        collection: 'urban'
    },
    {
        id: 'brutalist',
        label: 'Brutalismus',
        collection: 'urban'
    },
    {
        id: 'midcentury',
        label: 'Mid-Century Modern',
        collection: 'urban'
    },
    {
        id: 'studio',
        label: 'Tech & Music Studio',
        collection: 'urban'
    },
    {
        id: 'gallery',
        label: 'Urban Gallery',
        collection: 'urban'
    },
    {
        id: 'cozy',
        label: 'Gemütlich (Bestand)',
        collection: 'legacy'
    },
    {
        id: 'natural',
        label: 'Natürlich (Bestand)',
        collection: 'legacy'
    },
    {
        id: 'minimal',
        label: 'Minimalistisch (Bestand)',
        collection: 'legacy'
    },
    {
        id: 'industrial',
        label: 'Industrial (Bestand)',
        collection: 'legacy'
    },
    {
        id: 'creative',
        label: 'Kreativ (Bestand)',
        collection: 'legacy'
    },
    {
        id: 'classic',
        label: 'Klassisch (Bestand)',
        collection: 'legacy'
    }
];
export const FURNISHING_CATEGORIES = [
    {
        id: 'living',
        label: 'Wohnzimmer'
    },
    {
        id: 'bedroom',
        label: 'Schlafzimmer & Stauraum'
    },
    {
        id: 'kitchen',
        label: 'Küche'
    },
    {
        id: 'bathroom',
        label: 'Badezimmer'
    },
    {
        id: 'workspace',
        label: 'Gaming & Arbeitsplatz'
    },
    {
        id: 'fitness',
        label: 'Fitness'
    },
    {
        id: 'furniture',
        label: 'Kleinmöbel & Sitze'
    },
    {
        id: 'plants',
        label: 'Pflanzen & Gefäße'
    },
    {
        id: 'lighting',
        label: 'Leuchten (Dekoration)'
    },
    {
        id: 'technology',
        label: 'Technik & Musik (Dekoration)'
    },
    {
        id: 'art',
        label: 'Kunst & Grafik'
    },
    {
        id: 'textiles',
        label: 'Teppiche & Textilien'
    },
    {
        id: 'surfaces',
        label: 'Bodenmaterialien'
    },
    {
        id: 'accessories',
        label: 'Wohnaccessoires'
    }
];
const largeForms = {
    'full-sofa': {
        category: 'living',
        footprint: {
            w: 2,
            h: 1
        },
        affordance: 'sit'
    },
    'full-coffee': {
        category: 'living',
        footprint: {
            w: 2,
            h: 1
        },
        affordance: 'surface'
    },
    'full-bed': {
        category: 'bedroom',
        footprint: {
            w: 2,
            h: 2
        },
        affordance: 'sleep'
    },
    'full-cabinet': {
        category: 'bedroom',
        footprint: {
            w: 2,
            h: 1
        },
        affordance: 'storage'
    },
    'full-kitchen': {
        category: 'kitchen',
        footprint: {
            w: 2,
            h: 1
        },
        affordance: 'prepare-food'
    },
    'full-vanity': {
        category: 'bathroom',
        footprint: {
            w: 2,
            h: 1
        },
        affordance: 'wash'
    },
    'full-desk': {
        category: 'workspace',
        footprint: {
            w: 2,
            h: 1
        },
        affordance: 'work'
    },
    'full-bench': {
        category: 'fitness',
        footprint: {
            w: 1,
            h: 2
        },
        affordance: 'exercise'
    }
};
export function furnishingGeometry(p) {
    const form = p.form;
    const large = Object.hasOwn(largeForms, form ?? '') ? largeForms[form] : null;
    return {
        footprint: large?.footprint ?? {
            w: 1,
            h: 1
        },
        blocking: false,
        affordance: large?.affordance ?? null,
        affordanceActive: false
    };
}
export function furnishingCategory(p) {
    const large = largeForms[p.form];
    if (large && Object.hasOwn(largeForms, p.form ?? '')) return large.category;
    if (p.kind === 'finish') return 'surfaces';
    if (p.kind === 'furniture') return 'furniture';
    if (p.kind === 'textile') return 'textiles';
    if ([
        'planter',
        'fern',
        'cactus',
        'flower',
        'bonsai'
    ].includes(p.form ?? '') || [
        'leaf-pot',
        'succulent-bowl'
    ].includes(p.id)) return 'plants';
    if ([
        'floor-light',
        'cage-lamp',
        'dome-lamp',
        'bar-lamp',
        'lantern',
        'candles'
    ].includes(p.form ?? '') || p.id === 'table-lantern') return 'lighting';
    if ([
        'device',
        'turntable',
        'speaker',
        'controller',
        'headphones',
        'records'
    ].includes(p.form ?? '')) return 'technology';
    if ([
        'art-object',
        'poster',
        'sculpture',
        'monolith',
        'ring',
        'frame'
    ].includes(p.form ?? '')) return 'art';
    return 'accessories';
}
const products = FURNISHING_PRODUCTS;
export const FURNISHING_EVENTS = [
    'FurnishingOrderedV1',
    'FurnishingDeliveredV1',
    'FurnishingCollectedV1',
    'FurnishingPlacedV1',
    'FurnishingMovedV1',
    'FurnishingArchitectAppointedV1',
    'FurnishingUseReservedV1',
    'FurnishingUseStartedV1',
    'FurnishingUseMinuteV1',
    'FurnishingUseCompletedV1',
    'FurnishingUseInterruptedV1',
    'FurnishingUseCancelledV1'
];
const layoutRevision = 'ALW_OPEN_COMMONSPACE_PROPOSAL_P07';
const sharedRooms = [
    [
        'shared-kitchen',
        'Küche & Essen',
        35,
        3,
        26,
        19
    ],
    [
        'shared-workshop',
        'Werkstatt & Lernen',
        61,
        3,
        16,
        10
    ],
    [
        'shared-living',
        'Wohnzimmer',
        61,
        13,
        16,
        10
    ],
    [
        'shared-bath',
        'Bad',
        25,
        25,
        13,
        9
    ],
    [
        'shared-wc',
        'Separates WC',
        38,
        25,
        7,
        9
    ],
    [
        'entrance-hall',
        'Diele & Eingang',
        45,
        25,
        8,
        9
    ],
    [
        'shared-utility',
        'Hauswirtschaft',
        53,
        25,
        8,
        9
    ],
    [
        'shared-pantry',
        'Vorratskammer',
        25,
        13,
        10,
        9
    ]
];
const plots = CONSTRUCTION_PARCELS.flatMap((parcel)=>CONSTRUCTION_BLUEPRINTS.map((recipe)=>constructionSite(recipe, parcel)));
const same = (a, b)=>a.x === b.x && a.y === b.y;
const distance = (a, b)=>Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const exact = (a, keys)=>!!a && typeof a === 'object' && !Array.isArray(a) && Object.keys(a).length === keys.length && keys.every((k)=>Object.hasOwn(a, k));
const validTile = (t)=>exact(t, [
        'x',
        'y'
    ]) && Number.isSafeInteger(t.x) && Number.isSafeInteger(t.y);
const fail = (code)=>{
    throw new WorldError(code, code);
};
const enabled = (s)=>s.localSpace?.config.schemaVersion === 9 && s.localSpace.config.houseProfile?.layoutRevision === layoutRevision && !!s.household;
const lookup = (id)=>products.find((p)=>p.id === id);
function rooms(s) {
    if (!enabled(s)) return [];
    return [
        ...s.localSpace.config.privateRooms.map((r)=>({
                ...r,
                id: r.doorId === P07_ROOM_SITE.unit.doorId ? P07_ROOM_SITE.unit.roomId : r.personId === s.cottage?.residentId ? `${s.cottage.buildingId}-zimmer` : `room-${r.personId}`,
                label: r.personId === s.cottage?.residentId ? 'Eigenes Wohnhaus' : `Zimmer · ${s.people[r.personId].name}`,
                scope: 'PRIVATE',
                ownerId: r.personId
            })),
        ...sharedRooms.map(([id, label, x, y, w, h])=>({
                id,
                label,
                x,
                y,
                w,
                h,
                scope: 'SHARED',
                ownerId: null
            })),
        {
            id: 'shared-courtyard',
            label: 'Gemeinschaftshof',
            x: 1,
            y: 34,
            w: 78,
            h: 10,
            scope: 'PUBLIC',
            ownerId: null
        }
    ];
}
const footprintKey = (g)=>`${g.w}x${g.h}`;
const geometryFor = (id)=>furnishingGeometry(lookup(id)).footprint;
export const furnishingPhysicsEnabled = (s)=>s.localSpace?.config.houseProfile?.furnishingPhysics === 1;
const isLarge = (g)=>g.w * g.h > 1;
const physical = (s, o)=>furnishingPhysicsEnabled(s) && isLarge(geometryFor(o.productId));
const key = (t)=>`${t.x},${t.y}`;
const neighbors = (t)=>[
        {
            x: t.x,
            y: t.y - 1
        },
        {
            x: t.x + 1,
            y: t.y
        },
        {
            x: t.x,
            y: t.y + 1
        },
        {
            x: t.x - 1,
            y: t.y
        }
    ];
function footprintTiles(tile, g) {
    return Array.from({
        length: g.w * g.h
    }, (_, i)=>({
            x: tile.x + i % g.w,
            y: tile.y + Math.floor(i / g.w)
        }));
}
function placementBlocked(s, except) {
    const c = s.localSpace.config;
    const old = list(s).find((o)=>o.id === except && o.placedAt !== null && physical(s, o));
    const ignored = new Set(old ? footprintTiles(old.tile, geometryFor(old.productId)).map(key) : []);
    const cells = [
        ...c.blocked.filter((t)=>!ignored.has(key(t))),
        ...c.doors,
        ...c.spawns,
        ...c.autonomy?.landmarks ?? [],
        ...c.houseProfile.careRooms.flatMap((r)=>Object.values(r.fixtures)),
        c.houseProfile.foodDepot,
        ...list(s).filter((o)=>o.id !== except).flatMap((o)=>footprintTiles(o.tile, geometryFor(o.productId)))
    ];
    return new Set(cells.map((t)=>`${t.x},${t.y}`));
}
function roomReach(room, door, blocked) {
    const seen = new Set();
    if (blocked.has(key(door))) return seen;
    const queue = [
        door
    ];
    seen.add(key(door));
    for(let i = 0; i < queue.length; i++)for (const n of neighbors(queue[i]))if (siteContains(room, n) && !blocked.has(key(n)) && !seen.has(key(n))) {
        seen.add(key(n));
        queue.push(n);
    }
    return seen;
}
function accessPoints(room, tile, g, reachable, doors) {
    const footprint = footprintTiles(tile, g), own = new Set(footprint.map(key)), points = new Map();
    for (const p of footprint)for (const n of neighbors(p))if (siteContains(room, n) && !own.has(key(n)) && reachable.has(key(n)) && !doors.has(key(n))) points.set(key(n), n);
    return [
        ...points.values()
    ].sort((a, b)=>a.y - b.y || a.x - b.x);
}
function physicalPlan(s, room, tile, g, except) {
    if (room.scope !== 'PRIVATE') return [];
    const c = s.localSpace.config, privateRoom = c.privateRooms?.find((r)=>r.personId === room.ownerId), door = c.doors.find((d)=>d.id === privateRoom?.doorId);
    if (!door || !siteContains(room, door)) return [];
    const old = list(s).find((o)=>o.id === except && o.placedAt !== null && physical(s, o));
    const ignored = new Set(old ? footprintTiles(old.tile, geometryFor(old.productId)).map(key) : []);
    const base = new Set(c.blocked.filter((t)=>siteContains(room, t) && !ignored.has(key(t))).map(key));
    for (const o of list(s))if (o.id !== except && o.roomId === room.id && physical(s, o)) for (const t of footprintTiles(o.tile, geometryFor(o.productId)))base.add(key(t));
    const before = roomReach(room, door, base), afterBlocked = new Set(base), cells = footprintTiles(tile, g);
    for (const t of cells)afterBlocked.add(key(t));
    const after = roomReach(room, door, afterBlocked), doorKeys = new Set(c.doors.map(key));
    if (cells.some((t)=>!before.has(key(t))) || [
        ...before
    ].some((k)=>!afterBlocked.has(k) && !after.has(k))) return [];
    if (!neighbors(door).some((t)=>siteContains(room, t) && after.has(key(t)))) return [];
    for (const o of list(s))if (o.id !== except && o.roomId === room.id && physical(s, o) && (!accessPoints(room, o.tile, geometryFor(o.productId), after, doorKeys).length || o.use && !after.has(key(o.use.target)))) return [];
    return accessPoints(room, tile, g, after, doorKeys);
}
function moveAccessPoints(s, room, o, target) {
    const g = geometryFor(o.productId), old = footprintTiles(o.tile, g);
    return physicalPlan(s, room, target, g, o.id).filter((t)=>!old.some((p)=>same(t, p)) && old.some((p)=>distance(t, p) === 1));
}
function clearOfPeople(s, tile, g) {
    const cells = new Set(footprintTiles(tile, g).map(key));
    return !list(s).some((o)=>o.use && cells.has(key(o.use.target))) && !Object.values(s.localSpace.positions).some((p)=>p.tile && cells.has(key(p.tile)) || p.goal && cells.has(key(p.goal)));
}
function fits(s, room, tile, except, g = {
    w: 1,
    h: 1
}, blocked = placementBlocked(s, except)) {
    if (!validTile(tile)) return false;
    return footprintTiles(tile, g).every((t)=>siteContains(room, t) && !blocked.has(`${t.x},${t.y}`) && !(room.scope === 'PUBLIC' && (plots.some((p)=>siteContains(p, t) || same(p.workTile, t)) || Object.values(s.construction?.structures ?? {}).some((b)=>siteContains(b.footprint, t))))) && (!furnishingPhysicsEnabled(s) || !isLarge(g) || physicalPlan(s, room, tile, g, except).length > 0);
}
export function designSummary(productId, roomId, tile) {
    return `Gestaltung|v1|${productId}|${roomId}|${tile.x}|${tile.y}`;
}
const architectSummary = (id)=>`Stadtarchitektur|v1|${id}`;
function credits(s) {
    const entries = new Map();
    for (const o of list(s))if (o.placedAt !== null) {
        const row = entries.get(o.actorId) ?? {
            personId: o.actorId,
            projects: 0,
            kinds: new Set()
        };
        row.projects++;
        row.kinds.add(lookup(o.productId).kind);
        entries.set(o.actorId, row);
    }
    return [
        ...entries.values()
    ].map(({ personId, projects, kinds })=>({
            personId,
            projects,
            variety: kinds.size
        })).sort((a, b)=>b.projects - a.projects || b.variety - a.variety || a.personId.localeCompare(b.personId));
}
function candidate(s) {
    return credits(s).find((row)=>row.projects >= 3 && row.variety >= 2)?.personId ?? null;
}
function approved(s, id, actorId, summary) {
    const p = id ? s.communityConsent?.proposals[id] : null;
    return !!p && p.proposerId === actorId && p.summary === summary && p.status === 'APPROVED' && p.electorate.length >= 2 && Object.keys(s.people).every((id)=>p.electorate.includes(id) && p.votes[id] === 'YES');
}
function present(s, id) {
    const p = s.localSpace?.positions[id], a = s.scheduler.agents[id];
    return p?.tile && !p.goal && !a?.transit && a?.activity === 'WAIT' && s.construction?.project?.workerId !== id && !careActivity(s, id) && !runningAction(s, id) && !contactBusy(s, id) && !constructionBlock(s, id) && !marketOnDuty(s.localMarket, id, s.simMinute) ? p.tile : null;
}
const stock = (s, product)=>product.dailyStock - list(s).filter((o)=>o.productId === product.id && day(o.orderedAt) === day(s.simMinute)).length;
const status = (o)=>o.placedAt !== null ? 'PLACED' : o.collectedAt !== null ? 'CARRIED' : o.deliveredAt !== null ? 'DELIVERED' : 'ORDERED';
const change = (type, a, personId, productId, order)=>({
        type,
        actorId: a.actorId === 'world' ? null : a.actorId,
        affectedIds: [
            personId
        ],
        visibility: 'PUBLIC',
        payload: {
            action: clone(a),
            personId,
            ...productId ? {
                productId
            } : {},
            ...order ? {
                order: clone(order)
            } : {}
        }
    });
const USE_PROFILES = {
    'full-sofa': {
        kind: 'RELAX',
        duration: 12,
        energy: 3,
        stress: -8
    },
    'full-bed': {
        kind: 'NAP',
        duration: 25,
        energy: 12,
        stress: -4
    },
    'full-bench': {
        kind: 'TRAIN',
        duration: 15,
        energy: -8,
        stress: -6
    },
    'full-desk': {
        kind: 'STUDY_DESK',
        duration: 10,
        energy: -2,
        stress: -5
    },
    'full-kitchen': {
        kind: 'BREW_TEA',
        duration: 8,
        energy: 4,
        stress: -6
    },
    'full-cabinet': {
        kind: 'ORGANIZE',
        duration: 6,
        energy: -1,
        stress: -4
    },
    'full-vanity': {
        kind: 'FRESHEN',
        duration: 6,
        energy: 2,
        stress: -5
    },
    'full-coffee': {
        kind: 'READ',
        duration: 10,
        energy: 2,
        stress: -7
    }
};
const productUse = (p)=>USE_PROFILES[p.form];
const profile = (o)=>productUse(lookup(o.productId));
const RESERVATION_MINUTES = 45;
const USE_COOLDOWN = 90;
const FURNISH_CAPACITY = 120, REPAIR_DURATION = 6, REPAIR_GAIN = 60;
const maintenanceEnabled = (s)=>!!s.property?.maintenance?.infrastructure;
const remaining = (o)=>o.condition ?? FURNISH_CAPACITY;
const repairNeeded = (s, o)=>maintenanceEnabled(s) && remaining(o) <= 60;
const duration = (o)=>o.use?.repairHammerId ? REPAIR_DURATION : profile(o).duration;
function useAccess(s, o) {
    const r = rooms(s).find((r)=>r.id === o.roomId);
    return r && physical(s, o) && o.placedAt !== null && profile(o) ? physicalPlan(s, r, o.tile, geometryFor(o.productId), o.id) : [];
}
function useEligible(s, id, o, repair = false) {
    const n = s.scheduler.agents[id]?.needs, c = careNeeds(s, id);
    return !!n && !!s.people[id] && !toolBusy(s, id) && (!maintenanceEnabled(s) || repair || remaining(o) > 0) && o.actorId === id && !!profile(o) && physical(s, o) && o.placedAt !== null && (lifeHunger(s, id) ?? 0) < FOOD_POLICY_THRESHOLD_V1 && (!c || c.bladder < 85 && c.hygiene > 43) && !careActivity(s, id) && !runningAction(s, id) && !contactBusy(s, id) && !constructionOnDuty(s.construction?.project, id) && !Object.values(s.officeWork?.leases ?? {}).some((l)=>l.personId === id) && !marketOnDuty(s.localMarket, id, s.simMinute) && !workshopOnDuty(s, id) && !gardenActorJob(s.garden, id) && s.civicGreen?.job?.actorId !== id && s.livelihood?.active?.actorId !== id && s.water?.task?.actorId !== id && (s.life?.schemaVersion !== 2 || s.life.supply.task?.actorId !== id) && (repair || profile(o).kind !== 'TRAIN' || n.energy >= 25);
}
function usePresent(s, id) {
    const p = s.localSpace?.positions[id], a = s.scheduler.agents[id];
    return p?.tile && !p.goal && !a?.transit && a?.activity === 'WAIT' && !s.localSpace?.pending?.[id] ? p.tile : null;
}
function prepareUse(s, a, o) {
    const u = o.use, now = s.simMinute, p = profile(o), id = a.type === 'FURNISH_USE_OBSERVE' ? u?.actorId : a.actorId;
    if (!id || !p || !physical(s, o) || o.placedAt === null) return fail('FURNISHING_USE_UNAVAILABLE');
    const emit = (type, extra = {})=>{
        const e = change(type, a, id, o.productId);
        return {
            ...e,
            visibility: type === 'FurnishingUseMinuteV1' ? 'INTERNAL' : e.visibility,
            payload: {
                ...e.payload,
                ...extra
            }
        };
    };
    if (a.type === 'FURNISH_USE_RESERVE' || a.type === 'FURNISH_USE_REPAIR') {
        const repair = a.type === 'FURNISH_USE_REPAIR';
        if (repair && (typeof a.hammerId !== 'string' || !a.hammerId || !repairNeeded(s, o) || !furnishingHammer(s, id, a.hammerId, REPAIR_DURATION) || s.furnishings?.orders.some((x)=>x.use?.repairHammerId === a.hammerId))) return fail('FURNISHING_USE_UNAVAILABLE');
        if (!exact(a, [
            'type',
            'actorId',
            'orderId',
            'tile',
            ...repair ? [
                'hammerId'
            ] : []
        ]) || !validTile(a.tile)) return fail('FURNISHING_INVALID_ACTION');
        if (o.actorId !== id) return fail('FURNISHING_USE_PERMISSION');
        if (u || list(s).some((x)=>x.use?.actorId === id || x.use && same(x.use.target, a.tile))) return fail('FURNISHING_USE_BUSY');
        if (!useEligible(s, id, o, repair) || !usePresent(s, id) || !repair && o.lastUse && now - o.lastUse.at < USE_COOLDOWN) return fail('FURNISHING_USE_UNAVAILABLE');
        if (!useAccess(s, o).some((t)=>same(t, a.tile)) || !localPath(s, id, a.tile)) return fail('FURNISHING_USE_ACCESS');
        return emit('FurnishingUseReservedV1', {
            session: {
                actorId: id,
                target: clone(a.tile),
                reservedAt: now,
                startedAt: null,
                observedAt: now,
                minutes: 0,
                ...repair ? {
                    repairHammerId: a.hammerId
                } : {}
            }
        });
    }
    if (!exact(a, [
        'type',
        'actorId',
        'orderId'
    ]) || !u || u.actorId !== id) return fail('FURNISHING_USE_NOT_OWNER');
    if (a.type === 'FURNISH_USE_CANCEL') return emit('FurnishingUseCancelledV1');
    const repairing = !!u.repairHammerId, ready = useEligible(s, id, o, repairing) && (!repairing || !!furnishingHammer(s, id, u.repairHammerId, REPAIR_DURATION - u.minutes));
    const tile = usePresent(s, id), atTarget = !!tile && same(tile, u.target) && useAccess(s, o).some((t)=>same(t, u.target));
    if (a.type === 'FURNISH_USE_START') {
        if (u.startedAt !== null || now - u.reservedAt >= RESERVATION_MINUTES || !atTarget || !ready) return fail('FURNISHING_USE_ACCESS');
        return emit('FurnishingUseStartedV1');
    }
    if (a.type !== 'FURNISH_USE_OBSERVE' || a.actorId !== 'world' || now <= u.observedAt) return fail('FURNISHING_USE_NOT_DUE');
    if (!ready || (u.startedAt === null ? now - u.reservedAt >= RESERVATION_MINUTES : !atTarget || now !== u.observedAt + 1)) return emit('FurnishingUseInterruptedV1');
    if (u.startedAt === null) return fail('FURNISHING_USE_NOT_DUE');
    return emit(u.minutes + 1 === duration(o) ? 'FurnishingUseCompletedV1' : 'FurnishingUseMinuteV1');
}
export function projectFurnishingUses(s) {
    return list(s).filter((o)=>o.placedAt !== null && physical(s, o) && profile(o)).map((o)=>({
            orderId: o.id,
            actorId: o.actorId,
            productId: o.productId,
            capability: profile(o),
            accessTiles: useAccess(s, o),
            use: o.use ? clone(o.use) : null,
            lastUse: o.lastUse ? clone(o.lastUse) : null,
            eligible: useEligible(s, o.actorId, o, !!o.use?.repairHammerId),
            ...maintenanceEnabled(s) ? {
                condition: remaining(o),
                maxCondition: FURNISH_CAPACITY,
                repairNeeded: repairNeeded(s, o),
                repairEligible: useEligible(s, o.actorId, o, true),
                repairHammerId: furnishingHammer(s, o.actorId, undefined, REPAIR_DURATION)
            } : {},
            needs: clone(s.scheduler.agents[o.actorId]?.needs ?? null)
        }));
}
export function prepareFurnishingAction(s, a) {
    if (!enabled(s)) return fail('FURNISHING_UNAVAILABLE');
    if (a.type !== 'FURNISH_DELIVER' && a.type !== 'FURNISH_USE_OBSERVE' && (!Object.hasOwn(s.people, a.actorId) || s.people[a.actorId].kind !== 'NPC')) return fail('FURNISHING_ACTOR');
    const now = s.simMinute, orders = list(s);
    if (a.type === 'FURNISH_NOMINATE' || a.type === 'FURNISH_APPOINT') {
        if (!exact(a, [
            'type',
            'actorId',
            'proposalId'
        ]) || typeof a.proposalId !== 'string' || candidate(s) !== a.actorId || s.furnishings?.architect?.personId === a.actorId) return fail('FURNISHING_ARCHITECT_EXPERIENCE');
        const summary = architectSummary(a.actorId);
        if (a.type === 'FURNISH_NOMINATE') return prepareCommunityAction(s, {
            type: 'COMMUNITY_PROPOSE',
            actorId: a.actorId,
            proposalId: a.proposalId,
            areaId: 'courtyard-commons',
            summary
        });
        if (!approved(s, a.proposalId, a.actorId, summary)) return fail('FURNISHING_CONSENT_REQUIRED');
        if (s.furnishings?.architect?.proposalId === a.proposalId || s.furnishings?.architect && s.communityConsent.proposals[a.proposalId].createdAt <= s.furnishings.architect.appointedAt) return fail('FURNISHING_CONSENT_REQUIRED');
        return change('FurnishingArchitectAppointedV1', a, a.actorId);
    }
    if (a.type === 'FURNISH_ORDER' || a.type === 'FURNISH_PROPOSE') {
        const product = lookup(a.productId), room = rooms(s).find((r)=>r.id === a.roomId);
        if (!exact(a, [
            'type',
            'actorId',
            'productId',
            'roomId',
            'tile',
            'proposalId'
        ]) || !product || !room || !(a.proposalId === null || typeof a.proposalId === 'string') || !fits(s, room, a.tile, undefined, geometryFor(product.id))) return fail('FURNISHING_INVALID_PLAN');
        if (room.scope === 'PRIVATE' && room.ownerId !== a.actorId) return fail('FURNISHING_PRIVATE_ROOM');
        if (room.scope === 'PUBLIC' && s.furnishings?.architect?.personId !== a.actorId) return fail('FURNISHING_ARCHITECT_REQUIRED');
        const summary = designSummary(product.id, room.id, a.tile);
        if (a.type === 'FURNISH_PROPOSE') {
            if (room.scope === 'PRIVATE' || !a.proposalId) return fail('FURNISHING_INVALID_PLAN');
            return prepareCommunityAction(s, {
                type: 'COMMUNITY_PROPOSE',
                actorId: a.actorId,
                proposalId: a.proposalId,
                areaId: 'courtyard-commons',
                summary
            });
        }
        const fund = room.scope === 'PRIVATE' ? cottageMember(s, a.actorId) ? 'COTTAGE' : s.localMarket ? 'PERSONAL' : 'EARNED' : 'COMMUNITY';
        if (fund === 'COMMUNITY' ? !approved(s, a.proposalId, a.actorId, summary) || orders.some((o)=>o.proposalId === a.proposalId) : a.proposalId !== null) return fail('FURNISHING_CONSENT_REQUIRED');
        if (orders.length >= 128 || orders.some((o)=>o.actorId === a.actorId && o.placedAt === null)) return fail('FURNISHING_ORDER_LIMIT');
        if (stock(s, product) < 1) return fail('FURNISHING_SOLD_OUT');
        const balance = fund === 'PERSONAL' ? s.localMarket?.wallets[a.actorId]?.balanceCents ?? 0 : fund === 'COTTAGE' ? s.cottage.balanceCents : fund === 'EARNED' ? earnedAllowance(s, a.actorId) : s.household.balanceCents;
        const reserve = fund === 'COMMUNITY' ? communityReserve(s) : fund === 'COTTAGE' ? 900 : 0;
        if (balance - product.priceCents < reserve) return fail('FURNISHING_FUNDS');
        const order = {
            id: `furnishing-${s.version + 1}`,
            actorId: a.actorId,
            productId: product.id,
            priceCents: product.priceCents,
            fund,
            proposalId: a.proposalId,
            roomId: room.id,
            tile: a.tile,
            orderedAt: now,
            dueAt: now + merchants.find((m)=>m.id === product.merchantId).deliveryMinutes,
            deliveredAt: null,
            collectedAt: null,
            placedAt: null
        };
        return change('FurnishingOrderedV1', a, a.actorId, product.id, order);
    }
    if (!('orderId' in a)) return fail('FURNISHING_INVALID_ACTION');
    const order = orders.find((o)=>o.id === a.orderId);
    if (order && a.type.startsWith('FURNISH_USE_')) return prepareUse(s, a, order);
    if (!order || !exact(a, [
        'type',
        'actorId',
        'orderId',
        ...a.type === 'FURNISH_MOVE' ? [
            'tile'
        ] : []
    ])) return fail('FURNISHING_INVALID_ACTION');
    if (a.type === 'FURNISH_DELIVER') {
        if (a.actorId !== 'world' || status(order) !== 'ORDERED' || now < order.dueAt) return fail('FURNISHING_DELIVERY_NOT_DUE');
        return change('FurnishingDeliveredV1', a, order.actorId, order.productId);
    }
    if (a.actorId !== order.actorId) return fail('FURNISHING_ORDER_OWNER');
    const tile = present(s, a.actorId);
    if (a.type === 'FURNISH_COLLECT') {
        if (status(order) !== 'DELIVERED' || !tile || s.people[a.actorId].contextId !== 'park' || distance(tile, s.localSpace.config.houseProfile.foodDepot) > 1) return fail('FURNISHING_PICKUP_REQUIRED');
        return change('FurnishingCollectedV1', a, a.actorId, order.productId);
    }
    if (a.type === 'FURNISH_PLACE') {
        const room = rooms(s).find((r)=>r.id === order.roomId);
        const g = geometryFor(order.productId);
        if (status(order) !== 'CARRIED' || !tile || !room || !fits(s, room, order.tile, order.id, g) || (physical(s, order) ? !clearOfPeople(s, order.tile, g) || !physicalPlan(s, room, order.tile, g, order.id).some((t)=>same(t, tile)) : !same(tile, order.tile))) return fail('FURNISHING_TARGET_REQUIRED');
        return change('FurnishingPlacedV1', a, a.actorId, order.productId);
    }
    if (a.type === 'FURNISH_MOVE' && order.use) return fail('FURNISHING_USE_BUSY');
    if (a.type !== 'FURNISH_MOVE') return fail('FURNISHING_INVALID_ACTION');
    const room = rooms(s).find((r)=>r.id === order.roomId);
    if (status(order) !== 'PLACED' || room?.scope !== 'PRIVATE' || room.ownerId !== a.actorId || !tile || !fits(s, room, a.tile, order.id, geometryFor(order.productId)) || distance(a.tile, order.tile) !== 1 || (physical(s, order) ? !clearOfPeople(s, a.tile, geometryFor(order.productId)) || !moveAccessPoints(s, room, order, a.tile).some((t)=>same(t, tile)) : !same(tile, a.tile))) return fail('FURNISHING_TARGET_REQUIRED');
    return change('FurnishingMovedV1', a, a.actorId, order.productId);
}
export function applyFurnishingEvent(s, type, p) {
    const state = s.furnishings ??= {
        orders: [],
        architect: null
    };
    if (type === 'FurnishingOrderedV1') {
        const o = p.order;
        if (o.fund === 'COMMUNITY' || o.fund === 'EARNED') s.household.balanceCents -= o.priceCents;
        else if (o.fund === 'COTTAGE') s.cottage.balanceCents -= o.priceCents;
        else s.localMarket.wallets[o.actorId].balanceCents -= o.priceCents;
        state.orders.push(clone(o));
        return;
    }
    if (type === 'FurnishingArchitectAppointedV1') {
        state.architect = {
            personId: p.personId,
            proposalId: p.action.proposalId,
            appointedAt: s.simMinute
        };
        return;
    }
    const o = state.orders.find((o)=>o.id === p.action.orderId);
    if (type.startsWith('FurnishingUse')) {
        if (type === 'FurnishingUseReservedV1') {
            o.use = clone(p.session);
            return;
        }
        const u = o.use;
        if (type === 'FurnishingUseStartedV1') {
            u.startedAt = s.simMinute;
            u.observedAt = s.simMinute;
            return;
        }
        if (type === 'FurnishingUseMinuteV1' || type === 'FurnishingUseCompletedV1') {
            u.minutes++;
            u.observedAt = s.simMinute;
            if (u.repairHammerId) {
                applyToolWear(s, {
                    id: u.repairHammerId,
                    remaining: s.property.maintenance.durability[u.repairHammerId] - 1
                });
                if (type === 'FurnishingUseMinuteV1') return;
                o.condition = Math.min(FURNISH_CAPACITY, remaining(o) + REPAIR_GAIN);
            } else if (maintenanceEnabled(s)) o.condition = Math.max(0, remaining(o) - 1);
            if (type === 'FurnishingUseMinuteV1') return;
            if (!u.repairHammerId) {
                const a = s.scheduler.agents[u.actorId], cap = profile(o), clamp = (n)=>Math.max(0, Math.min(100, n));
                accrueDomainNeeds(s, u.actorId, a, s.simMinute);
                a.needs.energy = clamp(a.needs.energy + cap.energy);
                a.needs.stress = clamp(a.needs.stress + cap.stress);
            }
        }
        const receipt = {
            actorId: u.actorId,
            at: s.simMinute,
            minutes: u.minutes,
            outcome: type === 'FurnishingUseCompletedV1' ? 'COMPLETED' : type === 'FurnishingUseCancelledV1' ? 'CANCELLED' : 'INTERRUPTED'
        };
        if (u.repairHammerId) o.lastRepair = receipt;
        else o.lastUse = receipt;
        delete o.use;
        return;
    }
    if (type === 'FurnishingDeliveredV1') o.deliveredAt = s.simMinute;
    else if (type === 'FurnishingCollectedV1') o.collectedAt = s.simMinute;
    else if (type === 'FurnishingPlacedV1') {
        o.placedAt = s.simMinute;
        if (physical(s, o)) publishPhysical(s, o.tile, geometryFor(o.productId));
    } else {
        const g = geometryFor(o.productId);
        if (physical(s, o)) {
            const old = new Set(footprintTiles(o.tile, g).map(key));
            s.localSpace.config.blocked = s.localSpace.config.blocked.filter((t)=>!old.has(key(t)));
            publishPhysical(s, p.action.tile, g);
        }
        o.tile = clone(p.action.tile);
    }
}
function publishPhysical(s, tile, g) {
    const c = s.localSpace.config;
    c.blocked.push(...footprintTiles(tile, g));
    c.blocked.sort((a, b)=>a.y - b.y || a.x - b.x);
}
export function validateFurnishings(s) {
    const f = s.furnishings;
    if (!f) return;
    if (!enabled(s) || !exact(f, [
        'orders',
        'architect'
    ]) || !Array.isArray(f.orders) || f.orders.length > 128) return fail('FURNISHING_STATE_INVALID');
    const ids = new Set(), tiles = new Set(), proposals = new Set(), pending = new Set(), used = new Map();
    const minute = (n, min)=>Number.isSafeInteger(n) && n >= min && n <= s.simMinute;
    const allRooms = rooms(s);
    const users = new Set(), useTiles = new Set();
    for (const o of f.orders){
        const p = lookup(o.productId), r = allRooms.find((row)=>row.id === o.roomId);
        const seq = typeof o.id === 'string' ? Number(/^furnishing-(\d+)$/.exec(o.id)?.[1]) : NaN;
        if (!exact(o, [
            'id',
            'actorId',
            'productId',
            'priceCents',
            'fund',
            'proposalId',
            'roomId',
            'tile',
            'orderedAt',
            'dueAt',
            'deliveredAt',
            'collectedAt',
            'placedAt',
            ...Object.hasOwn(o, 'use') ? [
                'use'
            ] : [],
            ...Object.hasOwn(o, 'lastUse') ? [
                'lastUse'
            ] : [],
            ...Object.hasOwn(o, 'condition') ? [
                'condition'
            ] : [],
            ...Object.hasOwn(o, 'lastRepair') ? [
                'lastRepair'
            ] : []
        ]) || !p || !r || !Number.isSafeInteger(seq) || seq < 1 || seq > s.version || ids.has(o.id) || !Object.hasOwn(s.people, o.actorId) || !validTile(o.tile) || !siteContains(r, o.tile) || o.priceCents !== p.priceCents || !minute(o.orderedAt, 0) || o.dueAt !== o.orderedAt + merchants.find((m)=>m.id === p.merchantId).deliveryMinutes || o.deliveredAt !== null && !minute(o.deliveredAt, o.dueAt) || o.collectedAt !== null && (o.deliveredAt === null || !minute(o.collectedAt, o.deliveredAt)) || o.placedAt !== null && (o.collectedAt === null || !minute(o.placedAt, o.collectedAt)) || (r.scope === 'PRIVATE' ? r.ownerId !== o.actorId || o.proposalId !== null || (cottageMember(s, o.actorId) ? o.fund !== 'COTTAGE' : o.fund !== 'EARNED' && (o.fund !== 'PERSONAL' || !s.localMarket?.wallets[o.actorId])) : o.fund !== 'COMMUNITY' || typeof o.proposalId !== 'string' || proposals.has(o.proposalId) || s.communityConsent?.proposals[o.proposalId]?.status !== 'APPROVED' || s.communityConsent.proposals[o.proposalId].proposerId !== o.actorId || s.communityConsent.proposals[o.proposalId].summary !== designSummary(o.productId, o.roomId, o.tile))) return fail('FURNISHING_STATE_INVALID');
        if (Object.hasOwn(o, 'condition') && (!maintenanceEnabled(s) || !profile(o) || !physical(s, o) || o.placedAt === null || !Number.isSafeInteger(o.condition) || o.condition < 0 || o.condition > FURNISH_CAPACITY)) return fail('FURNISHING_STATE_INVALID');
        if (Object.hasOwn(o, 'lastRepair')) {
            const l = o.lastRepair;
            if (!maintenanceEnabled(s) || !l || !profile(o) || !physical(s, o) || o.placedAt === null || !exact(l, [
                'actorId',
                'at',
                'minutes',
                'outcome'
            ]) || l.actorId !== o.actorId || !minute(l.at, o.placedAt) || !Number.isSafeInteger(l.minutes) || l.minutes < 0 || l.minutes > REPAIR_DURATION || ![
                'COMPLETED',
                'INTERRUPTED',
                'CANCELLED'
            ].includes(l.outcome) || l.outcome === 'COMPLETED' !== (l.minutes === REPAIR_DURATION)) return fail('FURNISHING_STATE_INVALID');
        }
        if (Object.hasOwn(o, 'use')) {
            const u = o.use, cap = profile(o);
            if (!u || !cap || !physical(s, o) || o.placedAt === null || !exact(u, [
                'actorId',
                'target',
                'reservedAt',
                'startedAt',
                'observedAt',
                'minutes',
                ...u.repairHammerId ? [
                    'repairHammerId'
                ] : []
            ]) || u.actorId !== o.actorId || users.has(u.actorId) || !validTile(u.target) || useTiles.has(key(u.target)) || !r || !siteContains(r, u.target) || !footprintTiles(o.tile, geometryFor(o.productId)).some((t)=>distance(t, u.target) === 1) || !minute(u.reservedAt, o.placedAt) || !minute(u.observedAt, u.reservedAt) || !Number.isSafeInteger(u.minutes) || u.minutes < 0 || u.minutes >= duration(o) || u.repairHammerId && (!maintenanceEnabled(s) || !furnishingHammer(s, u.actorId, u.repairHammerId, REPAIR_DURATION - u.minutes)) || (u.startedAt === null ? u.minutes !== 0 || u.observedAt !== u.reservedAt : !minute(u.startedAt, u.reservedAt) || u.startedAt + u.minutes !== u.observedAt)) return fail('FURNISHING_STATE_INVALID');
            users.add(u.actorId);
            useTiles.add(key(u.target));
        }
        if (Object.hasOwn(o, 'lastUse')) {
            const l = o.lastUse, cap = profile(o);
            if (!l || !cap || !physical(s, o) || o.placedAt === null || !exact(l, [
                'actorId',
                'at',
                'minutes',
                'outcome'
            ]) || l.actorId !== o.actorId || !minute(l.at, o.placedAt) || !Number.isSafeInteger(l.minutes) || l.minutes < 0 || l.minutes > cap.duration || ![
                'COMPLETED',
                'INTERRUPTED',
                'CANCELLED'
            ].includes(l.outcome) || l.outcome === 'COMPLETED' !== (l.minutes === cap.duration)) return fail('FURNISHING_STATE_INVALID');
        }
        const occupied = footprintTiles(o.tile, geometryFor(o.productId)), stockKey = `${day(o.orderedAt)}:${p.id}`;
        const count = (used.get(stockKey) ?? 0) + 1;
        if (occupied.some((t)=>!siteContains(r, t) || tiles.has(`${t.x},${t.y}`)) || count > p.dailyStock || o.placedAt === null && pending.has(o.actorId)) return fail('FURNISHING_STATE_INVALID');
        if (physical(s, o)) {
            const b = new Set(s.localSpace.config.blocked.map(key));
            if (r.scope !== 'PRIVATE' || o.placedAt !== null && occupied.some((t)=>!b.has(key(t))) || o.placedAt === null && occupied.some((t)=>b.has(key(t)))) return fail('FURNISHING_STATE_INVALID');
        }
        ids.add(o.id);
        for (const t of occupied)tiles.add(`${t.x},${t.y}`);
        used.set(stockKey, count);
        if (o.proposalId) proposals.add(o.proposalId);
        if (o.placedAt === null) pending.add(o.actorId);
    }
    if (f.architect) {
        const a = f.architect, p = s.communityConsent?.proposals[a.proposalId];
        const experience = new Set(list(s).filter((o)=>o.actorId === a.personId && o.placedAt !== null && o.placedAt <= a.appointedAt));
        if (!exact(a, [
            'personId',
            'proposalId',
            'appointedAt'
        ]) || !p || !minute(a.appointedAt, p.createdAt) || p.status !== 'APPROVED' || p.proposerId !== a.personId || p.summary !== architectSummary(a.personId) || experience.size < 3 || new Set([
            ...experience
        ].map((o)=>lookup(o.productId)?.kind)).size < 2) return fail('FURNISHING_STATE_INVALID');
    }
}
function roomSpots(s, r, g = {
    w: 1,
    h: 1
}, blocked = placementBlocked(s)) {
    const spots = [];
    if (furnishingPhysicsEnabled(s) && isLarge(g) && r.scope !== 'PRIVATE') return spots;
    for(let y = r.y + 1; y < r.y + r.h - 1; y += 2)for(let x = r.x + 1; x < r.x + r.w - 1; x += 2){
        if (fits(s, r, {
            x,
            y
        }, undefined, g, blocked)) spots.push({
            x,
            y
        });
    }
    const stride = Math.max(1, Math.ceil(spots.length / 8));
    return spots.filter((_, i)=>i % stride === 0);
}
export function projectFurnishings(s, { includeSpots = true } = {}) {
    if (!enabled(s)) return null;
    const roomRows = rooms(s);
    const proposals = Object.values(s.communityConsent?.proposals ?? {}).flatMap((p)=>{
        const [kind, version, productId, roomId, x, y] = p.summary.split('|');
        if (version !== 'v1') return [];
        if (kind === 'Stadtarchitektur' && productId === p.proposerId && !roomId) return [
            {
                id: p.id,
                actorId: p.proposerId,
                status: p.status,
                electorate: p.electorate,
                votes: p.votes,
                productId: null,
                roomId: null,
                tile: null,
                used: !!s.furnishings?.architect && (s.furnishings.architect.proposalId === p.id || s.furnishings.architect.appointedAt >= p.createdAt)
            }
        ];
        if (kind !== 'Gestaltung' || !lookup(productId) || !/^\d+$/.test(x) || !/^\d+$/.test(y)) return [];
        return [
            {
                id: p.id,
                actorId: p.proposerId,
                status: p.status,
                electorate: p.electorate,
                votes: p.votes,
                productId,
                roomId,
                tile: {
                    x: Number(x),
                    y: Number(y)
                },
                used: list(s).some((o)=>o.proposalId === p.id)
            }
        ];
    });
    const blocked = includeSpots ? placementBlocked(s) : undefined;
    const footprints = [
        {
            w: 2,
            h: 1
        },
        {
            w: 2,
            h: 2
        },
        {
            w: 1,
            h: 2
        }
    ];
    return clone({
        merchants,
        styles: FURNISHING_STYLES,
        categories: FURNISHING_CATEGORIES,
        products: products.map((p)=>({
                ...p,
                category: furnishingCategory(p),
                ...furnishingGeometry(p),
                blocking: physical(s, {
                    productId: p.id
                }),
                affordanceActive: furnishingPhysicsEnabled(s) && !!productUse(p),
                layer: p.kind === 'finish' ? 'surface' : p.kind === 'textile' ? 'textile' : 'object',
                stock: stock(s, p)
            })),
        pickup: {
            x: s.localSpace.config.houseProfile.foodDepot.x,
            y: s.localSpace.config.houseProfile.foodDepot.y
        },
        rooms: roomRows.map((r)=>({
                ...r,
                ...includeSpots ? {
                    spots: roomSpots(s, r, {
                        w: 1,
                        h: 1
                    }, blocked),
                    spotsByFootprint: Object.fromEntries(footprints.map((g)=>[
                            footprintKey(g),
                            roomSpots(s, r, g, blocked)
                        ]))
                } : {}
            })),
        budgets: Object.fromEntries(Object.keys(s.people).sort().map((id)=>[
                id,
                cottageMember(s, id) ? Math.max(0, s.cottage.balanceCents - 900) : s.localMarket ? s.localMarket.wallets[id]?.balanceCents ?? 0 : earnedAllowance(s, id)
            ])),
        orders: list(s).map((o)=>{
            const r = roomRows.find((r)=>r.id === o.roomId);
            const g = geometryFor(o.productId), blocking = physical(s, o);
            const moveSpots = includeSpots && o.placedAt !== null && r?.scope === 'PRIVATE' ? [
                [
                    0,
                    -1
                ],
                [
                    -1,
                    0
                ],
                [
                    1,
                    0
                ],
                [
                    0,
                    1
                ]
            ].map(([dx, dy])=>({
                    x: o.tile.x + dx,
                    y: o.tile.y + dy
                })).filter((tile)=>fits(s, r, tile, o.id, g) && (!blocking || moveAccessPoints(s, r, o, tile).length)) : [];
            const accessTiles = blocking && r ? physicalPlan(s, r, o.tile, g, o.id) : [];
            const moveAccess = blocking && r ? Object.fromEntries(moveSpots.map((t)=>[
                    key(t),
                    moveAccessPoints(s, r, o, t)
                ])) : {};
            return {
                ...o,
                ...maintenanceEnabled(s) && physical(s, o) && profile(o) && o.placedAt !== null ? {
                    condition: remaining(o),
                    maxCondition: FURNISH_CAPACITY
                } : {},
                status: status(o),
                moveSpots: o.use ? [] : moveSpots,
                ...physical(s, o) && profile(o) ? {
                    capability: profile(o)
                } : {},
                ...furnishingPhysicsEnabled(s) ? {
                    blocking,
                    accessTiles,
                    moveAccess
                } : {}
            };
        }),
        proposals,
        experience: credits(s),
        candidateId: candidate(s),
        architect: s.furnishings?.architect ?? null
    });
}
