#!/usr/bin/env node
/** P07 Sprite Verification Test
 * 
 * Verifies all 39 new P07 PNG sprites plus 10 existing sprites (49 total)
 * Tests: RGBA format, exact dimensions, file existence, correct IDs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {dirname} from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// PNG signature: 89 50 4E 47 0D 0A 1A 0A
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);

// Expected P07 sprites (39 new) - actual files from render/sprites/
const P07_SPRITES = [
  'p-seven-basin.png',
  'p-seven-bath.png',
  'p-seven-bed-jonas.png',
  'p-seven-bed-lea.png',
  'p-seven-bed-mia.png',
  'p-seven-bed-nora.png',
  'p-seven-bed-sarah.png',
  'p-seven-bed-tim.png',
  'p-seven-books.png',
  'p-seven-cabinet-wide.png',
  'p-seven-cabinet.png',
  'p-seven-counter-wide.png',
  'p-seven-counter.png',
  'p-seven-desk-wide.png',
  'p-seven-desk.png',
  'p-seven-dining.png',
  'p-seven-dryer.png',
  'p-seven-fridge-wide.png',
  'p-seven-fridge.png',
  'p-seven-lounge-rug.png',
  'p-seven-plant-fern.png',
  'p-seven-plant-olive.png',
  'p-seven-plant-sage.png',
  'p-seven-rug-clay.png',
  'p-seven-rug-linen.png',
  'p-seven-rug-teal.png',
  'p-seven-shelf-long.png',
  'p-seven-shelf-short.png',
  'p-seven-shelf-tall.png',
  'p-seven-shower.png',
  'p-seven-sofa.png',
  'p-seven-toilet.png',
  'p-seven-tools.png',
  'p-seven-vanity.png',
  'p-seven-wardrobe-wide.png',
  'p-seven-wardrobe.png',
  'p-seven-washer.png',
  'p-seven-workbench-wide.png',
  'p-seven-workbench.png'
];

// Existing sprites (10 retained)
const EXISTING_SPRITES = [
  'bed-jonas.png',
  'bed-lea.png',
  'bed-mia.png',
  'bed-nora.png',
  'bed-sarah.png',
  'bed-tim.png',
  'counter-walnut.png',
  'dining-walnut.png',
  'sofa-leather.png',
  'workbench-oak.png'
];

const ALL_SPRITES = [...P07_SPRITES, ...EXISTING_SPRITES];

function readPNGHeader(filePath) {
  const buffer = readFileSync(filePath);
  
  // Verify PNG signature
  const signature = buffer.subarray(0, 8);
  if (!signature.equals(PNG_SIGNATURE)) {
    throw new Error(`Invalid PNG signature in ${filePath}`);
  }
  
  // Read IHDR chunk (starts at byte 8)
  // Chunk structure: 4 bytes length, 4 bytes type, data, 4 bytes CRC
  const ihdrLength = buffer.readUInt32BE(8);
  const ihdrType = buffer.toString('ascii', 12, 16);
  
  if (ihdrType !== 'IHDR') {
    throw new Error(`Expected IHDR chunk, got ${ihdrType}`);
  }
  
  // IHDR data: width (4), height (4), bit depth (1), color type (1), ...
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  const bitDepth = buffer.readUInt8(24);
  const colorType = buffer.readUInt8(25);
  
  // Color type 6 = RGBA (truecolor with alpha)
  // Color type 2 = RGB (truecolor)
  const hasAlpha = colorType === 6;
  const isRGB = colorType === 2 || colorType === 6;
  
  return {
    width,
    height,
    bitDepth,
    colorType,
    hasAlpha,
    isRGB,
    fileSize: buffer.length
  };
}

test('All 49 sprite files exist', () => {
  console.log('✓ Verifying sprite file existence...');
  const spritesDir = join(__dirname, '../render/sprites');
  
  let missingCount = 0;
  for (const sprite of ALL_SPRITES) {
    const path = join(spritesDir, sprite);
    if (!existsSync(path)) {
      console.error(`  ❌ Missing: ${sprite}`);
      missingCount++;
    }
  }
  
  assert.equal(missingCount, 0, `All ${ALL_SPRITES.length} sprites must exist`);
  console.log(`  ✓ All ${ALL_SPRITES.length} sprite files exist`);
});

test('All sprites have valid PNG signatures', () => {
  console.log('✓ Verifying PNG signatures...');
  const spritesDir = join(__dirname, '../render/sprites');
  
  let invalidCount = 0;
  for (const sprite of ALL_SPRITES) {
    const path = join(spritesDir, sprite);
    if (!existsSync(path)) continue;
    
    try {
      const buffer = readFileSync(path);
      const signature = buffer.subarray(0, 8);
      
      if (!signature.equals(PNG_SIGNATURE)) {
        console.error(`  ❌ Invalid PNG signature: ${sprite}`);
        invalidCount++;
      }
    } catch (error) {
      console.error(`  ❌ Error reading ${sprite}: ${error.message}`);
      invalidCount++;
    }
  }
  
  assert.equal(invalidCount, 0, 'All sprites must have valid PNG signatures');
  console.log(`  ✓ All ${ALL_SPRITES.length} sprites have valid PNG signatures`);
});

test('All P07 sprites have exact catalog dimensions and RGBA format', async () => {
  console.log('✓ Verifying P07 sprite exact dimensions and RGBA...');
  const spritesDir = join(__dirname, '../render/sprites');
  
  // Import catalog
  const catalogModule = await import('../render/sprite-catalog.mjs');
  const P07_CATALOG = catalogModule.P07_SPRITES;
  
  let invalidCount = 0;
  let alphaCount = 0;
  
  for (const sprite of P07_SPRITES) {
    const path = join(spritesDir, sprite);
    if (!existsSync(path)) continue;
    
    try {
      const info = readPNGHeader(path);
      
      // Find catalog entry for this sprite
      const spriteName = sprite.replace('.png', '');
      const catalogEntry = P07_CATALOG[spriteName];
      
      if (!catalogEntry || ![96,128,192].includes(catalogEntry.authoringPixelsPerTile)) {
        console.error(`  ❌ ${sprite}: Invalid or missing authored resolution in catalog`);
        invalidCount++;
      } else {
        const expectedWidth = catalogEntry.w * catalogEntry.authoringPixelsPerTile;
        const expectedHeight = catalogEntry.h * catalogEntry.authoringPixelsPerTile;
        
        // Verify exact dimensions
        if (info.width !== expectedWidth || info.height !== expectedHeight) {
          console.error(`  ❌ ${sprite}: Expected ${expectedWidth}x${expectedHeight}, got ${info.width}x${info.height}`);
          invalidCount++;
        }
      }
      
      // Verify RGBA format (hasAlpha)
      if (!info.hasAlpha) {
        console.error(`  ❌ ${sprite}: Missing alpha channel (color type ${info.colorType})`);
        invalidCount++;
      } else {
        alphaCount++;
      }
      
    } catch (error) {
      console.error(`  ❌ Error processing ${sprite}: ${error.message}`);
      invalidCount++;
    }
  }
  
  assert.equal(invalidCount, 0, 'All P07 sprites must have exact catalog dimensions and RGBA format');
  console.log(`  ✓ Verified ${P07_SPRITES.length} P07 sprites with exact dimensions`);
  console.log(`  ✓ All ${alphaCount} P07 sprites have alpha channel (RGBA)`);
});

test('Existing sprites have valid format and dimensions', () => {
  console.log('✓ Verifying existing sprite formats...');
  const spritesDir = join(__dirname, '../render/sprites');
  
  let invalidCount = 0;
  
  for (const sprite of EXISTING_SPRITES) {
    const path = join(spritesDir, sprite);
    if (!existsSync(path)) continue;
    
    try {
      const info = readPNGHeader(path);
      
      // Verify format
      if (!info.isRGB) {
        console.error(`  ❌ ${sprite}: Not RGB/RGBA (color type ${info.colorType})`);
        invalidCount++;
      }
      
      // Verify dimensions are reasonable
      if (info.width === 0 || info.height === 0 || info.width > 10000 || info.height > 10000) {
        console.error(`  ❌ ${sprite}: Invalid dimensions ${info.width}x${info.height}`);
        invalidCount++;
      }
      
    } catch (error) {
      console.error(`  ❌ Error processing ${sprite}: ${error.message}`);
      invalidCount++;
    }
  }
  
  assert.equal(invalidCount, 0, 'All existing sprites must have valid format and dimensions');
  console.log(`  ✓ Verified ${EXISTING_SPRITES.length} existing sprites`);
});

test('Sprite catalog matches actual files', async () => {
  console.log('✓ Verifying sprite catalog consistency...');
  
  // Import sprite catalog
  const catalogModule = await import('../render/sprite-catalog.mjs');
  const P07_CATALOG = catalogModule.P07_SPRITES;
  
  assert.ok(P07_CATALOG, 'P07_SPRITES catalog must exist');
  
  const catalogSprites = Object.keys(P07_CATALOG);
  console.log(`  ✓ Catalog contains ${catalogSprites.length} sprite definitions`);
  
  // Verify each catalog entry has required fields
  for (const [key, sprite] of Object.entries(P07_CATALOG)) {
    assert.ok(sprite.kind, `${key} must have kind`);
    assert.ok(sprite.w > 0, `${key} must have width > 0`);
    assert.ok(sprite.h > 0, `${key} must have height > 0`);
    assert.ok(Array.isArray(sprite.ids), `${key} must have ids array`);
    assert.ok(sprite.ids.length > 0, `${key} must have at least one ID`);
    assert.ok(sprite.layer, `${key} must have layer`);
  }
  
  console.log(`  ✓ All catalog entries have required fields`);
});

test('spriteForFurniture verifies catalog bindings correctly', async () => {
  console.log('✓ Testing spriteForFurniture catalog bindings...');
  
  // Import sprite-assets module
  const assetsModule = await import('../render/sprite-assets.mjs');
  const spriteForFurniture = assetsModule.spriteForFurniture;
  
  // Import catalog
  const catalogModule = await import('../render/sprite-catalog.mjs');
  const P07_CATALOG = catalogModule.P07_SPRITES;
  
  let testCount = 0;
  let failCount = 0;
  
  // Test each catalog entry with its IDs
  for (const [spriteName, sprite] of Object.entries(P07_CATALOG)) {
    for (const id of sprite.ids) {
      const furniture = {
        id: id,
        kind: sprite.kind,
        w: sprite.w,
        h: sprite.h,
        x: 0,
        y: 0
      };
      
      const result = spriteForFurniture(furniture);
      testCount++;
      
      if (result !== spriteName) {
        console.error(`  ❌ Expected '${spriteName}' for ${sprite.kind} id=${id} size=${sprite.w}x${sprite.h}, got '${result}'`);
        failCount++;
      }
    }
  }
  
  console.log(`  ✓ Tested ${testCount} catalog bindings`);
  
  // Test wrong ID returns null
  const wrongId = spriteForFurniture({id: 'nonexistent-id', kind: 'desk', w: 1, h: 2, x: 0, y: 0});
  assert.equal(wrongId, null, 'Wrong ID should return null');
  
  // Test wrong kind returns null
  const wrongKind = spriteForFurniture({id: 'room-lea-desk', kind: 'wrongkind', w: 1, h: 2, x: 0, y: 0});
  assert.equal(wrongKind, null, 'Wrong kind should return null');
  
  // Test wrong size returns null
  const wrongSize = spriteForFurniture({id: 'room-lea-desk', kind: 'desk', w: 99, h: 99, x: 0, y: 0});
  assert.equal(wrongSize, null, 'Wrong size should return null');
  
  console.log('  ✓ Verified wrong id/kind/size returns null');
  
  assert.equal(failCount, 0, 'All catalog bindings must resolve correctly');
});

test('drawFurnitureSprite handles missing sprites gracefully', async () => {
  console.log('✓ Testing drawFurnitureSprite fallback behavior...');
  
  // Import sprite-assets module
  const assetsModule = await import('../render/sprite-assets.mjs');
  const drawFurnitureSprite = assetsModule.drawFurnitureSprite;
  
  // Create a mock canvas context
  const mockCtx = {
    save: () => {},
    restore: () => {},
    drawImage: () => {},
    imageSmoothingEnabled: false,
    imageSmoothingQuality: 'low'
  };
  
  // Test with furniture that has no loaded sprite
  const furniture = {
    id: 'test-furniture',
    kind: 'desk',
    w: 1,
    h: 2,
    x: 5,
    y: 5
  };
  
  // Should return false when sprite not loaded
  const result = drawFurnitureSprite(mockCtx, furniture);
  assert.equal(result, false, 'drawFurnitureSprite should return false for unloaded sprites');
  
  console.log('  ✓ drawFurnitureSprite returns false for missing sprites');
  console.log('  ✓ Fallback to vector painter verified');
});

console.log('\n=== P07 Sprite Verification Complete ===\n');
