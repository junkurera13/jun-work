import Image, { type StaticImageData } from "./image";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { Puppet } from "./app/rig/puppet";
import { HomeReel, wakeStoryAudio, type Beat } from "./home-reel";
const bees = "/gizmo/stories/stills/bees.jpg";
const deepSea = "/gizmo/stories/stills/deep-sea.jpg";
const everest = "/gizmo/stories/stills/everest.jpg";
const firstAirplane = "/gizmo/stories/stills/first-airplane.jpg";
const mars = "/gizmo/stories/stills/mars.jpg";
const bees2 = "/gizmo/stories/bees/2.jpg";
const bees3 = "/gizmo/stories/bees/3.jpg";
const bees4 = "/gizmo/stories/bees/4.jpg";
const deepSea2 = "/gizmo/stories/deep-sea/2.jpg";
const deepSea3 = "/gizmo/stories/deep-sea/3.jpg";
const deepSea4 = "/gizmo/stories/deep-sea/4.jpg";
const everest2 = "/gizmo/stories/everest/2.jpg";
const everest3 = "/gizmo/stories/everest/3.jpg";
const everest4 = "/gizmo/stories/everest/4.jpg";
const firstAirplane2 = "/gizmo/stories/first-airplane/2.jpg";
const firstAirplane3 = "/gizmo/stories/first-airplane/3.jpg";
const mars2 = "/gizmo/stories/mars/2.jpg";
const mars3 = "/gizmo/stories/mars/3.jpg";
const mars4 = "/gizmo/stories/mars/4.jpg";
import "./home-stills.css";

/**
 * One of section 3's stills: a screenshot of Gizmo on a picture he made, the word it stands for
 * ("Stories that make your kid ___"), the kid's question (under the fan), and the colours the whole
 * section turns while it's up, and how Gizmo stands in it. Until a screenshot is in, `picture` is left out and a placeholder
 * in `tint` stands in. `header` is the site header's colours over it (home-header.tsx).
 */
type Still = {
  word: string;
  /** The kid's question, asked of Gizmo under the fan ("Gizmo, what…?"). */
  question: string; picture?: StaticImageData;
  /** Gizmo in the picture, as in a story (app/story-app.tsx): his pose (app/rig/model.ts) and his side. */
  pose: string; side: "left" | "right";
  /** What he's saying over the picture, shown as his read-along line (app/story.css .st-caption). */
  says: string;
  /** The story played out when the card's opened (home-reel.tsx): the kid asking, Gizmo answering, the kid steering.
   * A Gizmo line's `picture` takes over from the card's as he says it (public/stories/, painted like the cards). */
  story: Beat[];
  background: string; accent: string; text: string; tint: string; header: "sky" | "paper";
};

/** Gizmo's lines of a story with his voice on each, in order: /stories/<folder>/gizmo-<n>.m4a
 * (scripts/make_story_reels.py voices them). The kid's lines are never voiced. */
function voiced(folder: string, story: Beat[]): Beat[] {
  let line = 0;
  return story.map(beat => ("gizmo" in beat ? { ...beat, voice: `/gizmo/stories/${folder}/gizmo-${++line}.m4a` } : beat));
}

/**
 * Five stories, learning ones (Wonder, Discover) between ones about dreaming big (the doing gets a
 * section of its own). Each turns the section one of Gizmo's bright colours (docs/DESIGN.md, the hero
 * picture's blue): pink, butter, purple, tomato. Gizmo stands on the side each picture leaves open for him.
 */
const STILLS: Still[] = [
  { word: "Dream", question: "Could I go to Mars one day?",
    picture: mars, says: "The first person on Mars might be a kid like you today.", pose: "funfact", side: "left",
    story: voiced("mars", [
      { kid: "Could I go to Mars one day?" },
      { gizmo: "You might! The first person on Mars might be a kid like you today.", pose: "funfact" },
      { gizmo: "See how red it is? The dirt is full of rust. The whole planet is a bit like an old bike.", pose: "point", picture: mars2 },
      { kid: "Wait, how long does it take to get there?" },
      { gizmo: "About seven months by rocket. So pack snacks. Lots of snacks.", pose: "funfact", picture: mars3 },
      { gizmo: "And when you step out, yours would be the very first footprint on Mars.", pose: "proud", picture: mars4 },
      { gizmo: "What would you bring with you?", pose: "stand" },
    ]),
    background: "#f9027b", accent: "#fdf802", text: "#fff", tint: "#ff7ab8", header: "sky" },
  { word: "Wonder", question: "What lives at the bottom of the ocean?",
    picture: deepSea, says: "See that light? It’s an anglerfish. It grows its own flashlight!", pose: "point", side: "left",
    story: voiced("deep-sea", [
      { kid: "What lives at the bottom of the ocean?" },
      { gizmo: "Down here it’s darker than your closet at night. Sunlight can’t reach this deep.", pose: "whoa" },
      { gizmo: "See that light? It’s an anglerfish. It grows its own flashlight!", pose: "point" },
      { kid: "Why does it need a flashlight?" },
      { gizmo: "To catch dinner. Little fish swim up to the light, and then… gulp.", pose: "funfact", picture: deepSea2 },
      { gizmo: "The water down here pushes so hard it would squash a soda can flat. These fish don’t even notice.", pose: "point-down", picture: deepSea3 },
      { gizmo: "Want to go deeper? There’s a trench even further down.", pose: "stand", picture: deepSea4 },
    ]),
    background: "#0c80e6", accent: "#fdf802", text: "#fff", tint: "#5aaef0", header: "sky" },
  { word: "Discover", question: "How do bees talk to each other?",
    picture: bees, says: "They dance! The wiggle tells the others where the flowers are.", pose: "magnify", side: "right",
    story: voiced("bees", [
      { kid: "How do bees talk to each other?" },
      { gizmo: "They dance! It’s called the waggle dance.", pose: "magnify" },
      { gizmo: "The wiggle tells the others where the flowers are: which way to fly, and how far.", pose: "point", picture: bees2 },
      { kid: "Do bees ever get lost?" },
      { gizmo: "Hardly ever. They use the sun like a compass, even on cloudy days.", pose: "lookout", picture: bees3 },
      { gizmo: "One bee makes about a twelfth of a teaspoon of honey in its whole life. So every jar is a team project.", pose: "funfact", picture: bees4 },
      { gizmo: "Want to try the waggle dance? I’ll be the flower.", pose: "stand" },
    ]),
    background: "#ffd23f", accent: "#f9027b", text: "#17130f", tint: "#ffe78f", header: "paper" },
  { word: "Explore", question: "How do people climb Everest?",
    picture: everest, says: "Climbers wait here for weeks, so their bodies get used to the thin air.", pose: "lookout", side: "left",
    story: voiced("everest", [
      { kid: "How do people climb Everest?" },
      { gizmo: "Very slowly! It’s the tallest mountain on Earth.", pose: "lookout" },
      { gizmo: "Climbers wait here for weeks, so their bodies get used to the thin air.", pose: "point", picture: everest2 },
      { kid: "Why is the air thin up there?" },
      { gizmo: "The higher you go, the less air there is above you. Every breath has less oxygen in it.", pose: "point", picture: everest3 },
      { gizmo: "So most climbers carry oxygen tanks on their backs, a bit like divers do.", pose: "funfact", picture: everest4 },
      { gizmo: "What’s the tallest thing you’ve ever climbed?", pose: "stand" },
    ]),
    background: "#7a4dff", accent: "#fdf802", text: "#fff", tint: "#b39cff", header: "sky" },
  { word: "Invent", question: "How did the first airplane fly?",
    picture: firstAirplane, says: "They crashed lots of times, and kept fixing it until it flew!", pose: "proud", side: "right",
    story: voiced("first-airplane", [
      { kid: "How did the first airplane fly?" },
      { gizmo: "Two brothers, Wilbur and Orville Wright, built it in their bicycle shop.", pose: "proud" },
      { gizmo: "Their first flight, in 1903, lasted twelve seconds. Shorter than brushing your teeth!", pose: "funfact" },
      { kid: "Did they ever crash?" },
      { gizmo: "Lots of times! And they kept fixing it until it flew.", pose: "oops", picture: firstAirplane2 },
      { gizmo: "They even built their own wind tunnel to test which wings worked best.", pose: "point", picture: firstAirplane3 },
      { gizmo: "If you could invent anything, what would it be?", pose: "stand" },
    ]),
    background: "#ff5a36", accent: "#fdf802", text: "#fff", tint: "#ff9c85", header: "sky" },
];

/** How long each story stays in front before the fan turns on its own (ms): long enough to read
 * Gizmo's line and the kid's question, with the turn itself (1.1s, home-stills.css) unhurried. */
// (here: a beat after the front card's first wobble, home-stills.css stills-wobble, 1.2s in and
// about 1.1s long, so each card wobbles once and the fan turns on; the site waited 9s, two wobbles)
const TURN_EVERY = 3000;
/** (stopAt) How long its story's card is up before it opens (ms). */
const OPEN_AFTER = 2600;

/**
 * Section 3: "Stories that make your kid ___", Nex Playground style. A fan of Gizmo's pictures turns,
 * and with each one the big word and the colour of the whole section change. It turns on its own every
 * TURN_EVERY while it's on screen, and by hand: the arrows, the keyboard's, a swipe, or a click on a
 * card beside the front one (any of which starts the wait over). The front card gives a little wobble
 * now and then to say it opens: a click plays its story out (home-reel.tsx), and the fan waits meanwhile.
 */
export function HomeStills({ start = 0, stopAt }: {
  /** The story in front to begin with. */
  start?: number;
  /** (The portfolio) Left alone, the fan turns on its own until this story, then opens it and plays
   * it out; when it ends, the fan rests on it. Any click or key hands it over: from then on it's
   * the site's own fan. */
  stopAt?: number;
} = {}) {
  const [current, setCurrent] = useState(start);
  /** auto: turning to stopAt by itself; rest: played it, now still; free: someone's using it. */
  const [mode, setMode] = useState<"auto" | "rest" | "free">(stopAt === undefined ? "free" : "auto");
  const handOver = () => { if (mode !== "free") setMode("free"); };
  const still = STILLS[current];
  /** Where a touch on the cards began (px), to tell a swipe. */
  const swipeFrom = useRef<number | null>(null);
  const section = useRef<HTMLElement>(null);
  const [onScreen, setOnScreen] = useState(false);
  /** The story playing out over the page, if one is open. */
  const [watching, setWatching] = useState(false);
  /** Gizmo's voice in the stories turned off (home-reel.tsx's sound button), kept from one story to the next. */
  const [muted, setMuted] = useState(false);

  // Turns only while a good part of it is on screen: nobody misses a story scrolled past.
  useEffect(() => {
    const element = section.current;
    if (!element) return;
    const watch = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { threshold: 0.5 });
    watch.observe(element);
    return () => watch.disconnect();
  }, []);

  // The next story after a while; every turn (by hand too) starts the wait over. Not for anyone
  // who has asked for less motion.
  useEffect(() => {
    if (!onScreen || watching || mode === "rest" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // On its own, at the story it stops on: a moment to take the card in, then it opens and plays.
    if (mode === "auto" && current === stopAt) {
      const open = window.setTimeout(() => setWatching(true), OPEN_AFTER);
      return () => window.clearTimeout(open);
    }
    const next = window.setTimeout(() => setCurrent((index) => (index + 1) % STILLS.length), TURN_EVERY);
    return () => window.clearTimeout(next);
  }, [current, onScreen, watching, mode, stopAt]);

  // A card the fan turned out from under the pointer isn't held any more.
  useEffect(() => {
    section.current?.querySelectorAll<HTMLElement>(".home-still[data-held]").forEach(card => {
      if (card.dataset.place !== "0") delete card.dataset.held;
    });
  }, [current]);

  // The header picks its colours on scroll (home-header.tsx); nudge it when ours change under it.
  useEffect(() => { window.dispatchEvent(new Event("scroll")); }, [current]);

  const turn = (step: number) => setCurrent((index) => (index + step + STILLS.length) % STILLS.length);
  /** Opens the front story, waking its sound in this very tap: phones won't start it any later. */
  const watch = () => {
    wakeStoryAudio();
    setWatching(true);
  };

  return (
    <section
      ref={section}
      className="home-stills"
      data-header={still.header}
      data-watching={watching || undefined}
      style={{ "--stills-bg": still.background, "--stills-accent": still.accent, "--stills-text": still.text } as CSSProperties}
      aria-roledescription="carousel"
      // anything done to it, in the fan or the open story, hands it over (React's events come up
      // through the story's dialog too)
      onPointerDownCapture={handOver}
      onKeyDownCapture={handOver}
      aria-label="Stories Gizmo told"
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") turn(1);
        if (event.key === "ArrowLeft") turn(-1);
      }}
    >
      <p className="home-stills-lead">Stories that make your kid</p>
      {/* The word's edges boil like "curious" in section 2 (curious-word.tsx) and the GIZMO name. */}
      <svg className="home-stills-filter" aria-hidden="true">
        <filter id="stills-boil" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="1">
            <animate attributeName="seed" values="1;2;3;4" dur="0.5s" calcMode="discrete" repeatCount="indefinite" />
          </feTurbulence>
          <feDisplacementMap in="SourceGraphic" scale="4" />
        </filter>
        {/* Gizmo's caption: blurs the lines' boxes into each other, then sharpens the edge back up. */}
        <filter id="stills-goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
          <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -11" />
        </filter>
      </svg>
      <h2 className="home-stills-word" key={still.question + "-word"}>{still.word}</h2>

      <div className="home-stills-fan">
        <button type="button" className="home-stills-arrow" data-side="left" aria-label="Previous story" onClick={() => turn(-1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12 11.5 3.5v4.5h8.5q2 0 2 2v4q0 2-2 2h-8.5v4.5z" /></svg>
        </button>
        <div
          className="home-stills-cards"
          onTouchStart={(event) => { swipeFrom.current = event.touches[0].clientX; }}
          onTouchEnd={(event) => {
            // A sideways swipe turns the fan: left for the next story, right for the one before.
            const from = swipeFrom.current;
            swipeFrom.current = null;
            if (from === null) return;
            const moved = event.changedTouches[0].clientX - from;
            if (Math.abs(moved) > 40) turn(moved < 0 ? 1 : -1);
          }}
        >
          {STILLS.map((item, index) => {
            // Where it sits in the fan: 0 in front, ±1 and ±2 either side, the rest tucked behind.
            let place = index - current;
            if (place > STILLS.length / 2) place -= STILLS.length;
            if (place < -STILLS.length / 2) place += STILLS.length;
            return (
              <div
                key={item.question}
                className="home-still"
                data-place={Math.abs(place) > 2 ? "away" : place}
                aria-hidden={place !== 0}
                // The front card opens its story (its wobble says it does); the others turn the fan to them.
                onClick={() => (place === 0 ? watch() : turn(place))}
                {...(place === 0 && {
                  onPointerEnter: (event: PointerEvent<HTMLDivElement>) => hold(event.currentTarget, true),
                  onPointerLeave: (event: PointerEvent<HTMLDivElement>) => hold(event.currentTarget, false),
                  role: "button", tabIndex: 0, "aria-label": `See how Gizmo tells it: ${item.question}`,
                  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
                    if (event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    watch();
                  },
                })}
              >
                {place === 0 && <Presenter pose={item.pose} side={item.side} />}
                {place === 0 && (
                  <p className="home-stills-says">
                    {/* One soft shape around all its lines (the goo filter melts each line's box into
                        the next), with the words laid over it. */}
                    <span className="home-stills-says-blob" aria-hidden="true"><span>{item.says}</span></span>
                    <span className="home-stills-says-words"><span>{item.says}</span></span>
                  </p>
                )}
                {item.picture ? (
                  <Image className="home-still-picture" src={item.picture} alt="" sizes="(max-width: 640px) 72vw, 44vw" />
                ) : (
                  <div className="home-still-picture home-still-placeholder" style={{ background: item.tint }}>
                    <span>Screenshot {index + 1}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <button type="button" className="home-stills-arrow" data-side="right" aria-label="Next story" onClick={() => turn(1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12 11.5 3.5v4.5h8.5q2 0 2 2v4q0 2-2 2h-8.5v4.5z" /></svg>
        </button>
      </div>
      {watching && <HomeReel
        key={current} reel={still} onClose={() => setWatching(false)}
        // played out on its own: it closes, and the fan rests on it
        onNext={() => (mode === "free" ? turn(1) : (setWatching(false), setMode("rest")))} onPrevious={() => turn(-1)}
        muted={muted} onMute={setMuted}
      />}

      <div className="home-stills-caption" key={still.question} aria-live="polite">
        {/* The kid asking out loud: a speech bubble pointing up at the story it led to. */}
        <h3>
          <svg className="home-stills-voice" viewBox="0 0 20 16" aria-hidden="true">
            <path d="M2 6v4M6 3v10M10 1v14M14 4v8M18 6.5v3" />
          </svg>
          Gizmo, {still.question.charAt(0).toLowerCase() + still.question.slice(1)}
        </h3>
      </div>
    </section>
  );
}

/** How the front card settles under the pointer and lets go again (ms). */
const HOLD_MS = 450;

/**
 * The front card held still under the pointer, or let go. A wobble switched off mid-swing would snap
 * straight (no CSS transition starts from an animation's value), so this eases from wherever the
 * wobble is right now to held (home-stills.css [data-held]), and back to rest before the wobble resumes.
 */
function hold(card: HTMLElement, held: boolean) {
  if (held === "held" in card.dataset) return;
  const now = getComputedStyle(card);
  const from = { rotate: now.rotate === "none" ? "0deg" : now.rotate, scale: now.scale === "none" ? "1" : now.scale };
  if (held) card.dataset.held = "";
  else delete card.dataset.held;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  card.animate([from, { rotate: "0deg", scale: held ? "1.025" : "1" }], {
    duration: HOLD_MS, easing: "cubic-bezier(0.3, 0, 0.2, 1)",
  });
}

/**
 * Gizmo inside the picture in front, the way he is in a story (app/story-app.tsx LivePresenter): the
 * app's live drawing of him, standing on his side of the picture in the scene's pose from the start.
 */
function Presenter({ pose, side }: { pose: string; side: "left" | "right" }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const p = new Puppet(element, "presenter");
    p.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    p.blinks = false;
    p.run();
    p.measure();
    p.set(pose, p.spot(side));
    p.face(side === "left" ? 1 : -1, true);
    p.onFrame = () => { element.dataset.on = ""; };
    // Drawn only while on screen: two live drawings animating off screen slowed phones' scrolling.
    const watch = new IntersectionObserver(([entry]) => (entry.isIntersecting ? p.run() : p.stop()));
    watch.observe(element);
    return () => { watch.disconnect(); p.stop(); };
  }, [pose, side]);
  return <canvas ref={canvas} className="home-stills-puppet" aria-hidden="true" />;
}
