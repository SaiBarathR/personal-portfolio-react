import { useSearchParams } from "react-router-dom";
import LiveChapters from "../components/live/LiveChapters";
import LiveReel from "../components/live/LiveReel";
import { liveProjects } from "../data/liveProjects";

// Backup of the Chapters design for the Live page. It shows by default here;
// /live?v=reel shows the Reel design that is live on main, for comparison.
const designs = { chapters: LiveChapters, reel: LiveReel };

export default function Live() {
    const [params] = useSearchParams();
    const Design = designs[params.get("v")] ?? LiveChapters;
    return <Design projects={liveProjects} />;
}
