import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, useMotionValue } from "framer-motion";
import { Label, LinkList, Title } from "../primitives";
import { EASE, pad } from "../liveUtils";
import { CELL_RATIO, keyOf } from "./layout";

// The zoomed-in view. The stage is the sheet's 16:10 cell, enlarged: the frame
// the camera flew into lands on it and, if it is a video, starts to play. The
// words, the project's own strip and a miniature of the sheet come in after.

const shortDate = (iso) =>
    new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

const MONO = "font-NeueMontrealMono text-[11px] tracking-[0.08em]";

/**
 * One frame at full size. It sits on the stage and is moved by the camera, so
 * during a flight it stays glued to its cell on the sheet.
 */
function Follower({ frame, item, label, register, current, playing, reduced, onAspect }) {
    const x = useMotionValue(0);
    const y = useMotionValue(0);
    const scale = useMotionValue(1);
    const video = useRef(null);
    // The video element only exists once the camera has landed on this frame.
    const [loaded, setLoaded] = useState(false);
    const [ratio, setRatio] = useState(0);
    const isVideo = item.type === "video";
    // A video paints its letterbox black, so give it the exact shape of its poster.
    const videoBox = !ratio
        ? "inset-0 h-full w-full object-contain object-top"
        : ratio >= CELL_RATIO
          ? "left-0 top-0 w-full"
          : "top-0 left-1/2 h-full -translate-x-1/2";

    useLayoutEffect(() => register(frame, { x, y, scale }), [register, frame, x, y, scale]);

    useEffect(() => {
        if (playing && isVideo) setLoaded(true);
    }, [playing, isVideo]);

    useEffect(() => {
        const el = video.current;
        if (!el) return;
        if (playing && !reduced) el.play().catch(() => {});
        else el.pause();
    }, [playing, reduced, loaded]);

    return (
        <motion.div
            className={"absolute inset-0 will-change-transform " + (current ? "z-[1]" : "")}
            style={{ x, y, scale, originX: 0, originY: 0 }}
        >
            <motion.div
                className="absolute inset-0"
                initial={reduced ? { opacity: 0 } : false}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.3 }}
            >
                <img
                    src={isVideo ? item.poster : item.src}
                    alt={label}
                    draggable={false}
                    onLoad={(e) => {
                        const shape = e.currentTarget.naturalWidth / e.currentTarget.naturalHeight;
                        setRatio(shape);
                        onAspect(item.src, shape);
                    }}
                    className="absolute inset-0 h-full w-full object-contain object-top select-none"
                />
                {isVideo && loaded && (
                    <video
                        ref={video}
                        src={item.src}
                        muted
                        loop
                        playsInline
                        preload="auto"
                        controls={reduced}
                        aria-label={label}
                        style={ratio ? { aspectRatio: String(ratio) } : undefined}
                        className={"absolute " + videoBox + (reduced ? "" : " pointer-events-none")}
                    />
                )}
            </motion.div>
        </motion.div>
    );
}

function Facts({ project, className = "" }) {
    const facts = [
        ["Latest", `${project.version} · ${shortDate(project.released)}`],
        ["Runs on", project.platforms.join(" · ")],
        ["Built with", project.stack.join(" · ")],
    ];
    return (
        <dl className={className}>
            {facts.map(([label, value]) => (
                <div
                    key={label}
                    className="flex items-baseline justify-between gap-5 border-t border-black/15 dark:border-white/15 py-2"
                >
                    <dt className="shrink-0 text-[10px] uppercase tracking-[0.2em] opacity-50">{label}</dt>
                    <dd className="text-sm leading-snug text-right">{value}</dd>
                </div>
            ))}
        </dl>
    );
}

/** The whole sheet as small squares: where you are, and a way to anywhere else. */
function MiniSheet({ projects, sel, onGo }) {
    return (
        <nav aria-label="Projects" className="inline-flex flex-col">
            {projects.map((project, p) => {
                const on = sel?.p === p;
                return (
                    <button
                        key={project.id}
                        type="button"
                        onClick={() => onGo({ p, m: 0 })}
                        aria-current={on ? "true" : undefined}
                        aria-label={`${pad(p + 1)} ${project.name}`}
                        title={project.name}
                        className="group flex items-center gap-2 py-[3px]"
                    >
                        <span
                            className={
                                "font-NeueMontrealMono text-[10px] leading-none tracking-[0.08em] tabular-nums transition-opacity duration-300 " +
                                (on ? "opacity-100" : "opacity-35 group-hover:opacity-100")
                            }
                        >
                            {pad(p + 1)}
                        </span>
                        <span className="flex gap-[2px]">
                            {project.media.map((item, m) => (
                                <span
                                    key={item.src}
                                    className={
                                        "w-[9px] h-[6px] bg-current transition-opacity duration-300 " +
                                        (on
                                            ? m === sel.m
                                                ? "opacity-100"
                                                : "opacity-40"
                                            : "opacity-[0.16] group-hover:opacity-50")
                                    }
                                />
                            ))}
                        </span>
                    </button>
                );
            })}
        </nav>
    );
}

export default function Detail({
    projects,
    sel,
    frames,
    textP,
    textOn,
    landed,
    gate,
    wide,
    short,
    phone,
    reduced,
    fade,
    stageRef,
    register,
    onGo,
}) {
    const project = projects[textP];
    const total = projects.length;
    const media = project.media;
    // While the camera is between projects the words still belong to the old one.
    const index = sel && sel.p === textP ? sel.m : -1;
    const touch = useRef(null);
    // Narrow stages get arrows only and a two-line strip, so the caption keeps its room.
    const compact = phone || short;

    // Media sits at the top of the 16:10 stage. For anything wider, what is
    // below it is empty, so the strip and words move up by that much.
    const [aspects, setAspects] = useState({});
    const onAspect = useCallback((src, ratio) => {
        if (ratio > 0) setAspects((old) => (old[src] === ratio ? old : { ...old, [src]: ratio }));
    }, []);
    const ratio = sel ? aspects[projects[sel.p].media[sel.m].src] : 0;
    const lift = ratio > CELL_RATIO ? 1 / CELL_RATIO - 1 / ratio : 0;
    const lifted = {
        transform: `translateY(calc(var(--w) * ${-lift.toFixed(4)}))`,
        transition: reduced ? "none" : "transform 0.7s cubic-bezier(0.16, 1, 0.3, 1)",
    };

    const step = (d) => {
        if (!sel) return;
        const n = projects[sel.p].media.length;
        onGo({ p: sel.p, m: (sel.m + d + n) % n });
    };
    const hop = (d) => {
        if (!sel) return;
        const p = sel.p + d;
        if (p >= 0 && p < total) onGo({ p, m: 0 });
    };

    // Stage gestures: swipe sideways for frames, up or down for projects, pinch to zoom out.
    const spread = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onTouchStart = (e) => {
        touch.current =
            e.touches.length === 2
                ? { pinch: spread(e.touches) }
                : { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const onTouchMove = (e) => {
        if (touch.current?.pinch && e.touches.length === 2 && spread(e.touches) < touch.current.pinch * 0.75) {
            touch.current = null;
            onGo(null);
        }
    };
    const onTouchEnd = (e) => {
        const start = touch.current;
        touch.current = null;
        if (!start || start.pinch) return;
        const dx = e.changedTouches[0].clientX - start.x;
        const dy = e.changedTouches[0].clientY - start.y;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
        else if (Math.abs(dy) > 50 && Math.abs(dy) > Math.abs(dx) * 1.5) hop(dy < 0 ? 1 : -1);
    };

    const group = {
        off: {},
        on: { transition: { staggerChildren: 0.055, delayChildren: 0.04 } },
    };
    const piece = {
        off: { opacity: 0, y: reduced ? 0 : 10, transition: { duration: 0.18 } },
        on: { opacity: 1, y: 0, transition: { duration: 0.8, ease: EASE } },
    };
    const state = textOn ? "on" : "off";
    const quiet = textOn ? "" : " pointer-events-none";

    const stageBox = (
        <div
            ref={stageRef}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
            className={"relative aspect-[16/10] w-full touch-none " + (gate ? "overflow-hidden" : "")}
        >
            {frames.map((f) => {
                const current = Boolean(sel) && keyOf(f) === keyOf(sel);
                const item = projects[f.p].media[f.m];
                return (
                    <Follower
                        key={keyOf(f)}
                        frame={f}
                        item={item}
                        label={`${projects[f.p].name}: ${item.caption}`}
                        register={register}
                        current={current}
                        playing={current && landed}
                        reduced={reduced}
                        onAspect={onAspect}
                    />
                );
            })}
        </div>
    );

    const thumbs = (
        <div className="flex shrink-0 gap-1.5" role="tablist" aria-label={`${project.name} media`}>
            {media.map((item, m) => {
                const on = m === index;
                return (
                    <button
                        key={item.src}
                        type="button"
                        role="tab"
                        aria-selected={on}
                        aria-label={item.caption}
                        onClick={() => onGo({ p: textP, m })}
                        className={"relative shrink-0 aspect-[16/10] overflow-hidden " + (compact ? "w-9" : "w-12")}
                    >
                        <img
                            src={item.type === "video" ? item.poster : item.src}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className={
                                "h-full w-full object-cover object-top transition-[filter,opacity] duration-500 " +
                                (on ? "opacity-100" : "grayscale opacity-50 hover:opacity-80")
                            }
                        />
                        {item.type === "video" && (
                            <span className="absolute inset-0 grid place-items-center text-[8px] text-white drop-shadow">▶</span>
                        )}
                    </button>
                );
            })}
        </div>
    );

    const caption = (
        <p className={MONO + " opacity-60 min-w-0 truncate"}>
            {index >= 0 && media[index].type === "video" ? "▶ " : ""}
            {index >= 0 ? media[index].caption : " "}
        </p>
    );

    const controls = media.length > 1 && (
        <div className={MONO + " shrink-0 flex items-center " + (compact ? "gap-2" : "gap-5")}>
            <button
                type="button"
                className={"text-btn " + (compact ? "px-2 py-1" : "")}
                onClick={() => step(-1)}
                aria-label="Previous frame"
            >
                {compact ? "←" : "← Prev"}
            </button>
            <span className="tabular-nums opacity-60">
                {pad(Math.max(index, 0) + 1)} / {pad(media.length)}
            </span>
            <button
                type="button"
                className={"text-btn " + (compact ? "px-2 py-1 -mr-2" : "")}
                onClick={() => step(1)}
                aria-label="Next frame"
            >
                {compact ? "→" : "Next →"}
            </button>
        </div>
    );

    const neighbours = (
        <div className={MONO + " flex flex-col gap-1.5 uppercase whitespace-nowrap " + (wide ? "items-end text-right" : "items-start")}>
            {[-1, 1].map((d) => {
                const other = projects[textP + d];
                return (
                    <button
                        key={d}
                        type="button"
                        disabled={!other}
                        onClick={() => hop(d)}
                        aria-label={d < 0 ? "Previous project" : "Next project"}
                        className={other ? "text-btn" : "opacity-25 cursor-default"}
                    >
                        {d < 0 ? "↑" : "↓"} {other ? other.name : d < 0 ? "First" : "Last"}
                    </button>
                );
            })}
        </div>
    );

    const identity = (
        <>
            <motion.div variants={piece}>
                <Label>
                    {pad(textP + 1)} / {pad(total)} — {project.kind}
                </Label>
            </motion.div>
            <motion.div variants={piece}>
                <Title as="h3" className={wide ? "mt-3 text-[clamp(1.6rem,3.3vw,4.25rem)]" : "mt-3 text-[clamp(2.25rem,7vw,4rem)] !text-left"}>
                    {project.name}
                </Title>
            </motion.div>
        </>
    );

    if (wide) {
        return (
            <motion.div
                aria-label={project.name}
                className="absolute inset-0 grid grid-cols-[minmax(0,1fr)_clamp(12.5rem,19vw,20rem)] gap-6 lg:gap-8 xl:gap-12"
                style={{ opacity: fade }}
            >
                {/* The stage is as large as a 16:10 box gets here, with room for its strip. */}
                <div className="min-w-0 min-h-0 [container-type:size]">
                    <div
                        className={
                            "[--w:min(100cqw,calc((100cqh-var(--band))*1.6))] w-[var(--w)] " +
                            (short ? "[--band:4.75rem]" : "[--band:4.25rem]")
                        }
                    >
                        {stageBox}
                        <div style={lifted}>
                            {short ? (
                                <motion.div initial="off" animate={state} variants={piece} className={"h-[var(--band)] pt-2" + quiet}>
                                    <div className="flex items-center justify-between gap-4">
                                        {caption}
                                        {controls}
                                    </div>
                                    <div className="mt-2">{thumbs}</div>
                                </motion.div>
                            ) : (
                                <motion.div
                                    initial="off"
                                    animate={state}
                                    variants={piece}
                                    className={"h-[var(--band)] pt-3 flex items-start justify-between gap-5" + quiet}
                                >
                                    {thumbs}
                                    <div className="min-w-0 flex flex-col items-end gap-1.5 pt-0.5">
                                        {controls}
                                        {caption}
                                    </div>
                                </motion.div>
                            )}
                        </div>
                    </div>
                </div>

                <motion.aside
                    initial="off"
                    animate={state}
                    variants={group}
                    className={"min-h-0 flex flex-col text-right overflow-y-auto scrollbar-hide" + quiet}
                >
                    {identity}
                    <motion.p variants={piece} className="mt-4 font-semibold leading-snug">
                        {project.tagline}
                    </motion.p>
                    <motion.p
                        variants={piece}
                        className={"mt-2 text-sm leading-relaxed opacity-60 " + (short ? "" : "[@media(max-height:820px)]:hidden")}
                    >
                        {project.description}
                    </motion.p>
                    <motion.div variants={piece}>
                        <Facts project={project} className="mt-5 xl:mt-6" />
                    </motion.div>
                    <motion.div variants={piece}>
                        <LinkList project={project} inline className="mt-4 xl:mt-5 justify-end" />
                    </motion.div>
                    <motion.div variants={piece} className="mt-auto pt-6 flex flex-wrap-reverse items-end justify-end gap-x-6 gap-y-4">
                        {neighbours}
                        <MiniSheet projects={projects} sel={sel} onGo={onGo} />
                    </motion.div>
                </motion.aside>
            </motion.div>
        );
    }

    return (
        <motion.div
            aria-label={project.name}
            className="absolute inset-0 flex flex-col [container-type:inline-size] [--w:100cqw]"
            style={{ opacity: fade }}
        >
            <div className="shrink-0">{stageBox}</div>
            <div className="flex-1 min-h-0 flex flex-col" style={lifted}>
                <motion.div initial="off" animate={state} variants={piece} className={"shrink-0 pt-2.5" + quiet}>
                    <div className="flex items-center justify-between gap-4">
                        {caption}
                        {controls}
                    </div>
                    <div className="mt-3">{thumbs}</div>
                </motion.div>
                <motion.div
                    initial="off"
                    animate={state}
                    variants={group}
                    className={"flex-1 min-h-0 mt-6 sm:mt-8 pb-10 overflow-y-auto scrollbar-hide" + quiet}
                >
                    {!phone && identity}
                    <div className={"grid gap-7 sm:grid-cols-[minmax(0,1fr)_minmax(0,16rem)] sm:gap-10 " + (phone ? "" : "mt-6")}>
                        <div>
                            <motion.p variants={piece} className="font-semibold leading-snug">
                                {project.tagline}
                            </motion.p>
                            <motion.p variants={piece} className="mt-2 text-sm leading-relaxed opacity-60">
                                {project.description}
                            </motion.p>
                            <motion.div variants={piece}>
                                <LinkList project={project} inline className="mt-5" />
                            </motion.div>
                        </div>
                        <div>
                            <motion.div variants={piece}>
                                <Facts project={project} />
                            </motion.div>
                            <motion.div variants={piece} className="mt-7 flex items-end justify-between gap-6">
                                {neighbours}
                                <MiniSheet projects={projects} sel={sel} onGo={onGo} />
                            </motion.div>
                        </div>
                    </div>
                </motion.div>
            </div>
        </motion.div>
    );
}

/** Kind and name for the phone, where they sit beside the site nav. */
export function PhoneIdentity({ project, number, total, on, reduced }) {
    return (
        <motion.div
            initial={false}
            animate={{ opacity: on ? 1 : 0, y: on || reduced ? 0 : 8 }}
            transition={on ? { duration: 0.8, ease: EASE } : { duration: 0.18 }}
            className="mt-5"
        >
            <Label className="!text-[10px]">
                {pad(number)} / {pad(total)} — {project.kind}
            </Label>
            <Title as="h3" className="mt-2 text-[clamp(1.5rem,7.4vw,2rem)] !text-left">
                {project.name}
            </Title>
        </motion.div>
    );
}
