/** Read-only readiness for a delivered shared project. No shadow worker lease.
 * Forecast from the existing need decay rates (conservative rounding), and
 * allow partial work: a second resident may continue credited minutes.
 */
import {primaryNeed} from './resident-task-arbiter.mjs';
import {HUNGER_POINT_MINUTES} from '../dist/core/domain-life.js';
const BLADDER_POINT_MINUTES=15, HYGIENE_POINT_MINUTES=25;
export function catchmentWorkWindow({hunger=0,bladder=0,hygiene=100},steps){
 const elapsed=steps+1;
 return primaryNeed({hunger:hunger+Math.ceil(elapsed/HUNGER_POINT_MINUTES),
  bladder:bladder+Math.ceil(elapsed/BLADDER_POINT_MINUTES),
  hygiene:hygiene-Math.ceil(elapsed/HYGIENE_POINT_MINUTES)})===null;
}
