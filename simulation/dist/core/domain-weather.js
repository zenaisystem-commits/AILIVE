export const SEASONS = Object.freeze([
    'SPRING',
    'SUMMER',
    'AUTUMN',
    'WINTER'
]);
export const WEATHER_KINDS = Object.freeze([
    'CLEAR',
    'CLOUDY',
    'RAIN',
    'STORM',
    'COLD_SNAP'
]);
const DEFAULT_DAYS_PER_SEASON = 7;
const WEATHER_BLOCK_MINUTES = 180;
function hash32(a, b) {
    let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0;
    h = Math.imul(h ^ h >>> 13, 1274126177);
    return (h ^ h >>> 16) >>> 0;
}
const SEASON_WEIGHTS = Object.freeze({
    SPRING: {
        CLEAR: 40,
        CLOUDY: 28,
        RAIN: 24,
        STORM: 6,
        COLD_SNAP: 2
    },
    SUMMER: {
        CLEAR: 55,
        CLOUDY: 20,
        RAIN: 15,
        STORM: 10,
        COLD_SNAP: 0
    },
    AUTUMN: {
        CLEAR: 28,
        CLOUDY: 32,
        RAIN: 28,
        STORM: 8,
        COLD_SNAP: 4
    },
    WINTER: {
        CLEAR: 22,
        CLOUDY: 30,
        RAIN: 12,
        STORM: 6,
        COLD_SNAP: 30
    }
});
const WEATHER_EFFECTS = Object.freeze({
    CLEAR: {
        waterCatchmentBonus: 0,
        gardenGrowthFactor: 1.0,
        outdoorRestPenalty: 0,
        lightTint: null
    },
    CLOUDY: {
        waterCatchmentBonus: 0,
        gardenGrowthFactor: 0.95,
        outdoorRestPenalty: 0,
        lightTint: 'rgba(148,163,184,0.08)'
    },
    RAIN: {
        waterCatchmentBonus: 3,
        gardenGrowthFactor: 1.15,
        outdoorRestPenalty: 2,
        lightTint: 'rgba(56,102,132,0.14)'
    },
    STORM: {
        waterCatchmentBonus: 5,
        gardenGrowthFactor: 0.80,
        outdoorRestPenalty: 5,
        lightTint: 'rgba(30,41,59,0.22)'
    },
    COLD_SNAP: {
        waterCatchmentBonus: 0,
        gardenGrowthFactor: 0.55,
        outdoorRestPenalty: 4,
        lightTint: 'rgba(186,214,235,0.16)'
    }
});
export function evaluateSeasonWeather(simMinute, { seed = 17, daysPerSeason = DEFAULT_DAYS_PER_SEASON } = {}) {
    const minute = Number.isSafeInteger(simMinute) && simMinute >= 0 ? simMinute : 0;
    const span = Number.isSafeInteger(daysPerSeason) && daysPerSeason >= 1 ? daysPerSeason : DEFAULT_DAYS_PER_SEASON;
    const dayIndex = Math.floor(minute / 1440);
    const seasonIndex = Math.floor(dayIndex / span) % SEASONS.length;
    const season = SEASONS[seasonIndex];
    const dayInSeason = dayIndex % span + 1;
    const block = Math.floor(minute / WEATHER_BLOCK_MINUTES);
    const roll = hash32(block + 1, (seed | 0) + seasonIndex * 97) % 100;
    const weights = SEASON_WEIGHTS[season];
    let acc = 0;
    let weather = 'CLEAR';
    for (const kind of WEATHER_KINDS){
        acc += weights[kind];
        if (roll < acc) {
            weather = kind;
            break;
        }
    }
    const effects = WEATHER_EFFECTS[weather];
    return {
        simMinute: minute,
        dayIndex: dayIndex + 1,
        season,
        dayInSeason,
        weather,
        block,
        ...effects
    };
}
