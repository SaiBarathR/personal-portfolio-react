import LiveReel from "../components/live/LiveReel";
import { liveProjects } from "../data/liveProjects";

export default function Live() {
    return <LiveReel projects={liveProjects} />;
}
