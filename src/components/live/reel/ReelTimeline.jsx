import { useRef } from "react";
import { pad } from "../liveUtils";

// The whole reel on one line: a number per project, a tick per frame and a
// playhead that follows the scroll. Click a number to jump, or drag the ticks
// to scrub. Every project gets the same length here, however long its scene is.

const pad3 = (n) => String(n).padStart(3, "0");

export default function ReelTimeline({ reel, layout, active, onScene, onScrub, compact = false, dense = false, className = "" }) {
    const { scenes, frames } = reel;
    const n = scenes.length;
    const scene = frames[active].scene;
    const dragging = useRef(false);

    const at = (e) => {
        const box = e.currentTarget.getBoundingClientRect();
        return box.width ? (e.clientX - box.left) / box.width : 0;
    };
    const onDown = (e) => {
        if (e.button) return;
        dragging.current = true;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        onScrub(at(e), false);
    };
    const onMove = (e) => {
        if (dragging.current) onScrub(at(e), false);
    };
    const onUp = (e) => {
        if (!dragging.current) return;
        dragging.current = false;
        onScrub(at(e), true);
    };

    return (
        <nav aria-label="Projects on the reel" className={"select-none " + (dense ? "flex items-end gap-6 " : "") + className}>
            <div className={dense ? "flex-1 min-w-0" : ""}>
            <ol className="grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
                {scenes.map((s, i) => {
                    const on = i === scene;
                    return (
                        <li key={s.project.id} className="min-w-0">
                            <button
                                type="button"
                                onClick={() => onScene(i)}
                                aria-current={on ? "true" : undefined}
                                aria-label={`${pad(i + 1)} ${s.project.name}`}
                                title={s.project.name}
                                className={
                                    "text-btn block w-full text-left font-NeueMontrealMono tabular-nums whitespace-nowrap " +
                                    (compact ? "text-[10px] tracking-[0.04em] pb-1.5 " : "text-xs tracking-[0.14em] pb-2 ") +
                                    (on ? "opacity-100" : "opacity-35")
                                }
                            >
                                {!compact && (
                                    <span className={"inline-block mr-1 transition-opacity duration-300 " + (on ? "opacity-100" : "opacity-0")}>
                                        ■
                                    </span>
                                )}
                                {pad(i + 1)}
                            </button>
                        </li>
                    );
                })}
            </ol>

            {/* Ticks and playhead. Pointer only: the numbers above are the keyboard path. */}
            <div
                aria-hidden="true"
                className="relative h-4 cursor-ew-resize touch-none"
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
            >
                <span className="absolute inset-x-0 top-0 border-t border-black/15 dark:border-white/15" />
                {frames.map((f) => {
                    const step = layout.steps[f.scene] || 1;
                    const t = (f.scene + (layout.boxes[f.index].x - layout.spans[f.scene].x) / step) / n;
                    const on = f.index === active;
                    return (
                        <span
                            key={f.index}
                            className={
                                "absolute top-0 w-px bg-current transition-opacity duration-300 " +
                                (f.k === 0 ? "h-[9px] " : "h-[5px] ") +
                                (on ? "opacity-100" : f.scene === scene ? "opacity-60" : "opacity-30")
                            }
                            style={{ left: `${t * 100}%` }}
                        />
                    );
                })}
                <span
                    className="absolute top-0 h-full w-px bg-current"
                    style={{ left: "calc(var(--reel-progress, 0) * 100%)" }}
                />
            </div>
            </div>

            {/* Where the gate is: project, frame of frames. */}
            <p
                className={
                    "flex items-baseline justify-between gap-4 font-NeueMontrealMono text-[11px] tracking-[0.08em] " +
                    (dense ? "shrink-0 leading-none" : "mt-1.5")
                }
                aria-live="polite"
            >
                {!dense && <span className="min-w-0 truncate uppercase opacity-60">{scenes[scene].project.name}</span>}
                <span className="shrink-0 tabular-nums">
                    {pad3(active + 1)}
                    <span className="opacity-50"> / {pad3(frames.length)}</span>
                </span>
            </p>
        </nav>
    );
}
