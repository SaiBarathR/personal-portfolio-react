import { motion } from "framer-motion";
import { Title } from "../primitives";
import { pad } from "../liveUtils";
import { sheetLayout } from "./layout";

// The overview: a contact sheet. One row per project, one frame per video or
// screenshot, every frame the same 16:10 cell so the columns line up like the
// Activity graph. Frames are grey until their row is hovered or focused.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function Frame({ project, p, m, layout, hot, tabbable, onHot, onCool, onPick, cellRef }) {
    const item = project.media[m];
    const video = item.type === "video";
    const rowHot = hot?.p === p;
    const on = rowHot && hot.m === m;
    return (
        <button
            type="button"
            ref={(el) => cellRef(p, m, el)}
            data-frame={`${p}:${m}`}
            tabIndex={tabbable ? 0 : -1}
            aria-label={`${project.name}: ${item.caption}`}
            onClick={() => onPick({ p, m })}
            onMouseEnter={() => onHot({ p, m })}
            onFocus={() => onHot({ p, m })}
            onBlur={() => onCool({ p, m })}
            className="relative shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-current focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
            style={{ width: layout.cellW, height: layout.cellH }}
        >
            {/* Same entrance as the Activity graph cells (keyframes live in index.css). */}
            <span
                className="absolute inset-0 animate-[activity-cell-in_0.55s_cubic-bezier(0.16,1,0.3,1)_both] motion-reduce:animate-none"
                style={{ animationDelay: `${Math.min(p * 45 + m * 35, 900)}ms` }}
            >
                <img
                    src={video ? item.poster : item.src}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    width={layout.cellW}
                    height={layout.cellH}
                    draggable={false}
                    className={
                        "h-full w-full object-contain object-top select-none transition-[filter,opacity] duration-500 " +
                        (on ? "opacity-100" : rowHot ? "opacity-85" : "grayscale opacity-60")
                    }
                />
                {video && (
                    <span
                        aria-hidden="true"
                        className="absolute inset-0 grid place-items-center text-white drop-shadow"
                        style={{ fontSize: clamp(layout.cellH * 0.22, 6, 12) }}
                    >
                        ▶
                    </span>
                )}
            </span>
        </button>
    );
}

export default function Sheet({ projects, box, beside, hot, cursor, idle, camera, planeRef, cellRef, onHot, onCool, onPick }) {
    const layout = box ? sheetLayout(box, projects, beside) : null;

    return (
        <motion.div
            ref={planeRef}
            aria-hidden={idle ? undefined : true}
            onMouseLeave={() => onHot(null)}
            className={"absolute inset-0 will-change-transform " + (idle ? "" : "pointer-events-none")}
            style={{ ...camera, originX: 0, originY: 0 }}
        >
            {layout &&
                projects.map((project, p) => {
                    const rowHot = hot?.p === p;
                    const dim = hot && !rowHot;
                    const frames = (
                        <div className="flex shrink-0" style={{ gap: layout.gap }}>
                            {project.media.map((item, m) => (
                                <Frame
                                    key={item.src}
                                    project={project}
                                    p={p}
                                    m={m}
                                    layout={layout}
                                    hot={hot}
                                    tabbable={idle && cursor.p === p && cursor.m === m}
                                    onHot={onHot}
                                    onCool={onCool}
                                    onPick={onPick}
                                    cellRef={cellRef}
                                />
                            ))}
                        </div>
                    );
                    const number = (
                        <span
                            className={
                                "shrink-0 font-NeueMontrealMono text-[11px] tracking-[0.08em] tabular-nums transition-opacity duration-500 " +
                                (rowHot ? "opacity-100" : "opacity-50")
                            }
                            style={{ width: layout.numW || undefined }}
                        >
                            {pad(p + 1)}
                        </span>
                    );
                    const name = (
                        <button
                            type="button"
                            tabIndex={-1}
                            aria-hidden="true"
                            onClick={() => onPick({ p, m: 0 })}
                            onMouseEnter={() => onHot({ p, m: -1 })}
                            className="text-btn min-w-0 whitespace-nowrap"
                        >
                            <span
                                className={"block transition-opacity duration-500 " + (dim ? "opacity-40" : "opacity-100")}
                                style={{ fontSize: layout.font }}
                            >
                                <Title as="span" className="block">
                                    {project.name}
                                </Title>
                            </span>
                        </button>
                    );

                    return beside ? (
                        <div
                            key={project.id}
                            role="group"
                            aria-label={project.name}
                            className="flex items-center"
                            style={{ height: layout.rowH }}
                        >
                            {number}
                            {frames}
                            <div className="ml-auto pl-5 flex flex-col items-end">
                                {name}
                                {layout.sub && (
                                    <span
                                        className={
                                            "mt-1.5 text-[10px] uppercase tracking-[0.2em] whitespace-nowrap transition-opacity duration-500 " +
                                            (dim ? "opacity-25" : "opacity-50")
                                        }
                                    >
                                        {project.kind}
                                    </span>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div
                            key={project.id}
                            role="group"
                            aria-label={project.name}
                            className="flex flex-col justify-center"
                            style={{ height: layout.rowH }}
                        >
                            <div className="flex items-baseline gap-2.5" style={{ height: layout.labelH }}>
                                {number}
                                {name}
                                <span
                                    className={
                                        "ml-auto pl-3 truncate text-[9px] sm:text-[10px] uppercase tracking-[0.2em] transition-opacity duration-500 " +
                                        (dim ? "opacity-25" : "opacity-50")
                                    }
                                >
                                    {project.kind}
                                </span>
                            </div>
                            <div className="mt-1.5">{frames}</div>
                        </div>
                    );
                })}
        </motion.div>
    );
}
