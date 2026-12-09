import Image, { type StaticImageData } from "./image";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Puppet } from "./app/rig/puppet";
import { Sky, useMinute } from "./app/sky-view";
import "./app/sky.css";
import "./home-reel.css";

/**
 * One beat of a story: the kid saying something out loud, or Gizmo answering in one of his poses
 * (app/rig/model.ts). A Gizmo line can bring in a new `picture` as he says it, and has his recorded
 * `voice` (a path under /stories/). The kid's lines are text only.
 */
export type Beat =
  | { kid: string }
  | { gizmo: string; pose: string; picture?: StaticImageData; voice?: string };

export type Reel = {
  question: string; picture?: StaticImageData; side: "left" | "right";
  story: Beat[]; background: string; accent: string; text: string;
};

/** What plays: the kid's lines and Gizmo's, with his little think between a question and its answer.
 * `shot` is which picture is up: none (-1) while the kid first asks (his home sky shows, as in the app),
 * the card's (0) from his first line. */
type Step = { kind: "kid" | "think" | "gizmo"; text: string; pose: string; ms: number; shot: number; voice?: string };

/** He thinks this long before he answers (ms): about as long as he does in the app. */
const THINK_MS = 1300;
/** A breath after his voice stops before the next line (ms). */
const AFTER_VOICE_MS = 450;
/** After his last line, this long before the next story begins (ms). */
const NEXT_STORY_MS = 1600;

/** How each new picture comes in, and the camera's slow move over each, as in a story in the app
 * (app/story.css st-in-*, st-camera). */
const ENTRANCES = ["dissolve", "zoom"] as const;
const MOVES = ["push-in", "pan-left", "rise", "pan-right", "pull-out"] as const;

/** Long enough to read a line out loud, unhurried: a short one still stays a moment (ms). How long a
 * line of his lasts when his voice can't play. */
function readMs(text: string): number {
  return Math.max(2400, 900 + text.split(/\s+/).length * 330);
}

function stepsOf(story: Beat[]): Step[] {
  const steps: Step[] = [];
  let asked = false;
  // Nothing is drawn until he answers: the kid asks over his home sky, as in the app.
  let shot = -1;
  for (const beat of story) {
    if ("kid" in beat) {
      steps.push({ kind: "kid", text: beat.kid, pose: "stand", ms: readMs(beat.kid), shot });
      asked = true;
      continue;
    }
    if (asked) steps.push({ kind: "think", text: "", pose: "think", ms: THINK_MS, shot });
    if (shot < 0) shot = 0;
    else if (beat.picture) shot += 1;
    steps.push({ kind: "gizmo", text: beat.gizmo, pose: beat.pose, ms: readMs(beat.gizmo), shot, voice: beat.voice });
    asked = false;
  }
  return steps;
}

let storyContext: AudioContext | null = null;

/**
 * The page's one audio context for the stories, woken inside the tap that opens one. Phones only let
 * sound start in a tap: a context made later (in an effect, or when the next story opens by itself)
 * stays asleep. On iPhone it's also put on plain playback, so the ringer switch doesn't silence him.
 */
export function wakeStoryAudio(): AudioContext | null {
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session && session.type !== "playback") session.type = "playback";
  } catch { /* older Safari */ }
  try {
    if (!storyContext || storyContext.state === "closed") storyContext = new AudioContext();
  } catch {
    return null; // No Web Audio: stories play in his words alone.
  }
  if (storyContext.state !== "running") void storyContext.resume().catch(() => undefined);
  return storyContext;
}

/**
 * His voice in a story: every line fetched and decoded as the story opens, each played through a meter
 * so his mouth follows how loud he really is (as app/voice.ts does), then a volume the sound button
 * turns to nothing. Closing the story silences it and lets go of its sound; the context stays awake for the next.
 */
class StoryVoice {
  private readonly context: AudioContext;
  private readonly volume: GainNode;
  private readonly meter: AnalyserNode;
  private readonly samples: Float32Array<ArrayBuffer>;
  private readonly ready = new Map<string, AudioBuffer>();
  private playing: AudioBufferSourceNode | null = null;

  constructor(context: AudioContext, paths: string[], muted: boolean) {
    this.context = context;
    this.volume = context.createGain();
    this.meter = context.createAnalyser();
    this.meter.fftSize = 512;
    this.samples = new Float32Array(this.meter.fftSize);
    this.meter.connect(this.volume);
    this.volume.connect(this.context.destination);
    this.volume.gain.value = muted ? 0 : 1;
    for (const path of paths) {
      fetch(path)
        .then(response => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status)))))
        .then(data => this.context.decodeAudioData(data))
        .then(buffer => { this.ready.set(path, buffer); })
        .catch(() => { /* That line is read without his voice. */ });
    }
  }

  /** Says a line now, if its voice has arrived: how long it lasts (ms), or null to go by reading time. */
  say(path: string | undefined): number | null {
    this.hush();
    const buffer = path ? this.ready.get(path) : undefined;
    if (!buffer) return null;
    // Already awake from the tap that opened a story (wakeStoryAudio); this only catches it dozing.
    if (this.context.state !== "running") void this.context.resume().catch(() => undefined);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.meter);
    source.onended = () => { if (this.playing === source) this.playing = null; };
    source.start();
    this.playing = source;
    return buffer.duration * 1000;
  }

  hush() {
    const source = this.playing;
    this.playing = null;
    if (!source) return;
    source.onended = null;
    try { source.stop(); } catch { /* already over */ }
  }

  /** 0–1 loudness of what he's saying now. Measured before the volume, so with the sound off his mouth still moves. */
  level(): number {
    if (!this.playing) return 0;
    this.meter.getFloatTimeDomainData(this.samples);
    let sum = 0;
    for (const sample of this.samples) sum += sample * sample;
    return Math.min(1, Math.sqrt(sum / this.samples.length) * 4);
  }

  mute(muted: boolean) {
    this.volume.gain.setTargetAtTime(muted ? 0 : 1, this.context.currentTime, 0.02);
  }

  close() {
    this.hush();
    this.volume.disconnect();
  }
}

/**
 * Section 3's stories played out (home-stills.tsx): a card opened up big, with the kid asking out loud,
 * Gizmo thinking, then answering line by line in his poses and his own voice while the pictures change,
 * and the kid butting in to steer him, the way a story goes in the app. No player's buttons or progress
 * bar: it should feel like Gizmo telling it, not a video; the one control is a small sound on/off. It
 * opens over the page, closes with the ✕, Escape or a click outside, and after a short pause goes on to
 * the next story by itself.
 */
export function HomeReel({ reel, onClose, onNext, onPrevious, muted, onMute }: {
  reel: Reel; onClose: () => void; onNext: () => void; onPrevious: () => void;
  muted: boolean; onMute: (muted: boolean) => void;
}) {
  const steps = useMemo(() => stepsOf(reel.story), [reel.story]);
  const pictures = useMemo(
    () => [reel.picture, ...reel.story.flatMap(beat => ("gizmo" in beat && beat.picture ? [beat.picture] : []))],
    [reel.picture, reel.story],
  );
  const [at, setAt] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const puppet = useRef<Puppet | null>(null);
  const voice = useRef<StoryVoice | null>(null);
  /** He has a line, and whether he's saying it in his voice (else his mouth keeps time on its own). */
  const talking = useRef<"voice" | "words" | null>(null);
  const firstMuted = useRef(muted);
  /** His home sky, as the app shows it before a picture: the visitor's own time of day (no weather here). */
  const minute = useMinute();
  // The story only ever opens after a click, in the browser, so this can be read at once.
  const [reducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const toNext = useRef(onNext);
  /** Where a touch on the story began (px), to tell a swipe. */
  const swipeFrom = useRef<number | null>(null);
  useEffect(() => { toNext.current = onNext; }, [onNext]);
  const done = at >= steps.length;
  const step = steps[at];
  const shot = step?.shot ?? steps[steps.length - 1]?.shot ?? 0;
  // The kid's last line stays up, quieter, while Gizmo answers it.
  const asked = [...steps.slice(0, Math.min(at, steps.length - 1) + 1)].reverse().find(item => item.kind === "kid");

  // Over everything (the browser's top layer), with the page behind held still.
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    // Focus on the story itself, not its first button: no ring on the sound icon until someone tabs to it.
    element.focus();
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    return () => { root.style.overflow = overflow; element.close(); };
  }, []);

  // His voice for every line, fetched as the story opens; silenced the moment it closes.
  useEffect(() => {
    // Woken already by the tap that opened it; for a story that came on by itself, this finds it awake.
    const context = wakeStoryAudio();
    if (!context) return; // No Web Audio: the story plays in his words alone.
    const story = new StoryVoice(context, steps.flatMap(item => (item.voice ? [item.voice] : [])), firstMuted.current);
    voice.current = story;
    return () => { story.close(); voice.current = null; };
  }, [steps]);

  useEffect(() => { voice.current?.mute(muted); }, [muted]);

  // Gizmo, drawn live as in a story (home-stills.tsx Presenter), his mouth going with his voice.
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const p = new Puppet(element, "presenter");
    p.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    p.run();
    p.measure();
    // At home, before his first picture: in the middle of his hill, facing the way he always does there.
    // In the pictures he faces into each from his side (walkTo below), as in the app.
    p.set("stand", (p.spot("left") + p.spot("right")) / 2);
    p.face(1, true);
    p.voice = () => {
      if (talking.current === "voice") return voice.current?.level() ?? 0;
      if (talking.current !== "words") return 0;
      // No voice to follow: a rise and fall like talking keeps his mouth and nods in time with the words.
      const t = performance.now() / 1000;
      return 0.3 + 0.45 * Math.abs(Math.sin(t * 9) * Math.sin(t * 3.7 + 1));
    };
    p.onFrame = () => { element.dataset.on = ""; };
    puppet.current = p;
    return () => { p.stop(); puppet.current = null; };
  }, [reel.side]);

  /** He's still in the middle of his hill, where the story starts. */
  const atHome = useRef(true);
  useEffect(() => {
    const p = puppet.current;
    if (!p) return;
    const pose = done ? "stand" : step.pose;
    if (atHome.current && shot >= 0) {
      // His first picture comes in: he walks over to his side of it, as he walks into a picture in the app.
      atHome.current = false;
      p.walkTo(p.spot(reel.side), pose, reel.side === "left" ? 1 : -1);
      return;
    }
    p.go(pose);
  }, [step, done, shot, reel.side]);

  // Each line plays: his voice for as long as it lasts (or, without it, the time it takes to read), then the next.
  useEffect(() => {
    if (done) {
      talking.current = null;
      // Not a video's end screen: a short pause, then on to the next story.
      const next = window.setTimeout(() => toNext.current(), NEXT_STORY_MS);
      return () => window.clearTimeout(next);
    }
    let ms = step.ms;
    talking.current = null;
    if (step.kind === "gizmo") {
      const said = voice.current?.say(step.voice) ?? null;
      talking.current = said === null ? "words" : "voice";
      if (said !== null) ms = said + AFTER_VOICE_MS;
    }
    const next = window.setTimeout(() => setAt(index => index + 1), ms);
    return () => { window.clearTimeout(next); voice.current?.hush(); };
  }, [at, done, step]);

  return (
    <dialog
      ref={dialog}
      className="home-reel"
      tabIndex={-1}
      aria-label={`Gizmo, ${reel.question.charAt(0).toLowerCase() + reel.question.slice(1)}`}
      style={{ "--reel-bg": reel.background, "--reel-accent": reel.accent, "--reel-text": reel.text } as CSSProperties}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      // A click on the dark around the story closes it.
      onClick={(event) => {
        if (event.target === event.currentTarget || (event.target as HTMLElement).classList.contains("home-reel-row")) onClose();
      }}
      // Its own arrow keys go to the story before or after; none reach the fan behind it.
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "ArrowRight") onNext();
        if (event.key === "ArrowLeft") onPrevious();
      }}
      // On a phone, a sideways swipe: left for the next story, right for the one before (as on the fan).
      onTouchStart={(event) => { swipeFrom.current = event.touches[0].clientX; }}
      onTouchEnd={(event) => {
        const from = swipeFrom.current;
        swipeFrom.current = null;
        if (from === null) return;
        const moved = event.changedTouches[0].clientX - from;
        if (Math.abs(moved) > 50) (moved < 0 ? onNext : onPrevious)();
      }}
    >
      <div className="home-reel-row">
        {/* The fan's own arrows (home-stills.css), beside the story: to the one before or after. */}
        <button type="button" className="home-stills-arrow home-reel-arrow" data-side="left" aria-label="Previous story" onClick={onPrevious}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12 11.5 3.5v4.5h8.5q2 0 2 2v4q0 2-2 2h-8.5v4.5z" /></svg>
        </button>
        <div className="home-reel-box">
          <button
            type="button" className="home-reel-sound" aria-pressed={!muted}
            aria-label="Gizmo's voice" onClick={() => { wakeStoryAudio(); onMute(!muted); }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path className="home-reel-sound-body" d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
              {muted ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />}
            </svg>
          </button>
          <button type="button" className="home-reel-close" aria-label="Close the story" onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>

          <div className="home-reel-stage" data-done={done || undefined} data-home={shot < 0 || undefined} data-side={reel.side}>
            {/* Every picture is in from the start, so the next never pops in late. The one he's on comes in
                over the one before, and each has its own slow camera move. */}
            <Sky minute={minute} place={null} weather={null} still={reducedMotion} />
          <div className="home-reel-shots">
              {pictures.map((picture, index) => (
                <div
                  key={index}
                  className="home-reel-shot"
                  data-shot={index === shot ? "front" : index === shot - 1 ? "back" : undefined}
                  data-entrance={ENTRANCES[(index + 1) % ENTRANCES.length]}
                  style={{ "--reel-move": `reel-${MOVES[index % MOVES.length]}` } as CSSProperties}
                >
                  {picture ? (
                    <Image className="home-reel-picture" src={picture} alt="" loading="eager" sizes="(max-width: 640px) 100vw, 70vw" />
                  ) : (
                    <div className="home-reel-picture" style={{ background: reel.accent }} />
                  )}
                </div>
              ))}
            </div>
            <canvas ref={canvas} className="home-reel-puppet" aria-hidden="true" />

            {asked && !done && (
              <p className="home-reel-kid" data-now={step.kind === "kid" || undefined} key={asked.text}>
                {/* The sound wave's bars move while they're saying it: these are the words said out loud. */}
                <svg className="home-stills-voice home-reel-voice" viewBox="0 0 20 16" aria-hidden="true">
                  <path d="M2 6v4" /><path d="M6 3v10" /><path d="M10 1v14" /><path d="M14 4v8" /><path d="M18 6.5v3" />
                </svg>
                {asked.text}
              </p>
            )}

            {/* His line as in a story: one soft shape around all its lines, the words laid over it (home-stills.css). */}
            <div className="home-reel-line" aria-live="polite">
              {step?.kind === "gizmo" && (
                <p className="home-stills-says home-reel-says" key={at}>
                  <span className="home-stills-says-blob" aria-hidden="true"><span>{step.text}</span></span>
                  <span className="home-stills-says-words"><span>{step.text}</span></span>
                </p>
              )}
              {step?.kind === "think" && (
                <p className="home-reel-think" key={at}><span className="sr-only">Gizmo is thinking</span><i /><i /><i /></p>
              )}
            </div>

          </div>

        </div>
        <button type="button" className="home-stills-arrow home-reel-arrow" data-side="right" aria-label="Next story" onClick={onNext}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12 11.5 3.5v4.5h8.5q2 0 2 2v4q0 2-2 2h-8.5v4.5z" /></svg>
        </button>
      </div>
    </dialog>
  );
}
