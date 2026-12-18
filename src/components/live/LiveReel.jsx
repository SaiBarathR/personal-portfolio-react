import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Label, LinkList, SectionTitle, Title } from "./primitives";
import { pad, useMediaQuery } from "./liveUtils";
import ReelTimeline from "./reel/ReelTimeline";
import useReelScroll from "./reel/useReelScroll";
import { DEFAULT_RATIO, buildReel, frameAt, knownRatio, layoutReel, offsetAt, progressAt, sceneAt } from "./reel/reelLayout";

// Live · Reel — the page moves sideways. Every video and screenshot of every
// project is one frame on a single strip, in order, at the same height. The
// frame in the gate (the left edge of the strip) is in colour and, if it is a
// video, plays; the rest wait in grayscale. Under the strip sits the slate: the
// details of the project in the gate, which hands over to the next project as
// its first frame arrives. The timeline on top shows the whole reel: a number
// per project, a tick per frame.
//
// Wide screens put the strip beside the nav; portrait phones and tablets put it
// below the header, full width. Both scroll the same way.

// Landscape and wide enough for the strip to sit beside the nav.
const WIDE_QUERY = "(min-aspect-ratio: 5/4) and (min-width: 640px)";
// Landscape phones: the header fills the left, so everything gets tighter.
const SHORT_QUERY = "(max-height: 560px)";

const pad3 = (n) => String(n).padStart(3, "0");
const shortDate = (iso) =>
    new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

const factsOf = (project) => [
    ["Latest", `${project.version} · ${shortDate(project.released)}`],
    ["Runs on", project.platforms.join(" · ")],
    ["Built with", project.stack.join(" · ")],
];

/** Facts as hairline rows: label left, value right. */
function FactRows({ project, className = "" }) {
    return (
        <dl className={"grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 text-sm " + className}>
            {factsOf(project).map(([label, value]) => (
                <div
                    key={label}
                    className="col-span-2 grid grid-cols-subgrid items-baseline border-t border-black/15 dark:border-white/15 py-2"
                >
                    <dt className="text-[10px] uppercase tracking-[0.2em] opacity-50 whitespace-nowrap">{label}</dt>
                    <dd className="leading-snug">{value}</dd>
                </div>
            ))}
        </dl>
    );
}

/** Facts as three mono lines, where there is no room for rows. */
function FactLines({ project, className = "" }) {
    return (
        <p className={"font-NeueMontrealMono text-[10px] leading-[1.7] tracking-[0.08em] opacity-50 whitespace-nowrap " + className}>
            {factsOf(project).map(([label, value]) => (
                <span key={label} className="block">
                    {value}
                </span>
            ))}
        </p>
    );
}

/** The video of the frame in the gate. Mounted only while it may play. Its
 * poster is the size the frame's image already picked from srcset, so the
 * still isn't fetched twice. */
function FrameVideo({ item, poster, label, reduced }) {
    const ref = useRef(null);
    useEffect(() => {
        const el = ref.current;
        if (!el) return undefined;
        el.src = item.src;
        if (!reduced) el.play().catch(() => {});
        return () => {
            // Stop the download along with the playback.
            el.pause();
            el.removeAttribute("src");
            el.load();
        };
    }, [reduced, item.src]);
    return (
        <video
            ref={ref}
            poster={poster}
            muted
            loop
            playsInline
            preload="auto"
            controls={reduced}
            aria-label={label}
            className="absolute inset-0 h-full w-full object-cover"
        />
    );
}

/** One frame on the strip, with its number and caption printed underneath. */
function ReelFrame({ frame, box, captionHeight, active, playing, load, reduced, onPick, onRatio }) {
    const { item, project, index } = frame;
    const label = `${project.name}: ${item.caption}`;
    const isVideo = item.type === "video";
    const still = useRef(null);
    return (
        <figure data-frame={index} className="shrink-0 snap-start flex flex-col justify-end" style={{ width: box.w }}>
            <div
                className={
                    "relative overflow-hidden transition-[filter,opacity] duration-500 " +
                    (active
                        ? "opacity-100"
                        : "grayscale opacity-40 hover:opacity-70 cursor-pointer group-data-[grabbing=true]/reel:cursor-grabbing")
                }
                style={{ height: box.h }}
                onClick={active ? undefined : onPick}
            >
                {load && (
                    <img
                        ref={still}
                        src={isVideo ? item.poster : item.src}
                        srcSet={isVideo ? item.posterSet : item.srcSet}
                        sizes={`${Math.ceil(box.w)}px`}
                        alt={label}
                        draggable={false}
                        decoding="async"
                        onLoad={(e) => onRatio(item.src, e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
                        className="absolute inset-0 h-full w-full object-cover"
                    />
                )}
                {isVideo && playing && <FrameVideo item={item} poster={still.current?.currentSrc || item.poster} label={label} reduced={reduced} />}
            </div>
            <figcaption
                className={
                    "flex items-end gap-2.5 whitespace-nowrap font-NeueMontrealMono text-[11px] leading-none tracking-[0.08em] transition-opacity duration-500 " +
                    (active ? "opacity-100" : "opacity-50")
                }
                style={{ height: captionHeight }}
            >
                <span className="tabular-nums opacity-60">{pad3(index + 1)}</span>
                <span className="min-w-0 truncate">
                    {isVideo ? "▶ " : ""}
                    {item.caption}
                </span>
            </figcaption>
        </figure>
    );
}

/** A project's details, shown under the strip while its scene is in the gate. */
function Slate({ project, number, total, layout }) {
    const kind = (
        <Label>
            {pad(number)} / {pad(total)} — {project.kind}
        </Label>
    );
    const long = project.name.length > 13;

    const title = (className) => (
        <Title
            as="h3"
            className={
                "!text-left whitespace-nowrap " +
                (long ? "text-[clamp(1.75rem,3.1vw,4.5rem)] " : "text-[clamp(2.25rem,4.2vw,6rem)] ") +
                className
            }
        >
            {project.name}
        </Title>
    );
    const words = (
        <>
            <p className="font-semibold leading-snug">{project.tagline}</p>
            <p className="mt-2 text-sm leading-relaxed opacity-60">{project.description}</p>
        </>
    );

    // Landscape phones: name, one line of what it is, links.
    if (layout === "short") {
        return (
            <div className="pt-2.5 pb-4">
                {kind}
                <div className="mt-1.5 flex items-baseline gap-6">
                    <Title as="h3" className="shrink-0 !text-left whitespace-nowrap text-3xl">
                        {project.name}
                    </Title>
                    <p className="min-w-0 truncate font-semibold">{project.tagline}</p>
                </div>
                <LinkList project={project} inline className="mt-2.5 !flex-nowrap whitespace-nowrap" />
            </div>
        );
    }

    // Big screens: name and links, words, facts.
    if (layout === "wide") {
        return (
            <div className="grid grid-cols-[auto_minmax(15rem,1fr)_minmax(0,19rem)] items-start gap-x-12 2xl:gap-x-16 pt-5 pb-8">
                <div>
                    {kind}
                    {title("mt-3")}
                    <LinkList project={project} inline className="mt-5 !flex-nowrap whitespace-nowrap" />
                </div>
                <div className="min-w-0 max-w-md">{words}</div>
                <FactRows project={project} />
            </div>
        );
    }

    // Laptops and landscape tablets: name over facts, words over links.
    if (layout === "mid") {
        return (
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-10 xl:gap-x-14 pt-5 pb-6">
                <div>
                    {kind}
                    {title("mt-3")}
                    <FactLines project={project} className="mt-4" />
                </div>
                <div className="min-w-0 max-w-xl">
                    {words}
                    <LinkList project={project} inline className="mt-4" />
                </div>
            </div>
        );
    }

    // Portrait: the slate fills what is left under the strip.
    return (
        <div className="pt-5 pb-12 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,15rem)] sm:gap-x-10 sm:pt-7">
            <div>
                {kind}
                <Title as="h3" className="mt-3 mb-4 !text-left text-[clamp(2.25rem,10.5vw,5rem)]">
                    {project.name}
                </Title>
                {words}
                <LinkList project={project} inline className="mt-5" />
            </div>
            <FactRows project={project} className="mt-7 sm:mt-0 sm:self-end" />
        </div>
    );
}

export default function LiveReel({ projects }) {
    const wide = useMediaQuery(WIDE_QUERY);
    const short = useMediaQuery(SHORT_QUERY) && wide;
    const xl = useMediaQuery("(min-width: 1280px)");
    const sm = useMediaQuery("(min-width: 640px)");
    const reduced = useReducedMotion();

    const reel = useMemo(() => buildReel(projects), [projects]);
    const total = reel.scenes.length;

    const rootRef = useRef(null);
    const scrollerRef = useRef(null);
    const slatesRef = useRef(null);
    const slateRefs = useRef([]);

    // A project id in the hash opens the reel on that project.
    const [first] = useState(() => {
        const id = window.location.hash.slice(1);
        const scene = reel.scenes.find((s) => s.project.id === id);
        return scene ? scene.first : 0;
    });
    const [active, setActive] = useState(first);
    const activeRef = useRef(first);
    const [playing, setPlaying] = useState(first);
    const [seen, setSeen] = useState(() => new Set());
    const [size, setSize] = useState({ w: 0, h: 0, slate: 0 });
    const [measured, setMeasured] = useState({});

    // The scroller's box and, on wide screens, the height the slates need.
    useLayoutEffect(() => {
        const el = scrollerRef.current;
        if (!el) return undefined;
        const measure = () => {
            const next = { w: el.clientWidth, h: el.clientHeight, slate: slatesRef.current?.offsetHeight ?? 0 };
            setSize((prev) => (prev.w === next.w && prev.h === next.h && prev.slate === next.slate ? prev : next));
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        if (slatesRef.current) observer.observe(slatesRef.current);
        return () => observer.disconnect();
    }, [wide, short, xl]);

    // Everything is measured from the scroller's left edge (the canvas border).
    const geo = useMemo(() => {
        // Wide: the gate sits right of the nav. Portrait: under the header, on its left edge.
        const left = wide ? (short ? 210 : xl ? 208 : 160) : 28;
        const content = Math.max(160, size.w - left);
        const caption = short ? 22 : 30;
        if (wide) {
            const room = size.h - size.slate - caption;
            return {
                left,
                content,
                caption,
                gap: xl ? 20 : 14,
                sceneGap: short ? 56 : xl ? 112 : 84,
                slateW: content - (short ? 20 : xl ? 56 : 36),
                maxW: content - 28,
                // Never so tall that a 16:10 frame hides the one after it.
                H: Math.max(80, Math.min(room, Math.round((content * 0.8) / DEFAULT_RATIO))),
            };
        }
        // Portrait: a 16:10 frame fills the width, less a strip of the next one.
        const maxW = content - Math.max(40, Math.min(84, Math.round(content * 0.11)));
        return {
            left,
            content,
            caption,
            gap: sm ? 14 : 10,
            sceneGap: sm ? 72 : 48,
            slateW: content - (sm ? 44 : 24),
            maxW,
            H: Math.max(80, Math.min(Math.round(maxW / DEFAULT_RATIO), Math.round(size.h * 0.5))),
        };
    }, [wide, short, xl, sm, size]);

    const layout = useMemo(
        () =>
            layoutReel(reel, { ...geo, room: geo.content }, (item) => knownRatio(item.src) ?? measured[item.src] ?? DEFAULT_RATIO),
        [reel, geo, measured]
    );
    const layoutRef = useRef(layout);
    layoutRef.current = layout;
    const stops = useMemo(() => layout.boxes.map((box) => box.x), [layout]);

    // Runs on every scroll step, so it writes to the DOM directly: the frame in
    // the gate (state, only when it changes), the playhead, and the slates —
    // the outgoing one drifts left and fades as the next one drifts in.
    const onMove = useCallback(
        (x) => {
            const current = layoutRef.current;
            const i = frameAt(current.boxes, x);
            if (i !== activeRef.current) {
                activeRef.current = i;
                setActive(i);
            }
            rootRef.current?.style.setProperty("--reel-progress", progressAt(current, x).toFixed(4));

            const { scene, leaving } = sceneAt(reel, current, x);
            slateRefs.current.forEach((el, s) => {
                if (!el) return;
                let opacity = 0;
                let shift = 0;
                if (s === scene) {
                    opacity = 1 - leaving * 2.2;
                    shift = -leaving;
                } else if (s === scene + 1) {
                    opacity = leaving * 2.2 - 1.2;
                    shift = 1 - leaving;
                }
                opacity = Math.max(0, Math.min(1, opacity));
                el.style.opacity = opacity.toFixed(3);
                el.style.transform = shift ? `translate3d(${(shift * 120).toFixed(1)}px, 0, 0)` : "";
                el.style.pointerEvents = opacity > 0.5 ? "auto" : "none";
            });
        },
        [reel]
    );

    const { goTo, follow, settle, heading: headingFor, justDragged } = useReelScroll({ rootRef, scrollerRef, stops, reduced, onMove });

    // A new layout (resize, rotation) keeps the same frame in the gate.
    useLayoutEffect(() => {
        if (!size.w) return;
        const x = layout.boxes[activeRef.current]?.x ?? 0;
        goTo(x, { instant: true });
        onMove(x);
    }, [layout, size.w, goTo, onMove]);

    const goFrame = useCallback(
        (i) => {
            const boxes = layoutRef.current.boxes;
            goTo(boxes[Math.max(0, Math.min(boxes.length - 1, i))].x);
        },
        [goTo]
    );
    const goScene = useCallback((s) => goFrame(reel.scenes[Math.max(0, Math.min(total - 1, s))].first), [goFrame, reel, total]);

    // Only a frame that has rested in the gate for a moment starts its video,
    // so a fast scroll past nine videos downloads none of them.
    useEffect(() => {
        const timer = setTimeout(() => setPlaying(active), 260);
        return () => clearTimeout(timer);
    }, [active]);

    // Images load a few frames ahead of the gate and then stay.
    useEffect(() => {
        setSeen((prev) => {
            let next = prev;
            for (let i = Math.max(0, active - 2); i <= Math.min(reel.frames.length - 1, active + 3); i++) {
                if (next.has(i)) continue;
                if (next === prev) next = new Set(prev);
                next.add(i);
            }
            return next;
        });
    }, [active, reel]);

    // ←/→ one frame, ↑/↓ and PageUp/PageDown one project, Home/End, 1–9.
    useEffect(() => {
        const onKey = (e) => {
            if (e.altKey || e.ctrlKey || e.metaKey) return;
            if (e.target.closest?.("input, textarea, select, video, [contenteditable]")) return;
            // Count from where the strip is heading, so quick presses add up.
            const i = frameAt(layoutRef.current.boxes, headingFor());
            const frame = reel.frames[i];
            let to = null;
            if (e.key === "ArrowRight") to = i + 1;
            else if (e.key === "ArrowLeft") to = i - 1;
            else if (e.key === "ArrowDown" || e.key === "PageDown") to = reel.scenes[Math.min(total - 1, frame.scene + 1)].first;
            else if (e.key === "ArrowUp" || e.key === "PageUp")
                // Like "previous track": back to the start of this project first.
                to = frame.k > 0 ? reel.scenes[frame.scene].first : reel.scenes[Math.max(0, frame.scene - 1)].first;
            else if (e.key === "Home") to = 0;
            else if (e.key === "End") to = reel.frames.length - 1;
            else if (/^[1-9]$/.test(e.key) && !e.shiftKey && reel.scenes[e.key - 1]) to = reel.scenes[e.key - 1].first;
            if (to === null) return;
            e.preventDefault();
            goFrame(to);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [reel, total, goFrame, headingFor]);

    const onScrub = useCallback(
        (t, done) => {
            if (done) settle(true);
            else follow(offsetAt(layoutRef.current, t));
        },
        [follow, settle]
    );

    const onRatio = useCallback((src, ratio) => {
        if (knownRatio(src) || !Number.isFinite(ratio) || ratio <= 0) return;
        setMeasured((prev) => (prev[src] === ratio ? prev : { ...prev, [src]: ratio }));
    }, []);

    const slateLayout = wide ? (short ? "short" : geo.slateW >= 1100 ? "wide" : "mid") : "tall";
    const ready = size.w > 0;

    // Frames dissolve before they reach the nav (wide) or the canvas edge (portrait).
    const fadeFrom = wide ? geo.left - (short ? 44 : 76) : 0;
    const mask = `linear-gradient(to right, transparent ${fadeFrom}px, #000 ${geo.left - (wide ? 8 : 0)}px)`;

    const heading = (
        <div className="min-w-0">
            <SectionTitle />
            {!short && (
                <p className={"mt-2 text-sm opacity-60 " + (wide ? "max-w-[17rem] leading-snug" : "max-w-md leading-relaxed")}>
                    Shipped and running — apps, sites and packages you can open, download or install.
                </p>
            )}
        </div>
    );
    const timeline = (
        <ReelTimeline
            reel={reel}
            layout={layout}
            active={active}
            onScene={goScene}
            onScrub={onScrub}
            compact={!wide && !sm}
            dense={short}
            className={wide ? "flex-1 min-w-0 max-w-[44rem]" : "mt-auto pt-5"}
        />
    );

    return (
        <section
            ref={rootRef}
            aria-label="Live projects"
            className={
                "group/reel fixed z-[1] left-5 right-5 bottom-5 flex flex-col animate-appear-smooth " +
                (wide ? (short ? "top-5" : "top-10") : "top-28")
            }
        >
            {/* Wide: on the name's line, right of it. Portrait: beside the nav, down to its end. */}
            <header
                className={
                    "shrink-0 flex " +
                    (wide
                        ? "items-end justify-between gap-10 " +
                          (short
                              ? "pl-[210px] pt-2 pb-3 pr-5"
                              : "pl-[210px] xl:pl-[400px] pr-8 md:pr-14 min-h-[4.5rem] xl:min-h-[5.75rem] pb-5")
                        : "flex-col pl-28 pr-6 min-h-[11.75rem] pb-5 sm:pl-40 sm:pr-10")
                }
            >
                {heading}
                {timeline}
            </header>

            <div
                ref={scrollerRef}
                className="relative flex-1 min-h-0 overflow-x-auto overflow-y-hidden scrollbar-hide snap-x snap-mandatory"
                style={{ scrollPaddingLeft: geo.left, maskImage: mask, WebkitMaskImage: mask }}
            >
                <div
                    className={"grid h-full w-max " + (ready ? "" : "invisible")}
                    style={{
                        paddingLeft: geo.left,
                        columnGap: geo.sceneGap,
                        gridTemplateColumns: layout.spans.map((span) => `${span.w}px`).join(" "),
                        gridTemplateRows: wide ? "minmax(0, 1fr) auto" : "auto minmax(0, 1fr)",
                    }}
                >
                    {/* The strip: one group of frames per project. */}
                    {reel.scenes.map((s, i) => (
                        <div
                            key={s.project.id}
                            role="group"
                            aria-label={`${s.project.name}: ${s.count} frames`}
                            data-reel-grab
                            className="relative row-start-1 flex items-end select-none cursor-grab group-data-[grabbing=true]/reel:cursor-grabbing"
                            style={{ gap: geo.gap }}
                        >
                            {i > 0 && (
                                // Printed on the cut, like the toggles on the page's edge.
                                <p
                                    aria-hidden="true"
                                    className="absolute right-full rotate-180 whitespace-nowrap font-NeueMontrealMono text-[10px] uppercase tracking-[0.2em] opacity-40 [writing-mode:vertical-lr]"
                                    style={{ bottom: geo.caption, marginRight: Math.round(geo.sceneGap / 2) - 6 }}
                                >
                                    {pad(i + 1)} — {s.project.name}
                                </p>
                            )}
                            {reel.frames.slice(s.first, s.first + s.count).map((frame) => (
                                <ReelFrame
                                    key={frame.item.src}
                                    frame={frame}
                                    box={layout.boxes[frame.index]}
                                    captionHeight={geo.caption}
                                    active={frame.index === active}
                                    playing={frame.index === active && frame.index === playing}
                                    load={seen.has(frame.index)}
                                    reduced={reduced}
                                    onPick={() => !justDragged() && goFrame(frame.index)}
                                    onRatio={onRatio}
                                />
                            ))}
                        </div>
                    ))}

                    {/* The slates: stacked in one place that stays put while the strip runs above it. */}
                    <div
                        ref={slatesRef}
                        className="sticky row-start-2 col-start-1 col-end-[-1] justify-self-start grid min-h-0"
                        style={{ left: geo.left, width: geo.content }}
                    >
                        {reel.scenes.map((s, i) => (
                            <article
                                key={s.project.id}
                                ref={(el) => (slateRefs.current[i] = el)}
                                aria-label={s.project.name}
                                className={
                                    "col-start-1 row-start-1 min-h-0 opacity-0 will-change-[opacity,transform] " +
                                    // Portrait: a long slate scrolls under the strip and fades out at the bottom.
                                    (wide
                                        ? ""
                                        : "overflow-x-hidden overflow-y-auto scrollbar-hide [mask-image:linear-gradient(to_bottom,#000_calc(100%-2.5rem),transparent)]")
                                }
                                style={{ width: geo.slateW }}
                                onFocus={(e) => {
                                    // Tabbing into another project's links brings its scene to the gate.
                                    if (i !== reel.frames[activeRef.current].scene && e.target.matches?.(":focus-visible")) goScene(i);
                                }}
                            >
                                <Slate project={s.project} number={i + 1} total={total} layout={slateLayout} />
                            </article>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}
