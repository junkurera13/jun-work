// Gizmo's world, lit by the real sky: the drawn hill and clouds (traced from his world
// picture, so midday looks exactly as drawn) under a sky that follows the sun through
// the day into a starry night, with the weather shown faintly behind him.
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { SKY_STOPS, WORLD_H, WORLD_W, placeOf, skyLook, viewOf, type Place, type View, type Weather } from "./sky";

// ----- the clock: the sky moves on each minute -----

function onMinute(listener: () => void) {
  let timer = 0;
  const schedule = () => {
    timer = window.setTimeout(() => {
      listener();
      schedule();
    }, 60_000 - (Date.now() % 60_000) + 40);
  };
  schedule();
  // Back from another tab or a locked phone: the sky catches up at once.
  const wake = () => { if (document.visibilityState === "visible") listener(); };
  document.addEventListener("visibilitychange", wake);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", wake);
  };
}

/** The current minute (ms), or 0 before the page knows the time (the server's render). */
export function useMinute(): number {
  return useSyncExternalStore(onMinute, () => Math.floor(Date.now() / 60_000) * 60_000, () => 0);
}

/** The kid's time zone, as their browser names it. */
export function localZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "";
  }
}

// ----- the drawn world, in its own pixels (1448 x 1086) -----

/** The two clouds: a dome on two lobes over a flat bottom, as drawn. */
const CLOUDS = [
  { d: "M124.8 344.2A75 48.25 0 0 1 202.2 296A83.5 83.5 0 0 1 362.6 300.5A67 44.75 0 0 1 428.5 345.2A67 48.6 0 0 1 361.5 393.8H199.8A75 49.6 0 0 1 124.8 344.2Z", top: 238, bottom: 394 },
  { d: "M1128 551A49.25 35.25 0 0 1 1186.7 516.4A66.5 66.5 0 0 1 1312.9 515A46.25 34.25 0 0 1 1365 549A46.25 37.3 0 0 1 1318.8 586.3H1177.2A49.25 35.3 0 0 1 1128 551Z", top: 470, bottom: 587 },
];
/** More of them when the sky clouds over: which cloud, moved by (x, y), scaled. */
const MORE_CLOUDS: [number, number, number, number][] = [
  [0, 300, -175, 0.7], [1, -620, -360, 0.8], [0, 720, 95, 0.55], [1, -1020, 20, 0.7], [0, 520, 120, 0.42],
];
const HILL = "M0 845.7C4 844.4 12 841.5 24 837.9C36 834.3 52 829.3 72 824.1C92 819 120 812.2 144 806.8C168 801.5 186 797.4 216 791.9C246 786.5 290 779.1 324 774.1C358 769.1 394 765 420 762C446 759 462 757.5 480 755.8C498 754.1 502 753.6 528 752C554 750.4 602 747.5 636 746.1C670 744.8 698 744 732 744C766 743.9 808 744.8 840 745.8C872 746.9 894 748 924 750C954 752.1 990 755 1020 758C1050 760.9 1076 764.1 1104 767.7C1132 771.4 1156 774.6 1188 780C1220 785.4 1264 793.4 1296 800.1C1328 806.8 1354.8 813.6 1380 820.2C1405.2 826.7 1435.8 836.3 1447 839.5L1448 1086L0 1086Z";
/** The sprouts' leaves: centre, radii, angle. */
const LEAVES: [number, number, number, number, number][] = [
  [207.8, 857.6, 19, 9.2, 114.2], [178.2, 863, 15.2, 8.1, 57.8],
  [1226, 877.7, 23.2, 10.5, 101.3], [1197.8, 885.5, 16.8, 8.9, 60.5], [1251.3, 893, 15.1, 8, 138.7],
];

// ----- stars: fixed places, a few now and then shine or blink -----

function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** left %, top % of the sky above the hill, size px, brightness. */
const STARS: [number, number, number, number][] = (() => {
  const random = seeded(20261008);
  return Array.from({ length: 72 }, () => {
    const big = random() < 0.12;
    return [2 + random() * 96, 2 + random() * 52, big ? 2.4 + random() * 0.8 : 1.1 + random() * 1.1, big ? 0.95 : 0.35 + random() * 0.5];
  });
})();
/** Never often: one star at a time, every so many seconds. */
const TWINKLE_MIN_MS = 7000;
const TWINKLE_SPREAD_MS = 13_000;

function Stars({ amount, still }: { amount: number; still: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const lit = amount > 0.2;
  useEffect(() => {
    if (!lit || still) return;
    let timer = 0;
    const done: number[] = [];
    const next = () => {
      timer = window.setTimeout(() => {
        const stars = root.current?.children;
        if (stars?.length) {
          const star = stars[Math.floor(Math.random() * stars.length)] as HTMLElement;
          if (!star.dataset.twinkle) {
            star.dataset.twinkle = Math.random() < 0.6 ? "shine" : "blink";
            done.push(window.setTimeout(() => { delete star.dataset.twinkle; }, 2000));
          }
        }
        next();
      }, TWINKLE_MIN_MS + Math.random() * TWINKLE_SPREAD_MS);
    };
    next();
    return () => {
      clearTimeout(timer);
      done.forEach(clearTimeout);
    };
  }, [lit, still]);
  return (
    <div ref={root} className="gz-stars" style={{ opacity: amount }}>
      {STARS.map(([left, top, size, bright], index) => (
        <i key={index} style={{ left: `${left}%`, top: `${top}%`, "--s": `${size}px`, "--o": bright } as CSSProperties} />
      ))}
    </div>
  );
}

// ----- the sky -----

export function Sky({ minute, place, weather, still }: {
  /** useMinute(): 0 until the page knows the time. */
  minute: number;
  /** The brain's place for the kid, if it has said. */
  place: Place | null;
  weather: Weather | null;
  /** Reduced motion: nothing moves, the colours still change. */
  still: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  // Its gradients are named per sky, so the page's sky and the screen's never borrow each other's.
  const ids = "gz-sky" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const [view, setView] = useState<View>({ x0: 0, x1: WORLD_W });
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const next = viewOf(entry.contentRect.width, entry.contentRect.height);
      setView(now => (Math.abs(now.x0 - next.x0) < 1 && Math.abs(now.x1 - next.x1) < 1 ? now : next));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const look = useMemo(
    () => (minute ? skyLook(new Date(minute), place ?? placeOf(localZone()), weather, view) : null),
    [minute, place, weather, view],
  );
  // Before the page knows the time (the server's render, and hydrating it) there is no sky yet.
  if (!look) return <div ref={root} className="gz-sky" aria-hidden="true" />;
  const fall = look.fall.kind;
  return (
    <div
      ref={root} className="gz-sky" aria-hidden="true" data-on="" data-dark={look.dark || undefined}
      style={{ "--fall": look.fall.amount, "--fog": look.fog } as CSSProperties}
    >
      <svg className="gz-sky-world" viewBox={`0 0 ${WORLD_W} ${WORLD_H}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id={`${ids}-air`} x1="0" y1="0" x2="0" y2={WORLD_H} gradientUnits="userSpaceOnUse">
            {SKY_STOPS.map((offset, index) => <stop key={offset} offset={offset} stopColor={look.sky[index]} />)}
          </linearGradient>
          {look.sun && (
            <>
              <radialGradient id={`${ids}-glow`}>
                <stop offset="0" stopColor={look.sun.glow} stopOpacity="0.55" />
                <stop offset="0.4" stopColor={look.sun.glow} stopOpacity="0.18" />
                <stop offset="1" stopColor={look.sun.glow} stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`${ids}-disc`}>
                <stop offset="0.72" stopColor={look.sun.disc} stopOpacity="1" />
                <stop offset="1" stopColor={look.sun.disc} stopOpacity="0" />
              </radialGradient>
            </>
          )}
        </defs>
        <rect width={WORLD_W} height={WORLD_H} fill={`url(#${ids}-air)`} />
        {look.sun && (
          <g opacity={look.sun.opacity}>
            <circle cx={look.sun.x} cy={look.sun.y} r={look.sun.r * 4.2} fill={`url(#${ids}-glow)`} />
            <circle cx={look.sun.x} cy={look.sun.y} r={look.sun.r} fill={`url(#${ids}-disc)`} />
          </g>
        )}
      </svg>
      <Stars amount={look.stars} still={still} />
      <svg className="gz-sky-world" viewBox={`0 0 ${WORLD_W} ${WORLD_H}`} preserveAspectRatio="none">
        <defs>
          {CLOUDS.map(({ top, bottom }, index) => (
            <linearGradient key={index} id={`${ids}-cloud-${index}`} x1="0" y1={top} x2="0" y2={bottom} gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor={look.cloud.top} />
              <stop offset="0.45" stopColor={look.cloud.top} />
              <stop offset="1" stopColor={look.cloud.bottom} />
            </linearGradient>
          ))}
          <linearGradient id={`${ids}-hill`} x1="0" y1="744" x2="0" y2={WORLD_H} gradientUnits="userSpaceOnUse">
            {[0, 0.3, 0.6, 1].map((offset, index) => <stop key={offset} offset={offset} stopColor={look.hill[index]} />)}
          </linearGradient>
        </defs>
        {look.cloud.more > 0 && (
          <g opacity={look.cloud.opacity * look.cloud.more}>
            {MORE_CLOUDS.map(([which, dx, dy, scale], index) => {
              const { d } = CLOUDS[which];
              const box = which ? [1246, 528] : [276, 316];
              return (
                <path
                  key={index} d={d} fill={`url(#${ids}-cloud-${which})`}
                  transform={`translate(${box[0] + dx} ${box[1] + dy}) scale(${scale}) translate(${-box[0]} ${-box[1]})`}
                />
              );
            })}
          </g>
        )}
        <g opacity={look.cloud.opacity}>
          {CLOUDS.map(({ d }, index) => <path key={index} d={d} fill={`url(#${ids}-cloud-${index})`} />)}
        </g>
        <path d={HILL} fill={`url(#${ids}-hill)`} />
        {LEAVES.map(([cx, cy, rx, ry, angle], index) => (
          <ellipse key={index} cx={cx} cy={cy} rx={rx} ry={ry} transform={`rotate(${angle} ${cx} ${cy})`} fill={look.leaf} />
        ))}
      </svg>
      {(fall === "rain" || fall === "sleet") && <div className="gz-sky-rain" data-sleet={fall === "sleet" || undefined} />}
      {(fall === "snow" || fall === "sleet") && <div className="gz-sky-snow" data-sleet={fall === "sleet" || undefined} />}
      {look.fog > 0 && <div className="gz-sky-fog" />}
    </div>
  );
}
