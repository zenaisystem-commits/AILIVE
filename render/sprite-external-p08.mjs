/** Exact bindings for cleaned, user-supplied P08 sprite assets.
 * ID, kind and footprint must all match the canonical P07 layout. Pure presentation.
 */
export const P08_SPRITES = Object.freeze({
  'p08-yard-tree': {kind:'tree',w:1,h:1,ids:['y-tree']},
  'p08-yard-well': {kind:'well',w:2,h:2,ids:['y-well']},
  'p08-yard-gardenbed': {kind:'gardenbed',w:6,h:2,ids:['y-garden-1','y-garden-2']},
  'p08-living-coffee': {kind:'coffeetable',w:3,h:1,ids:['l-coffee']},
  'p08-living-armchair': {kind:'armchair',w:1,h:1,ids:['l-armchair']},
  'p08-living-media': {kind:'media',w:5,h:1,ids:['l-media']},
  'p08-entrance-coatrack': {kind:'coatrack',w:1,h:1,ids:['h-coat']},
  'p08-entrance-bench': {kind:'bench',w:1,h:1,ids:['h-bench']},
  'p08-kitchen-tank': {kind:'tank',w:1,h:1,ids:['k-tank']},
  'p08-kitchen-stool': {kind:'stools',w:8,h:1,ids:['k-chairs'],renderMode:'repeat',sourceSize:[96,96]},
  'p08-vacant-bed': {kind:'bed',w:2,h:3,ids:['vacant-bed']},
});
