import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "framer-motion";
import { EASE, pad } from "../liveUtils";

// The one stage of the page. Whatever is selected — another project or another
// picture of the same one — is wiped in over what was there: projects wipe
// vertically, a project's own media horizontally. Under the stage, a hairline
// cut into one segment per item (the playing film fills its segment), small
// grayscale thumbnails and "← 01 / 07 →".

/** Height of the two control rows under the stage, in compact mode. */
export const CONTROLS_HEIGHT = 66;

const FULL = "inset(0% 0% 0% 0%)";
const edge = (axis, sign) =>
    axis === "y"
        ? sign > 0
            ? "inset(100% 0% 0% 0%)"
            : "inset(0% 0% 100% 0%)"
        : sign > 0
          ? "inset(0% 0% 0% 100%)"
          : "inset(0% 100% 0% 0%)";

// The old picture is cut away from the same moving edge that reveals the new one.
const WIPE = {
    enter: ({ axis, sign }) => ({ clipPath: edge(axis, sign), zIndex: 1 }),
    show: { clipPath: FULL, zIndex: 1, transition: { duration: 0.85, ease: EASE } },
    exit: ({ axis, sign }) => ({ clipPath: edge(axis, -sign), zIndex: 0, transition: { duration: 0.85, ease: EASE } }),
};

const FADE = {
    enter: { opacity: 0 },
    show: { opacity: 1, transition: { duration: 0.2 } },
    exit: { opacity: 0, transition: { duration: 0.2 } },
};

const FIT = "absolute inset-0 h-full w-full object-contain select-none";

const clock = (seconds) => {
    const s = Math.max(0, Math.floor(seconds || 0));
    return `${Math.floor(s / 60)}:${pad(s % 60)}`;
};

/**
 * A muted, looping product film over its poster. The video is only mounted
 * once the selection has rested for a moment, so stepping through the index
 * never starts a download, and it lets go of the network when it leaves.
 */
function Film({ item, playing, label, reduced, onClock }) {
    const ref = useRef(null);
    const present = useIsPresent();
    const [armed, setArmed] = useState(false);
    const run = playing && present && armed;

    useEffect(() => {
        const timer = setTimeout(() => setArmed(true), 450);
        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (run) el.play().catch(() => {});
        else el.pause();
    }, [run]);

    useEffect(() => {
        if (!armed) return undefined;
        const el = ref.current;
        return () => {
            if (!el) return;
            el.pause();
            el.removeAttribute("src");
            el.load();
        };
    }, [armed]);

    const report = (e) => present && onClock(item.src, e.currentTarget.currentTime, e.currentTarget.duration || 0);

    return (
        <>
            <img src={item.poster} alt={armed ? "" : label} draggable={false} className={FIT} />
            {armed && present && (
                <video
                    ref={ref}
                    src={item.src}
                    poster={item.poster}
                    muted
                    loop
                    playsInline
                    preload={reduced ? "none" : "auto"}
                    controls={reduced}
                    aria-label={label}
                    onTimeUpdate={report}
                    onLoadedMetadata={report}
                    className={FIT}
                />
            )}
        </>
    );
}

/**
 * Sizes its child to the largest box of the given ratio that fits the cell,
 * leaving `reserve` pixels of height for what sits under the stage. With
 * `below`, that content follows the stage in the flow and its height is left
 * free too; without it, the stage is pinned to the cell's bottom right.
 */
export function FitBox({ ratio = 16 / 10, reserve = 0, below = null, className = "", children }) {
    const cell = useRef(null);
    const tail = useRef(null);
    const [width, setWidth] = useState(null);

    useLayoutEffect(() => {
        const el = cell.current;
        if (!el) return undefined;
        const fit = () => {
            const { width: w, height: h } = el.getBoundingClientRect();
            const rest = reserve + (tail.current ? tail.current.offsetHeight : 0);
            setWidth(Math.max(0, Math.floor(Math.min(w, (h - rest) * ratio))));
        };
        fit();
        const observer = new ResizeObserver(fit);
        observer.observe(el);
        if (tail.current) observer.observe(tail.current);
        return () => observer.disconnect();
    }, [ratio, reserve]);

    if (below) {
        return (
            <div ref={cell} className={"min-h-0 flex flex-col " + className}>
                <div className="ml-auto shrink-0" style={{ width: width ?? 0 }}>
                    {width !== null && children}
                </div>
                <div ref={tail} className="shrink-0 pt-6">
                    {below}
                </div>
            </div>
        );
    }

    return (
        <div ref={cell} className={"relative min-h-0 " + className}>
            {width !== null && (
                <div className="absolute bottom-0 right-0" style={{ width }}>
                    {children}
                </div>
            )}
        </div>
    );
}

export default function Viewer({ project, index, dir, peek, peekNumber, onGo, onStep, compact = false, className = "" }) {
    const { media } = project;
    const n = media.length;
    const item = media[index];
    const reduced = useReducedMotion();
    const touch = useRef(null);

    // Film time and a manual pause, both tied to the item they belong to.
    const [time, setTime] = useState({ src: null, at: 0, of: 0 });
    const [pausedSrc, setPausedSrc] = useState(null);
    const isFilm = item.type === "video";
    const paused = pausedSrc === item.src;
    const at = time.src === item.src ? time.at : 0;
    const of = time.src === item.src ? time.of : 0;
    const playing = isFilm && !peek && !paused && !reduced;

    const onClock = (src, t, d) => setTime({ src, at: t, of: d });
    const togglePause = () => setPausedSrc(paused ? null : item.src);

    // Space pauses and resumes the film.
    useEffect(() => {
        if (!isFilm || reduced) return undefined;
        const onKey = (e) => {
            if (e.key !== " " || e.target.closest?.("button, a, input, textarea, video")) return;
            e.preventDefault();
            setPausedSrc((src) => (src === item.src ? null : item.src));
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [isFilm, reduced, item.src]);

    const onTouchStart = (e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY });
    const onTouchEnd = (e) => {
        if (!touch.current) return;
        const dx = e.changedTouches[0].clientX - touch.current.x;
        const dy = e.changedTouches[0].clientY - touch.current.y;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) onStep(dx < 0 ? 1 : -1);
        touch.current = null;
    };

    // A click plays or pauses a film, and moves on from a screenshot.
    const onStageClick = () => {
        if (peek) return;
        if (!isFilm) onStep(1);
        else if (!reduced) togglePause();
    };

    const label = `${project.name}: ${item.caption}`;
    const caption = peek
        ? `Preview — ${pad(peekNumber)} ${peek.name}`
        : isFilm
          ? `${paused ? "Paused —" : "▶"} ${item.caption}`
          : item.caption;

    const thumbs =
        n > 1 ? (
            <motion.div
                key={project.id}
                role="tablist"
                aria-label={`${project.name} media`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6 }}
                className="flex shrink-0 gap-1.5 overflow-x-auto scrollbar-hide"
            >
                {media.map((m, i) => {
                    const on = i === index;
                    return (
                        <button
                            key={m.src}
                            type="button"
                            role="tab"
                            aria-selected={on}
                            aria-label={m.caption}
                            onClick={() => onGo(i)}
                            className={
                                "relative shrink-0 aspect-[16/10] overflow-hidden outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-current " +
                                (compact ? "h-7" : "w-12 sm:w-14")
                            }
                        >
                            <img
                                src={m.type === "video" ? m.poster : m.src}
                                alt=""
                                loading="lazy"
                                draggable={false}
                                className={
                                    "h-full w-full object-cover object-top transition-[filter,opacity] duration-500 " +
                                    (on ? "opacity-100" : "grayscale opacity-50 hover:opacity-80")
                                }
                            />
                            {m.type === "video" && (
                                <span className="absolute inset-0 grid place-items-center text-[9px] text-white drop-shadow">▶</span>
                            )}
                        </button>
                    );
                })}
            </motion.div>
        ) : null;

    const stepper =
        n > 1 ? (
            <div className="shrink-0 flex items-center font-NeueMontrealMono text-[11px] tracking-[0.08em]">
                <button type="button" className="text-btn py-2 pr-3" onClick={() => onStep(-1)} aria-label="Previous picture">
                    ←{compact ? "" : " Prev"}
                </button>
                <span className="tabular-nums opacity-60">
                    {pad(index + 1)} / {pad(n)}
                </span>
                <button type="button" className="text-btn py-2 pl-3" onClick={() => onStep(1)} aria-label="Next picture">
                    {compact ? "" : "Next "}→
                </button>
            </div>
        ) : null;

    const timecode =
        isFilm && !peek && of > 0 ? (
            <span className="shrink-0 font-NeueMontrealMono text-[11px] tracking-[0.08em] opacity-60 tabular-nums">
                {clock(at)} / {clock(of)}
            </span>
        ) : null;

    return (
        <div className={className}>
            <div
                className="relative aspect-[16/10] w-full overflow-hidden cursor-pointer"
                onTouchStart={onTouchStart}
                onTouchEnd={onTouchEnd}
                onClick={onStageClick}
            >
                <div className={"absolute inset-0 transition-opacity duration-300 " + (peek ? "opacity-0" : "opacity-100")}>
                    <AnimatePresence initial={false} custom={dir}>
                        <motion.div
                            key={project.id + item.src}
                            custom={dir}
                            variants={reduced ? FADE : WIPE}
                            initial="enter"
                            animate="show"
                            exit="exit"
                            className="absolute inset-0"
                        >
                            {isFilm ? (
                                <Film item={item} playing={playing} label={label} reduced={reduced} onClock={onClock} />
                            ) : (
                                <img src={item.src} alt={label} draggable={false} className={FIT} />
                            )}
                        </motion.div>
                    </AnimatePresence>
                </div>

                {/* Hovering another name in the index previews its poster, in grayscale until it's chosen. */}
                <AnimatePresence>
                    {peek && (
                        <motion.img
                            key={peek.id}
                            src={peek.media[0].poster ?? peek.media[0].src}
                            alt=""
                            draggable={false}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.3 }}
                            className={FIT + " grayscale"}
                        />
                    )}
                </AnimatePresence>
            </div>

            <div className={"flex items-center gap-x-5 " + (compact ? "mt-2 h-5" : "mt-3")}>
                <div aria-hidden="true" className="flex flex-1 gap-1">
                    {media.map((m, i) => {
                        const fill = i !== index ? 0 : isFilm ? (of ? at / of : 0) : 1;
                        return (
                            <span key={m.src} className="relative h-px flex-1 overflow-hidden">
                                <span className="absolute inset-0 bg-current opacity-20" />
                                <span
                                    className={
                                        "absolute inset-0 origin-left bg-current " +
                                        (i === index && isFilm ? "transition-transform duration-300 ease-linear" : "")
                                    }
                                    style={{ transform: `scaleX(${fill})` }}
                                />
                            </span>
                        );
                    })}
                </div>
                {compact && timecode}
                {compact && stepper}
            </div>

            <div
                className={
                    "flex items-center gap-x-5 " +
                    (compact ? "mt-2 h-7" : "mt-2 flex-wrap justify-between gap-y-1")
                }
            >
                {compact && thumbs}
                <p
                    aria-live="polite"
                    className={
                        "min-w-0 font-NeueMontrealMono text-[11px] tracking-[0.08em] opacity-60 " +
                        (compact ? "flex-1 truncate text-right" : "")
                    }
                >
                    {caption}
                    {!compact && timecode && <span className="ml-3">{timecode}</span>}
                </p>
                {!compact && stepper}
            </div>

            {!compact && thumbs && <div className="mt-2">{thumbs}</div>}
        </div>
    );
}
