import test from 'node:test';
import assert from 'node:assert/strict';
import {experimentCatalog,recommendExperiment} from './experiment-catalog.mjs';
test('catalog has unique fixed presets and conservative recommendations',()=>{assert.deepEqual(experimentCatalog.map(x=>x.id),['repeat','restart','delivery-delay','scarcity','equipment-wear','specialist-absence']);assert.equal(recommendExperiment({title:'Hunger und Lebensmittelversorgung'}),'delivery-delay');assert.equal(recommendExperiment({title:'Neustart und Persistenz'}),'restart');assert.equal(recommendExperiment({title:'Wartung und Reparatur'}),'equipment-wear');assert.equal(recommendExperiment({title:'Freizeit'}),null);assert.equal(recommendExperiment({title:'Neustart und Hunger'}),null);});
