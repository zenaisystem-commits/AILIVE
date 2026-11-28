/** Reproduce the DEV68f5e2b static design study. No database is opened. */
import {surveySupplySites} from './supply-site-survey.mjs';
import {makeHouseLocalSpaceConfig,HOUSE_LAYOUT,HOUSE_WATER_CONFIG} from '../sandbox-web/settlement-layout.mjs';
const config=makeHouseLocalSpaceConfig();
const result=surveySupplySites({config,fridge:{...config.houseProfile.pantry,contextId:'cafe'},
 candidates:[{x:46,y:37},{x:53,y:37},{x:49,y:36}],
 protectedTiles:[...HOUSE_LAYOUT.points,...HOUSE_LAYOUT.doors,HOUSE_WATER_CONFIG.well,{x:49,y:36}]});
console.log(JSON.stringify(result,null,2));
