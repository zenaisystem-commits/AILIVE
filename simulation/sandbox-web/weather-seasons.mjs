/**
 * Deterministic, seed-derived seasons and weather model (zero extra DB state).
 * Re-exported from the canonical domain-weather core module so both WorldStore
 * physics and host/UI overlays share the exact same seasonal rules.
 */
export { SEASONS, WEATHER_KINDS, evaluateSeasonWeather } from '../dist/core/domain-weather.js';
