import { useSearchParams } from "react-router-dom";
import LiveChannels from "../components/live/LiveChannels";
import LiveReel from "../components/live/LiveReel";
import { liveProjects } from "../data/liveProjects";

// Backup of the Channels design for the Live page. It shows by default here;
// /live?v=reel shows the Reel design that is live on main, for comparison.
const designs = { channels: LiveChannels, reel: LiveReel };

export default function Live() {
    const [params] = useSearchParams();
    const Design = designs[params.get("v")] ?? LiveChannels;
    return <Design projects={liveProjects} />;
}
