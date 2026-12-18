// Geometry for the Live reel: which frames exist, how wide each one is at a
// given strip height, and where every frame and scene sits along the strip.

// Natural pixel sizes of the media in public/live, so the strip can be laid
// out before anything has loaded. Anything missing falls back to 16:10 and is
// corrected once the file reports its real size.
const SIZES = {
    helprr: { video: "1600x1006", phone: "600x1306", "*": "2000x1286" },
    "redis-console": { video: "1600x900", "audit-log": "1600x1000", "*": "1440x900" },
    wizzzee: { video: "1280x720", treemap: "2000x857", "*": "2000x1214" },
    glint: { "settings-appearance": "1520x1176", "settings-general": "1520x1176", "*": "1280x720" },
    mirage: { studio: "1400x1012", "keep-awake": "1880x1360", "*": "1280x720" },
    "drag-timer": { "*": "1280x720" },
    "port-watch": { video: "1600x900", "welcome-guide": "2000x1333", "*": "2000x1267" },
    "manga-harbor": { video: "1440x900", "*": "2000x1250" },
    "audio-wave": { video: "1440x900", players: "1912x1108" },
};

export const DEFAULT_RATIO = 16 / 10;

/** Width / height of a media item, or undefined when it is not in the table. */
export function knownRatio(src) {
    const match = /^\/live\/([^/]+)\/([^/.]+)\.\w+$/.exec(src);
    if (!match) return undefined;
    const size = SIZES[match[1]]?.[match[2]] ?? SIZES[match[1]]?.["*"];
    if (!size) return undefined;
    const [w, h] = size.split("x").map(Number);
    return w / h;
}

/** Flattens the projects into one run of frames, grouped into scenes. */
export function buildReel(projects) {
    const frames = [];
    const scenes = [];
    projects.forEach((project, scene) => {
        const first = frames.length;
        project.media.forEach((item, k) => {
            frames.push({ index: frames.length, scene, k, item, project });
        });
        scenes.push({ project, first, count: project.media.length });
    });
    return { frames, scenes };
}

/**
 * Lays the reel out for a strip of height H.
 * Returns a box per frame, a span per scene, the length of the strip and, for
 * the timeline, how much scroll one scene stands for.
 */
export function layoutReel(reel, { H, maxW, gap, sceneGap, room }, ratioOf) {
    const boxes = [];
    const spans = [];
    let x = 0;
    reel.scenes.forEach((scene, s) => {
        const start = x;
        for (let k = 0; k < scene.count; k++) {
            const ratio = ratioOf(reel.frames[scene.first + k].item);
            let w = H * ratio;
            let h = H;
            if (w > maxW) {
                w = maxW;
                h = w / ratio;
            }
            w = Math.max(1, Math.round(w));
            boxes.push({ x, w, h: Math.max(1, Math.round(h)) });
            x += w + (k < scene.count - 1 ? gap : 0);
        }
        const last = boxes[boxes.length - 1];
        const isLast = s === reel.scenes.length - 1;
        // Room after the very last frame, so it can reach the gate too.
        const end = isLast ? Math.max(x, last.x + room) : x;
        spans.push({ x: start, w: end - start });
        x = end + (isLast ? 0 : sceneGap);
    });
    const steps = spans.map((span, s) => (s < spans.length - 1 ? spans[s + 1].x - span.x : span.w));
    return { boxes, spans, steps, total: x, max: boxes.length ? boxes[boxes.length - 1].x : 0 };
}

/** Index of the frame whose resting place is closest to scroll offset x. */
export function frameAt(boxes, x) {
    let best = 0;
    let distance = Infinity;
    for (let i = 0; i < boxes.length; i++) {
        const d = Math.abs(boxes[i].x - x);
        if (d < distance) {
            distance = d;
            best = i;
        }
    }
    return best;
}

/**
 * Which slate shows at scroll offset x: scene `scene`, and how far (0..1) the
 * strip has moved from its last frame towards the first frame of the next.
 */
export function sceneAt(reel, { boxes }, x) {
    let s = 0;
    while (s < reel.scenes.length - 1 && x >= boxes[reel.scenes[s + 1].first].x) s++;
    if (s === reel.scenes.length - 1) return { scene: s, leaving: 0 };
    const from = boxes[reel.scenes[s + 1].first - 1].x;
    const to = boxes[reel.scenes[s + 1].first].x;
    return { scene: s, leaving: Math.max(0, Math.min(1, (x - from) / (to - from))) };
}

/** Scroll offset → 0..1 along the timeline, where every scene is equally long. */
export function progressAt({ spans, steps }, x) {
    let s = 0;
    while (s < spans.length - 1 && x >= spans[s + 1].x) s++;
    const inside = steps[s] ? (x - spans[s].x) / steps[s] : 0;
    return (s + Math.max(0, Math.min(1, inside))) / spans.length;
}

/** The reverse of progressAt. */
export function offsetAt({ spans, steps, max }, t) {
    const n = spans.length;
    const scaled = Math.max(0, Math.min(0.9999, t)) * n;
    const s = Math.floor(scaled);
    return Math.max(0, Math.min(max, spans[s].x + (scaled - s) * steps[s]));
}
