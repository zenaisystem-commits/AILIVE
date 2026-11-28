/** Known physical layouts. Never infer a saved world's geometry from the latest source. */
import * as P06 from './house-layout.mjs';
import * as P07 from './settlement-layout.mjs';
// Internal saved-layout codes, not additional worlds. Do not rename persisted IDs.
export const ACTIVE_LAYOUT_ID='P07';
export const LEGACY_LAYOUT_ID='P06';
export const HOUSE_LAYOUTS=Object.freeze({P06,P07});
export function houseLayout(id){
 const layout=HOUSE_LAYOUTS[id];
 if(!layout)throw new Error('UNKNOWN_HOUSE_LAYOUT');
 return layout;
}
