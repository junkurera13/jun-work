import { useEffect, useRef } from "react";
import { Puppet } from "./app/rig/puppet";

/** The poses in the row, left to right, and which way each faces (1 right, -1 left). */
// (the portfolio's order: each happy, eyes-shut Gizmo (tada, proud, jump, clap) between two
// open-eyed ones, mirrored about the middle)
const PARADE: { pose: string; facing: 1 | -1 }[] = [
  { pose: "wave", facing: 1 },
  { pose: "tada", facing: 1 },
  { pose: "point", facing: 1 },
  { pose: "proud", facing: 1 },
  { pose: "think", facing: -1 },
  { pose: "shrug", facing: -1 },
  { pose: "jump", facing: -1 },
  { pose: "magnify", facing: 1 },
  { pose: "clap", facing: 1 },
  { pose: "lookout", facing: 1 },
];

/** One Gizmo in the row, drawn live by the app's rig (app/rig/puppet.ts), as in /lab. Only while on screen. */
function ParadeGizmo({ pose, facing }: { pose: string; facing: 1 | -1 }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const p = new Puppet(element, "presenter");
    p.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const { width, height } = p.measure();
    // In the middle of his canvas: his world is as wide as the canvas, and he stands at its centre.
    p.set(pose, (1560 * width) / height / 2 - 632);
    p.face(facing, true);
    const seen = new IntersectionObserver(([entry]) => (entry.isIntersecting ? p.run() : p.stop()));
    seen.observe(element);
    return () => {
      seen.disconnect();
      p.stop();
    };
  }, [pose, facing]);
  return <canvas ref={canvas} className="gizmo-parade-one" aria-hidden="true" />;
}

/** A row of Gizmos, each in a different pose, like a character line-up. */
export function GizmoParade() {
  return (
    <div className="gizmo-parade">
      {PARADE.map((gizmo) => (
        <ParadeGizmo key={gizmo.pose} pose={gizmo.pose} facing={gizmo.facing} />
      ))}
    </div>
  );
}
