import { GizmoParade } from "./gizmo-parade";
import "./home-mission.css";

/**
 * Section 5, the home page's ending: a line-up of Gizmos in all his poses, and under it why Gizmo
 * exists, with a hint of where he's going (a generation whose agency and ambition grow up with them).
 */
export function HomeMission() {
  return (
    <section className="home-mission" data-header="sky" aria-labelledby="home-mission-title">
      <h2 id="home-mission-title" className="sr-only">Why Gizmo exists</h2>
      {/* The words as wide as the line-up above them, justified to its edges. */}
      <div className="home-mission-inner">
        <GizmoParade />
        <p className="home-mission-copy">
          Kids are born curious, bold and full of big ideas. Too much of today’s technology trains that out of
          them, one feed at a time, and now with AI that does their thinking for them. We’re building Gizmo to do
          the opposite: to keep them asking, dreaming and making, so their agency and ambition grow up with them.
        </p>
      </div>
    </section>
  );
}
