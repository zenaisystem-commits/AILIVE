/** Generate and print an inert, repeatable visual market blueprint to stdout. */
import {createMarketVisualProposal} from '../render/visual-blueprints.mjs';
const seed=Number(process.argv[2]??42);
const p=createMarketVisualProposal({id:'dorfplatz',width:36,height:24,seed,stallCount:12,style:'rustic',material:'oak'});
process.stdout.write(JSON.stringify(p,null,2)+'\n');
