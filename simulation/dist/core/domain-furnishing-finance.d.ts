/** Canonical domain furnishing finance; extracted without changing rules. */
import type { DomainStateV2 } from './domain-v2.js';
import type { Fund } from './domain-furnishings.js';
export declare const day: (minute: number) => number;
export declare const list: (s: DomainStateV2) => {
    id: string;
    actorId: string;
    productId: "candle-set" | "floor-cushion" | "woven-rug" | "leaf-pot" | "clay-tiles" | "sage-tiles" | "round-pouf" | "floor-tray" | "striped-runner" | "round-mat" | "vase-ceramic" | "table-lantern" | "succulent-bowl" | "sand-tiles" | "blue-tiles" | "oak-stool" | "steel-stool" | "velvet-stool" | "side-table-oak" | "side-table-black" | "side-table-white" | "beanbag" | "storage-chest" | "open-crate" | "metal-crate" | "geometric-rug" | "cream-rug" | "oriental-rug" | "jute-rug" | "dark-runner" | "patchwork-rug" | "knit-mat" | "blue-runner" | "fern-pot" | "cactus-pot" | "flower-pot" | "bonsai" | "stone-bowl" | "fruit-bowl" | "glass-vase" | "pattern-vase" | "sculpture" | "book-stack" | "record-stack" | "desk-clock" | "metal-lantern" | "woven-basket" | "photo-frame" | "oak-floor" | "walnut-floor" | "concrete-floor" | "white-tiles" | "pattern-tiles" | "cork-floor" | "loft-wire-stool" | "loft-steel-table" | "loft-locker" | "loft-cage-lamp" | "loft-print" | "loft-rug" | "loft-floor" | "loft-clock" | "modern-cube" | "modern-table" | "modern-lamp" | "modern-vase" | "modern-print" | "modern-rug" | "modern-floor" | "modern-tray" | "brutal-cube" | "brutal-table" | "brutal-sculpture" | "brutal-lamp" | "brutal-print" | "brutal-rug" | "brutal-floor" | "brutal-bowl" | "mid-stool" | "mid-table" | "mid-lamp" | "mid-record" | "mid-print" | "mid-rug" | "mid-floor" | "mid-clock" | "tech-stool" | "tech-table" | "tech-speaker" | "tech-controller" | "tech-light" | "tech-rug" | "tech-floor" | "tech-headphones" | "gallery-stool" | "gallery-table" | "gallery-art" | "gallery-print" | "gallery-lamp" | "gallery-rug" | "gallery-floor" | "gallery-frame" | "loft-snake" | "cont-monstera" | "brutal-agave" | "mid-rubber" | "studio-palm" | "gallery-plant" | "loft-tripod" | "cont-arc" | "brutal-tube" | "mid-shade" | "studio-tube" | "gallery-orb" | "loft-radio" | "cont-display" | "brutal-radio" | "mid-camera" | "studio-console" | "gallery-radio" | "loft-chair" | "cont-chair" | "brutal-bench" | "mid-chair" | "studio-chair" | "gallery-chair" | "loft-wire" | "cont-vessel" | "brutal-arch" | "mid-mask" | "studio-figure" | "gallery-stack" | "loft-mat" | "cont-mat" | "brutal-mat" | "mid-mat" | "studio-mat" | "gallery-mat" | "loft-full-sofa" | "loft-full-coffee" | "loft-full-bed" | "loft-full-cabinet" | "loft-full-kitchen" | "loft-full-vanity" | "loft-full-desk" | "loft-full-bench" | "contemporary-full-sofa" | "contemporary-full-coffee" | "contemporary-full-bed" | "contemporary-full-cabinet" | "contemporary-full-kitchen" | "contemporary-full-vanity" | "contemporary-full-desk" | "contemporary-full-bench" | "brutalist-full-sofa" | "brutalist-full-coffee" | "brutalist-full-bed" | "brutalist-full-cabinet" | "brutalist-full-kitchen" | "brutalist-full-vanity" | "brutalist-full-desk" | "brutalist-full-bench" | "midcentury-full-sofa" | "midcentury-full-coffee" | "midcentury-full-bed" | "midcentury-full-cabinet" | "midcentury-full-kitchen" | "midcentury-full-vanity" | "midcentury-full-desk" | "midcentury-full-bench" | "studio-full-sofa" | "studio-full-coffee" | "studio-full-bed" | "studio-full-cabinet" | "studio-full-kitchen" | "studio-full-vanity" | "studio-full-desk" | "studio-full-bench" | "gallery-full-sofa" | "gallery-full-coffee" | "gallery-full-bed" | "gallery-full-cabinet" | "gallery-full-kitchen" | "gallery-full-vanity" | "gallery-full-desk" | "gallery-full-bench";
    priceCents: number;
    fund: Fund;
    proposalId: string | null;
    roomId: string;
    tile: {
        x: number;
        y: number;
    };
    orderedAt: number;
    dueAt: number;
    deliveredAt: number | null;
    collectedAt: number | null;
    placedAt: number | null;
    use?: {
        actorId: string;
        target: {
            x: number;
            y: number;
        };
        reservedAt: number;
        startedAt: number | null;
        observedAt: number;
        minutes: number;
        repairHammerId?: string;
    };
    lastUse?: {
        actorId: string;
        at: number;
        minutes: number;
        outcome: "COMPLETED" | "INTERRUPTED" | "CANCELLED";
    };
    condition?: number;
    lastRepair?: {
        actorId: string;
        at: number;
        minutes: number;
        outcome: "COMPLETED" | "INTERRUPTED" | "CANCELLED";
    };
}[];
export declare function furnishingSpent(s: DomainStateV2, fund?: Fund, actorId?: string): number;
/** Before a local market exists, a resident may spend the same per-job share
 * of today's verified earned commissions on personal furnishings. This is a
 * claim on existing household cash, NOT newly created money or a cash wallet.
 * No previous-day allowance carries forward; the food reserve is untouchable. */
export declare function communityReserve(s: DomainStateV2): number;
export declare function earnedAllowance(s: DomainStateV2, id: string): number;
