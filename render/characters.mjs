// Single source for resident looks (mirrors simulation/sandbox-web/public/character-visuals.mjs). Presentation only.
export const PROFILES = {
  lea: { skin: "#f2ccb0", hair: "bob", hairColor: "#56382d", top: "#64a8c1", top2: "#2c5264", pants: "#34465c", shoes: "#2b2118", trim: "#d2e8ec", outfit:"hoodie", detail:"zip" },
  mia: { skin: "#ecc19d", hair: "bun", hairColor: "#2b211e", top: "#ba789a", top2: "#724761", pants: "#4b3a44", shoes: "#2b2118", trim: "#f5d9e2", outfit:"cardigan", detail:"earring" },
  tim: { skin: "#eab996", hair: "crop", hairColor: "#4c433b", top: "#d3a465", top2: "#715535", pants: "#3c3a4a", shoes: "#2b2118", trim: "#f3dfb2", outfit:"sweater", detail:"glasses", glasses: true },
  jonas: { skin: "#dfad87", hair: "curls", hairColor: "#6b3b2a", top: "#8f88b5", top2: "#534967", pants: "#2f2f45", shoes: "#2b2118", trim: "#e2dbed", outfit:"jacket", detail:"scarf", scarf: "#d2ae70" },
  sarah: { skin: "#f4d1b6", hair: "ponytail", hairColor: "#232733", top: "#76b3a1", top2: "#356453", pants: "#39474a", shoes: "#2b2118", trim: "#d1e9d8", outfit:"shirt", detail:"pocket" },
  nora: { skin: "#e7b994", hair: "waves", hairColor: "#8c6236", top: "#d5bd76", top2: "#756042", pants: "#5a4a3a", shoes: "#2b2118", trim: "#eee2c5", outfit:"coat", detail:"buttons" },
};
const FALLBACK = { skin: "#ecc19d", hair: "crop", hairColor: "#3b2f28", top: "#9aa", top2: "#556", pants: "#333", shoes: "#222", trim: "#fff" };
const PROC_SKINS = ["#f4d1b6", "#f2ccb0", "#ecc19d", "#eab996", "#dfad87", "#c98f68"];
const PROC_HAIRS = ["bob", "bun", "crop", "curls", "ponytail", "waves"];
const PROC_HAIR_COLORS = ["#232733", "#2b211e", "#4c433b", "#56382d", "#6b3b2a", "#8c6236", "#a87948"];
const PROC_TOPS = [
  ["#64a8c1", "#2c5264", "#d2e8ec"], ["#ba789a", "#724761", "#f5d9e2"],
  ["#d3a465", "#715535", "#f3dfb2"], ["#8f88b5", "#534967", "#e2dbed"],
  ["#76b3a1", "#356453", "#d1e9d8"], ["#c9856b", "#714536", "#f5ddd2"],
  ["#6ea378", "#35583c", "#d5ecd9"], ["#b39a68", "#5f4f32", "#efe5ce"]
];
const PROC_OUTFITS = ["hoodie", "cardigan", "sweater", "jacket", "shirt", "coat"];

function fnv1a32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export const profileFor = (id, color) => {
  if (PROFILES[id]) return PROFILES[id];
  if (typeof id !== "string" || !id) return { ...FALLBACK, top: color ?? FALLBACK.top };
  const h = fnv1a32(id);
  const topSet = PROC_TOPS[h % PROC_TOPS.length];
  const skin = PROC_SKINS[(h >>> 4) % PROC_SKINS.length];
  const hair = PROC_HAIRS[(h >>> 8) % PROC_HAIRS.length];
  const hairColor = PROC_HAIR_COLORS[(h >>> 12) % PROC_HAIR_COLORS.length];
  const outfit = PROC_OUTFITS[(h >>> 16) % PROC_OUTFITS.length];
  const glasses = ((h >>> 20) & 7) === 1;
  return {
    skin,
    hair,
    hairColor,
    top: color ?? topSet[0],
    top2: topSet[1],
    trim: topSet[2],
    pants: (h & 1) ? "#34465c" : "#443d39",
    shoes: "#2b2118",
    outfit,
    detail: glasses ? "glasses" : "pocket",
    ...(glasses ? { glasses: true } : {})
  };
};

// Pose is derived strictly from the activity the simulation reports; nothing here invents behaviour.
export function poseFor(vm, fig) {
  const k = vm.activity.key;
  if (k === "bath") return vm.activity.icon === "shower" ? "shower" : "sit";
  if (k === "rest") return "sleep";
  if (k === "sit") return "sit";
  if (k === "eat") return "eat";
  if (k === "water") return vm.waterTask?.phase === "PUMP" || vm.waterTask?.phase === "POUR" ? "use" : "carry";
  if (k === "walk") return fig.moving ? "walk" : "idle";
  if (k === "stay" && vm.lastGoal?.reason === "SOCIAL") return "talk";
  return "idle";
}

// Hair silhouettes, drawn in head-local coordinates (head centre 0,0 radius 3.1). `back` = seen from behind.
export function hairPath(style, back) {
  switch (style) {
    case "bob": return back ? "M-3.4 -.4 a3.4 3.4 0 0 1 6.8 0 v3.2 a1 1 0 0 1 -1 1 h-4.8 a1 1 0 0 1 -1 -1 z" : "M-3.4 -.2 a3.4 3.4 0 0 1 6.8 0 v2.6 a.9 .9 0 0 1 -1 .9 l-.4 -2.6 a2.4 2.4 0 0 0 -4 0 l-.4 2.6 a.9 .9 0 0 1 -1 -.9 z";
    case "bun": return back ? "M-3.3 0 a3.3 3.3 0 0 1 6.6 0 v1.4 a3.3 3.3 0 0 1 -6.6 0 z M-1.5 -3.6 a1.5 1.5 0 0 1 3 0 a1.5 1.5 0 0 1 -3 0 z" : "M-3.3 -.3 a3.3 3.3 0 0 1 6.6 0 l-.6 .8 a2.8 2.8 0 0 0 -5.4 0 z M-1.4 -3.7 a1.4 1.4 0 0 1 2.8 0 a1.4 1.4 0 0 1 -2.8 0 z";
    case "curls": return back ? "M-3.6 0 a3.6 3.6 0 0 1 7.2 0 v1.6 a3.6 3.6 0 0 1 -7.2 0 z" : "M-3.7 .2 a1.3 1.3 0 0 1 1 -2.4 a1.4 1.4 0 0 1 1.6 -1.3 a1.5 1.5 0 0 1 2.2 0 a1.4 1.4 0 0 1 1.6 1.3 a1.3 1.3 0 0 1 1 2.4 l-.9 .3 a2.9 2.9 0 0 0 -5.6 0 z";
    case "ponytail": return back ? "M-3.2 -.2 a3.2 3.2 0 0 1 6.4 0 v1 a3.2 3.2 0 0 1 -6.4 0 z M-1 2 h2 l.4 5 a1.4 1.4 0 0 1 -2.8 0 z" : "M-3.2 -.3 a3.2 3.2 0 0 1 6.4 0 l-.5 .7 a2.7 2.7 0 0 0 -5.4 0 z";
    case "waves": return back ? "M-3.5 -.2 a3.5 3.5 0 0 1 7 0 v3.6 q0 1.4 -1.4 1.4 h-4.2 q-1.4 0 -1.4 -1.4 z" : "M-3.5 -.2 a3.5 3.5 0 0 1 7 0 v2.8 q-.2 1.2 -1.2 1.2 q-.6 -2 -.8 -3 a2.5 2.5 0 0 0 -3 0 q-.2 1 -.8 3 q-1 0 -1.2 -1.2 z";
    default: return back ? "M-3.2 -.2 a3.2 3.2 0 0 1 6.4 0 v1.2 a3.2 3.2 0 0 1 -6.4 0 z" : "M-3.2 -.4 a3.2 3.2 0 0 1 6.4 0 l-.4 .9 a2.8 2.8 0 0 0 -5.6 0 z";
  }
}
