// Camera maths for the Live contact sheet.
//
// The sheet is one plane with a top-left transform origin. A camera
// { x, y, s } puts the plane point q at  x + s·q  (measured from where the
// plane sits when nothing is zoomed). Everything here is plain numbers, so a
// flight can be cut short and a new one started from wherever the camera is.

export const IDENTITY = Object.freeze({ x: 0, y: 0, s: 1 });

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** The camera that lays the plane rect `cell` exactly over the screen rect `stage`. */
export function cameraFor(cell, stage, origin) {
    const s = stage.w / cell.w;
    return { x: stage.x - origin.x - s * cell.x, y: stage.y - origin.y - s * cell.y, s };
}

/**
 * A path between two cameras, as a function of t in 0…1.
 *
 * Different scales: a zoom about the one point that stays still, with the
 * scale growing geometrically so the speed feels even.
 * Same scale: a pan. `dipTo` pulls the camera back to that scale on the way,
 * so a trip to another project shows the sheet passing underneath.
 */
export function flightPath(from, to, { anchor, dipTo = 0 }) {
    const ratio = Math.max(from.s, to.s) / Math.min(from.s, to.s);
    if (ratio > 1.2) {
        const k = Math.log(to.s / from.s);
        return (t) => {
            const s = from.s * Math.exp(k * t);
            const u = (s - from.s) / (to.s - from.s);
            return { x: lerp(from.x, to.x, u), y: lerp(from.y, to.y, u), s };
        };
    }

    // The plane point under the anchor, before and after.
    const a = { x: (anchor.x - from.x) / from.s, y: (anchor.y - from.y) / from.s };
    const b = { x: (anchor.x - to.x) / to.s, y: (anchor.y - to.y) / to.s };
    const depth = dipTo > 0 ? clamp(1 - dipTo / Math.min(from.s, to.s), 0, 0.95) : 0;
    return (t) => {
        const s = lerp(from.s, to.s, t) * (1 - depth * Math.sin(Math.PI * t));
        return { x: anchor.x - s * lerp(a.x, b.x, t), y: anchor.y - s * lerp(a.y, b.y, t), s };
    };
}

/** How far to pull back when hopping `distance` plane pixels, so both ends are in view. */
export function dipFor(distance, zoom, viewMin) {
    return clamp((0.5 * viewMin) / Math.max(distance, 1), 1.1, zoom * 0.34);
}

/** The sheet fades as the camera closes in: solid when far, gone when zoomed. */
export function sheetOpacity(s, zoom) {
    if (!zoom || zoom < 1.5) return 1;
    const lo = Math.log(1.25);
    const hi = Math.log(zoom * 0.8);
    const x = clamp((Math.log(Math.max(s, 0.01)) - lo) / (hi - lo), 0, 1);
    return 1 - x * x * (3 - 2 * x);
}
