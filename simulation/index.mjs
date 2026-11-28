/** Stable Node.js entry point. Renderer-independent; never export WorldStore here. */
export {createLivingCore} from './adapters/living-core.mjs';
export {createPortableSeedV2} from './dist/application/portable-seed.js';
export {generatePortablePersonalities} from './dist/core/portable-personality.js';
export {createDomainSeedV3} from './dist/application/domain-seed.js';
