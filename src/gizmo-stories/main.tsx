// Two sections of Gizmo's old homepage (gizmo.oddware.xyz, before it became Oddbox Kids), on a
// page of their own for the portfolio's Gizmo page to show in frames (work-page.js), one per frame:
// - (default) "Stories that make your kid ___": left alone it starts on Discover and turns, then
//   stops on the ocean story and plays it out; a click hands it over, and it's the site's own fan.
// - ?show=mission: the ending, a line-up of Gizmos on black and why Gizmo exists.
import { createRoot } from "react-dom/client";
import "@fontsource/newsreader/500.css";
import "./page.css";
import { HomeMission } from "./home-mission";
import { HomeStills } from "./home-stills";

const mission = new URLSearchParams(location.search).get("show") === "mission";
createRoot(document.getElementById("root")!).render(mission ? <HomeMission /> : <HomeStills start={2} stopAt={1} />);
