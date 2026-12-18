import { useSearchParams } from "react-router-dom";
import LiveZoom from "../components/live/LiveZoom";
import LiveReel from "../components/live/LiveReel";
import { liveProjects } from "../data/liveProjects";

// Backup of the Zoom design for the Live page. It shows by default here;
// /live?v=reel shows the Reel design that is live on main, for comparison.
const designs = { zoom: LiveZoom, reel: LiveReel };

export default function Live() {
    const [params] = useSearchParams();
    const Design = designs[params.get("v")] ?? LiveZoom;
    return <Design projects={liveProjects} />;
}
