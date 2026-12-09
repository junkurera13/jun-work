// The sky over Gizmo's hill: where the sun really is for the kid, and what that looks like.
// Midday is exactly the drawn world (the cotton-candy sky, white-pink clouds, lime hill);
// the sun's height takes it through golden light and sunset to a dark starry night.
// Pure functions: the view (sky-view.tsx) draws what these say.
import PLACES from "./places.json";

export type Place = { lat: number; lon: number };
export type Weather = {
  code: string;
  sky: "clear" | "fair" | "partly" | "cloudy" | "fog";
  fall: "none" | "rain" | "sleet" | "snow";
  /** 0 (none) .. 1 (heavy). */
  amount: number;
  thunder: boolean;
  /** 0 .. 1 of the sky covered. */
  cloud: number;
};

/** The drawn world's size: every position below is in its pixels. */
export const WORLD_W = 1448;
export const WORLD_H = 1086;
/** Where the hill's crest meets the sky, in the middle. */
export const HORIZON_Y = 745;
/** The sky gradient's stops, as fractions of the world's height (the hill covers the rest). */
export const SKY_STOPS = [0, 0.22, 0.37, 0.52, 0.6, 0.69];

const RAD = Math.PI / 180;

/** The sun's elevation above the horizon and its azimuth (from north, clockwise), in degrees. NOAA's formulas. */
export function sunAt(date: Date, place: Place): { elevation: number; azimuth: number } {
  const jd = date.getTime() / 86_400_000 + 2_440_587.5;
  const t = (jd - 2_451_545) / 36_525;
  const l0 = (((280.46646 + t * (36000.76983 + t * 0.0003032)) % 360) + 360) % 360;
  const m = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const c = Math.sin(m * RAD) * (1.914602 - t * (0.004817 + 0.000014 * t))
    + Math.sin(2 * m * RAD) * (0.019993 - 0.000101 * t) + Math.sin(3 * m * RAD) * 0.000289;
  const omega = 125.04 - 1934.136 * t;
  const lambda = l0 + c - 0.00569 - 0.00478 * Math.sin(omega * RAD);
  const eps0 = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(omega * RAD);
  const decl = Math.asin(Math.sin(eps * RAD) * Math.sin(lambda * RAD));
  const y = Math.tan((eps / 2) * RAD) ** 2;
  const eqTime = (4 / RAD) * (y * Math.sin(2 * l0 * RAD) - 2 * e * Math.sin(m * RAD)
    + 4 * e * y * Math.sin(m * RAD) * Math.cos(2 * l0 * RAD)
    - 0.5 * y * y * Math.sin(4 * l0 * RAD) - 1.25 * e * e * Math.sin(2 * m * RAD));
  const minutes = (date.getTime() / 60_000) % 1440;
  const solar = (((minutes + eqTime + 4 * place.lon) % 1440) + 1440) % 1440;
  const hourAngle = solar / 4 - 180;
  const lat = place.lat * RAD;
  const cosZenith = Math.min(1, Math.max(-1,
    Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(hourAngle * RAD)));
  const zenith = Math.acos(cosZenith);
  const denominator = Math.cos(lat) * Math.sin(zenith);
  let azimuth = 180;
  if (Math.abs(denominator) > 1e-9) {
    const cosAz = Math.min(1, Math.max(-1, (Math.sin(lat) * Math.cos(zenith) - Math.sin(decl)) / denominator));
    const az = Math.acos(cosAz) / RAD;
    azimuth = hourAngle > 0 ? (az + 180) % 360 : (540 - az) % 360;
  }
  return { elevation: 90 - zenith / RAD, azimuth };
}

/** The kid's place: their time zone's main city; without one, a guess from the clock's offset. */
export function placeOf(zone: string | undefined, date = new Date()): Place {
  const known = zone ? (PLACES as Record<string, number[]>)[zone] : undefined;
  if (known?.length === 2) return { lat: known[0], lon: known[1] };
  // Standard time's offset gives the longitude; the half of the year that has daylight saving the hemisphere.
  const year = date.getFullYear();
  const january = -new Date(year, 0, 1).getTimezoneOffset();
  const july = -new Date(year, 6, 1).getTimezoneOffset();
  const lat = january > july ? -33 : january < july ? 40 : 20;
  return { lat, lon: Math.min(january, july) / 4 };
}

// ----- colours -----

type RGB = [number, number, number];
const hex = (value: string): RGB => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16)) as RGB;
const css = ([r, g, b]: RGB) => `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`;
const mixRGB = (a: RGB, b: RGB, k: number): RGB => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * k) as RGB;
const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

type Palette = {
  sky: RGB[];
  cloudTop: RGB;
  cloudBottom: RGB;
  cloud: number;
  hill: [RGB, RGB, RGB, RGB];
  leaf: RGB;
  stars: number;
};

const palette = (sky: string[], cloudTop: string, cloudBottom: string, cloud: number, hill: string[], leaf: string, stars: number): Palette => ({
  sky: sky.map(hex), cloudTop: hex(cloudTop), cloudBottom: hex(cloudBottom), cloud,
  hill: hill.map(hex) as Palette["hill"], leaf: hex(leaf), stars,
});

/** The sky by the sun's elevation (degrees). The highest is the drawn world itself. */
const KEYS: [number, Palette][] = [
  [-16, palette(["#070b26", "#0c1236", "#131a45", "#1b2252", "#22295b", "#2a3062"], "#2a3156", "#272c4e", 0.5,
    ["#1d3a36", "#1a3537", "#173037", "#142b36"], "#163a2f", 1)],
  [-10, palette(["#111a4f", "#1d2463", "#2e2f72", "#45397c", "#5a4282", "#6b4b86"], "#4a4b78", "#57497a", 0.6,
    ["#2f4d40", "#294642", "#233f42", "#1e3841"], "#1f4636", 0.85)],
  [-5, palette(["#2b3c8c", "#4d4f9f", "#7c5ea8", "#b06e9f", "#d4818f", "#e69584"], "#a993c0", "#bf7f9f", 0.85,
    ["#5f8a4c", "#527d50", "#477053", "#3d6554"], "#3a6d45", 0.3)],
  [0, palette(["#6487dc", "#8c8fd6", "#c595c9", "#f0a1b0", "#ffb09a", "#ffc184"], "#ffdccd", "#ffa2b9", 1,
    ["#a9d05e", "#97c466", "#87b86b", "#7aae6d"], "#4f9752", 0)],
  [7, palette(["#86b2f6", "#aab5f2", "#d9b6e8", "#fbbdd2", "#ffc5b8", "#ffd2a6"], "#fff1e8", "#ffcbd8", 1,
    ["#c1ea69", "#b3e171", "#9fd47a", "#88c97d"], "#55a85b", 0)],
  [20, palette(["#90c3fd", "#b2c4fd", "#d6c3f9", "#f6c3e8", "#fdc8dd", "#fed8c9"], "#fdf4f3", "#fed2f0", 1,
    ["#c8f26c", "#b4e677", "#9cdb7e", "#86d37f"], "#56ad5e", 0)],
];

function paletteAt(elevation: number): Palette {
  if (elevation <= KEYS[0][0]) return KEYS[0][1];
  for (let i = 1; i < KEYS.length; i++) {
    const [e1, p1] = KEYS[i];
    if (elevation <= e1) {
      const [e0, p0] = KEYS[i - 1];
      const k = smooth((elevation - e0) / (e1 - e0));
      return {
        sky: p0.sky.map((c, j) => mixRGB(c, p1.sky[j], k)),
        cloudTop: mixRGB(p0.cloudTop, p1.cloudTop, k),
        cloudBottom: mixRGB(p0.cloudBottom, p1.cloudBottom, k),
        cloud: p0.cloud + (p1.cloud - p0.cloud) * k,
        hill: p0.hill.map((c, j) => mixRGB(c, p1.hill[j], k)) as Palette["hill"],
        leaf: mixRGB(p0.leaf, p1.leaf, k),
        stars: p0.stars + (p1.stars - p0.stars) * k,
      };
    }
  }
  return KEYS[KEYS.length - 1][1];
}

export type SkyLook = {
  /** The sky gradient's colours at SKY_STOPS. */
  sky: string[];
  /** The sun (world pixels), or null below the hill. */
  sun: { x: number; y: number; r: number; opacity: number; disc: string; glow: string } | null;
  cloud: { top: string; bottom: string; opacity: number; more: number };
  hill: string[];
  leaf: string;
  /** How bright the stars are, 0 .. 1. */
  stars: number;
  /** Rain, sleet or snow falling, 0 .. 1 (always faint: the view scales it down). */
  fall: { kind: Weather["fall"]; amount: number };
  /** Mist over the hill, 0 .. 1. */
  fog: number;
  /** Dark enough that words on the sky are drawn light. */
  dark: boolean;
  elevation: number;
};

/** The part of the world the screen shows, in world pixels (the world covers the screen). */
export type View = { x0: number; x1: number };

/**
 * Everything the sky looks like now. The sun keeps to the part of the world the screen
 * shows: rising at its left, setting at its right (east on the left, as when facing the
 * equator from the north; the other way round south of it).
 */
export function skyLook(date: Date, place: Place, weather: Weather | null, view: View = { x0: 0, x1: WORLD_W }): SkyLook {
  const { elevation, azimuth } = sunAt(date, place);
  const p = paletteAt(elevation);
  const cover = weather ? clamp(weather.cloud) : 0.3;
  // An overcast sky is greyer: never gloomy, the hill stays bright enough to play on.
  const grey = weather ? clamp((cover - 0.5) / 0.5) * (weather.sky === "fog" ? 0.5 : 0.38) + (weather.thunder ? 0.12 : 0) : 0;
  const greyOf = (c: RGB): RGB => {
    const l = 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2];
    return mixRGB(c, [l * 0.96, l * 0.98, l * 1.04], grey);
  };
  const sky = p.sky.map(c => css(greyOf(c)));
  // How full of clouds: a clear sky keeps a wisp of the drawn clouds; a cloudy one adds more.
  const cloudOpacity = p.cloud * (weather ? (weather.sky === "clear" ? 0.35 : weather.sky === "fair" ? 0.7 : 1) : 1);
  const more = weather ? clamp((cover - 0.55) / 0.35) : 0;
  // Grey clouds keep their own brightness (light by day, dark at night); thunder darkens them a little.
  const cloudGrey = clamp(grey * 1.5);
  const stormy = (c: RGB): RGB => {
    const l = (0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2]) * (weather?.thunder ? 0.82 : 0.94);
    return mixRGB(c, [l * 0.97, l * 0.98, l * 1.05], cloudGrey);
  };
  const cloudTop = css(stormy(p.cloudTop));
  const cloudBottom = css(stormy(p.cloudBottom));
  // The sun: slightly visible, soft, behind the clouds and the hill.
  let sun: SkyLook["sun"] = null;
  if (elevation > -3) {
    const facingSouth = place.lat >= 0;
    const turn = facingSouth ? azimuth - 180 : ((azimuth + 180) % 360) - 180;
    // Facing the equator: from the north, east is on the left; from the south, on the right.
    const across = clamp(0.5 + (turn / 180) * 0.85, 0.08, 0.92);
    const width = view.x1 - view.x0;
    const x = view.x0 + width * (0.1 + 0.8 * across);
    const y = Math.max(165, HORIZON_Y - 12 - (Math.max(-3, elevation) / 48) * (HORIZON_Y - 165));
    const low = clamp(1 - elevation / 14);
    const veiled = 1 - 0.8 * clamp((cover - 0.4) / 0.6) - (weather?.sky === "fog" ? 0.15 : 0);
    sun = {
      x, y, r: 44 + 10 * low,
      opacity: clamp((elevation + 3) / 4) * (0.62 + 0.2 * low) * clamp(veiled, 0.12, 1),
      disc: css(mixRGB(hex("#fffbea"), hex("#ffe1a6"), low)),
      glow: css(mixRGB(hex("#fff4cc"), hex("#ffb27a"), low)),
    };
  }
  const fall = weather && weather.fall !== "none" ? { kind: weather.fall, amount: clamp(weather.amount) } : { kind: "none" as const, amount: 0 };
  return {
    sky, sun,
    cloud: { top: cloudTop, bottom: cloudBottom, opacity: cloudOpacity, more },
    hill: p.hill.map(c => css(mixRGB(c, greyOf(c), 0.5))),
    leaf: css(p.leaf),
    stars: p.stars * (1 - 0.85 * cover * (weather ? 1 : 0)),
    fall,
    fog: weather?.sky === "fog" ? 1 : 0,
    dark: elevation < -3,
    elevation,
  };
}

/** The world's horizontal span the screen shows when the world covers a screen of this size. */
export function viewOf(width: number, height: number): View {
  if (!width || !height) return { x0: 0, x1: WORLD_W };
  const scale = Math.max(width / WORLD_W, height / WORLD_H);
  const shown = Math.min(WORLD_W, width / scale);
  const x0 = (WORLD_W - shown) / 2;
  return { x0, x1: x0 + shown };
}
