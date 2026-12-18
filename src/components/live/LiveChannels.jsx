import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { Label, SectionTitle } from "./primitives";
import { pad, useMediaQuery } from "./liveUtils";
import ChannelIndex from "./single/ChannelIndex";
import Details from "./single/Details";
import RollTitle from "./single/RollTitle";
import Viewer, { CONTROLS_HEIGHT, FitBox } from "./single/Viewer";

// Live · Channels — one screen, nothing scrolls. The project names are a second
// navigation that hangs off the site nav; choosing one changes the stage, the
// title and the details in place, like changing channel.
//   wide  — 16:9 and wider: details in a column beside the stage
//   desk  — 4:3 and 16:10 landscape: details in a row under the stage
//   tall  — portrait tablets: the index sits beside the site nav, on its rows
//   stack — phones and short windows: the same parts in one scrolling column
// The language follows Projects/Activity: bare type on the shader, thin
// uppercase titles, mono numbers, hairlines, "Label ↗" links.

// Landscape and roomy enough to hold everything on one screen.
const DESK = "(min-width: 1024px) and (min-height: 620px) and (min-aspect-ratio: 5/4)";
const TALL = "(min-width: 700px) and (min-height: 900px)";
// Short landscape phones: the site header fills the left, so sit beside it.
const SHORT = "(max-height: 560px)";

/**
 * On a landscape screen the details go wherever they leave the stage larger:
 * beside it ("wide") or under it ("desk"). Mirrors the measures used below.
 */
function sideBySide(width, height) {
    const xl = width >= 1280;
    const main = width - 96 - (xl ? 248 : 228);
    const room = height - 60 - (xl ? 108 : 82) - 37 - CONTROLS_HEIGHT;
    const column = Math.min(336, Math.max(232, width * 0.16));
    const gap = Math.min(64, Math.max(32, width * 0.034));
    const beside = Math.min(main - column - gap, room * 1.6);
    const under = Math.min(main, (room - 165) * 1.6);
    return beside >= under * 0.97;
}

function useViewport() {
    const [size, setSize] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
    useEffect(() => {
        const onResize = () => setSize({ width: window.innerWidth, height: window.innerHeight });
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
    }, []);
    return size;
}

const INTRO = "Shipped and running — apps, sites and packages you can open, download or install.";

// Shared measures, in the section's own coordinates (it sits 20px inside the
// viewport). --row is the line the heading and label sit on, one nav row above
// "Home"; --base is the baseline of the site name, which the title shares.
const MEASURES =
    "[--row:82px] xl:[--row:108px] [--base:49px] xl:[--base:71px] " +
    "[--fs:clamp(3rem,5.4vw,5rem)] [--pitch:clamp(24px,calc((100vh-25rem)/9),33px)]";

// The title hangs from the site name's baseline (0.86em below the top of its line).
const TITLE = "absolute text-[length:var(--fs)] top-[calc(var(--base)_-_0.86_*_var(--fs))]";

const clamp = (i, total) => Math.max(0, Math.min(total - 1, i));

export default function LiveChannels({ projects }) {
    const viewport = useViewport();
    const isDesk = useMediaQuery(DESK);
    const isTall = useMediaQuery(TALL);
    const short = useMediaQuery(SHORT);
    const mode = isDesk ? (sideBySide(viewport.width, viewport.height) ? "wide" : "desk") : isTall ? "tall" : "stack";
    const fixed = mode !== "stack";
    const reduced = useReducedMotion();
    const total = projects.length;

    const [params, setParams] = useSearchParams();
    // p: project, m: its media item; axis and sign say which way the stage moves.
    const [view, setView] = useState(() => ({
        p: Math.max(0, projects.findIndex((project) => project.id === params.get("p"))),
        m: 0,
        axis: "y",
        sign: 1,
    }));
    const [peek, setPeek] = useState(null);
    const peekTimer = useRef(null);
    const scroller = useRef(null);
    const wheel = useRef({ sum: 0, last: 0, lock: 0 });
    const touch = useRef(null);

    const project = projects[view.p];

    const select = useCallback(
        (i) => {
            clearTimeout(peekTimer.current);
            setPeek(null);
            setView((v) => {
                const p = clamp(i, total);
                return p === v.p ? v : { p, m: 0, axis: "y", sign: p > v.p ? 1 : -1 };
            });
        },
        [total]
    );

    const step = useCallback(
        (d) => {
            clearTimeout(peekTimer.current);
            setPeek(null);
            setView((v) => {
                const p = clamp(v.p + d, total);
                return p === v.p ? v : { p, m: 0, axis: "y", sign: d };
            });
        },
        [total]
    );

    const stepMedia = useCallback(
        (d) =>
            setView((v) => {
                const n = projects[v.p].media.length;
                return n > 1 ? { ...v, m: (v.m + d + n) % n, axis: "x", sign: d } : v;
            }),
        [projects]
    );

    const goMedia = useCallback((m) => setView((v) => (m === v.m ? v : { ...v, m, axis: "x", sign: m > v.m ? 1 : -1 })), []);

    // Hovering a name previews it after a short dwell, so crossing the list doesn't flicker.
    const onPeek = useCallback((i) => {
        clearTimeout(peekTimer.current);
        peekTimer.current = setTimeout(() => setPeek(i), i === null ? 80 : 110);
    }, []);
    useEffect(() => () => clearTimeout(peekTimer.current), []);

    // Keep the project in the address, so a link opens on it.
    useEffect(() => {
        const current = params.get("p");
        if (current === project.id || (!current && view.p === 0)) return;
        setParams(
            (prev) => {
                const next = new URLSearchParams(prev);
                next.set("p", project.id);
                return next;
            },
            { replace: true }
        );
    }, [view.p, project.id, params, setParams]);

    // ↑/↓ change project (when nothing scrolls), ←/→ its media, 1–9 jump.
    useEffect(() => {
        const onKey = (e) => {
            if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
            if (e.target.closest?.("input, textarea, select, video")) return;
            const moves = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 };
            if (fixed && moves[e.key]) {
                e.preventDefault();
                step(moves[e.key]);
            } else if (fixed && (e.key === "Home" || e.key === "End")) {
                e.preventDefault();
                select(e.key === "Home" ? 0 : total - 1);
            } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                stepMedia(e.key === "ArrowRight" ? 1 : -1);
            } else if (/^[1-9]$/.test(e.key) && Number(e.key) <= total) {
                select(Number(e.key) - 1);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [fixed, step, select, stepMedia, total]);

    // Have the neighbours' pictures ready before they are asked for.
    useEffect(() => {
        const still = (item) => (item.type === "video" ? item.poster : item.src);
        const { media } = projects[view.p];
        const sources = [projects[view.p - 1], projects[view.p + 1]].filter(Boolean).map((p) => still(p.media[0]));
        if (media.length > 1) {
            sources.push(still(media[(view.m + 1) % media.length]));
            sources.push(still(media[(view.m - 1 + media.length) % media.length]));
        }
        const timer = setTimeout(() => {
            sources.forEach((src) => {
                new Image().src = src;
            });
        }, 400);
        return () => clearTimeout(timer);
    }, [projects, view.p, view.m]);

    // Nothing scrolls, so the wheel changes project: one step per gesture.
    const onWheel = (e) => {
        if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        const w = wheel.current;
        const now = performance.now();
        if (now - w.last > 180) w.sum = 0;
        w.last = now;
        // After a step, ignore the tail of a trackpad flick; a firm new push still counts.
        if (now < w.lock && Math.abs(e.deltaY) < 60) return;
        w.sum += e.deltaY;
        if (Math.abs(w.sum) >= 50) {
            step(Math.sign(w.sum));
            w.sum = 0;
            w.lock = now + 700;
        }
    };

    // A vertical swipe does the same on touch screens.
    const onTouchStart = (e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY });
    const onTouchEnd = (e) => {
        if (!touch.current) return;
        const dx = e.changedTouches[0].clientX - touch.current.x;
        const dy = e.changedTouches[0].clientY - touch.current.y;
        if (Math.abs(dy) > 50 && Math.abs(dy) > Math.abs(dx) * 1.5) step(dy < 0 ? 1 : -1);
        touch.current = null;
    };

    const peeked = peek !== null && peek !== view.p ? projects[peek] : null;
    const label = (
        <Label className="whitespace-nowrap">
            {pad(view.p + 1)} / {pad(total)} — {project.kind}
        </Label>
    );
    const viewer = (
        <Viewer
            project={project}
            index={view.m}
            dir={{ axis: view.axis, sign: view.sign }}
            peek={peeked}
            peekNumber={peek !== null ? peek + 1 : 0}
            onGo={goMedia}
            onStep={stepMedia}
            compact={fixed}
        />
    );
    const title = (className) => (
        <div className={className}>
            <RollTitle name={project.name} sign={view.axis === "y" ? view.sign : 1} />
        </div>
    );

    if (mode === "stack") {
        const jump = (i) => {
            select(i);
            scroller.current?.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
        };
        const before = projects[view.p - 1];
        const after = projects[view.p + 1];
        // The heading and index stay put beside the site nav; only the panel
        // under them scrolls, so the names are always one tap away.
        return (
            <section
                className={
                    "fixed z-[1] right-5 bottom-5 flex flex-col animate-appear-smooth " +
                    (short ? "left-[250px] top-5" : "left-5 top-[102px]")
                }
            >
                <header className={"shrink-0 " + (short ? "px-4 pt-2" : "pl-28 pr-4 min-h-[12.5rem] sm:pl-40 sm:pr-10 sm:min-h-0")}>
                    <SectionTitle />
                    <ChannelIndex projects={projects} current={view.p} onSelect={select} variant="flow" className="mt-3" />
                </header>

                <div
                    ref={scroller}
                    className={
                        "flex-1 min-h-0 overflow-y-scroll scrollbar-hide pt-5 pb-16 " +
                        "[mask-image:linear-gradient(to_bottom,transparent,black_1.25rem)] " +
                        (short ? "px-4" : "px-6 sm:pl-40 sm:pr-10")
                    }
                >
                    {title(short ? "text-[2rem]" : "text-[length:clamp(1.75rem,7.6vw,4.5rem)]")}
                    <div className="mt-3 flex justify-end">{label}</div>
                    {/* Short screens: keep the stage and its controls within one screen. */}
                    <div className={"mt-5 ml-auto " + (short ? "w-[min(100%,calc((100vh_-_10rem)_*_1.6))]" : "")}>
                        {viewer}
                    </div>
                    <Details projects={projects} current={view.p} layout="stack" className="mt-8" />

                    <nav aria-label="Previous and next project" className="mt-12 flex justify-between gap-6 font-semibold">
                        {before ? (
                            <button type="button" className="text-btn text-left" onClick={() => jump(view.p - 1)}>
                                ← {before.name}
                            </button>
                        ) : (
                            <span />
                        )}
                        {after && (
                            <button type="button" className="text-btn text-right" onClick={() => jump(view.p + 1)}>
                                {after.name} →
                            </button>
                        )}
                    </nav>
                </div>
            </section>
        );
    }

    const frame = {
        className: "fixed inset-5 z-[1] [touch-action:pinch-zoom] " + MEASURES,
        onWheel,
        onTouchStart,
        onTouchEnd,
    };

    if (mode === "tall") {
        return (
            <section {...frame}>
                <div className="absolute left-40 right-6 top-[var(--row)] animate-appear-smooth">
                    <div className="flex h-[21px] items-center justify-between gap-6 mb-3">
                        <SectionTitle />
                        {label}
                    </div>
                    <ChannelIndex projects={projects} current={view.p} onSelect={select} onPeek={onPeek} variant="table" />
                </div>
                {title(TITLE + " right-6 animate-appear-smooth")}

                <FitBox
                    reserve={CONTROLS_HEIGHT}
                    below={<Details projects={projects} current={view.p} layout="row" />}
                    className="absolute left-7 right-6 bottom-5 top-[calc(var(--row)+218px)] animate-appear-smooth"
                >
                    {viewer}
                </FitBox>
            </section>
        );
    }

    return (
        <section {...frame}>
            {/* The index continues the site nav's column and rows, two rows below "Info". */}
            <ChannelIndex
                projects={projects}
                current={view.p}
                onSelect={select}
                onPeek={onPeek}
                hint
                className="absolute left-7 top-[calc(var(--row)+231px)] animate-appear-smooth"
            />

            <div className="absolute inset-y-0 right-0 left-[14.25rem] xl:left-[15.5rem] pr-8 md:pr-14 pb-5 animate-appear-smooth">
                {mode === "wide" ? (
                    <div className="relative h-full grid grid-cols-[clamp(14.5rem,16vw,21rem)_minmax(0,1fr)] gap-x-[clamp(2rem,3.4vw,4rem)]">
                        <div className="min-h-0 flex flex-col justify-between pt-[var(--row)]">
                            <header>
                                <SectionTitle />
                                <p className="mt-2 text-sm leading-relaxed opacity-60 [@media(max-height:780px)]:hidden">{INTRO}</p>
                            </header>
                            <Details projects={projects} current={view.p} layout="side" />
                        </div>
                        {/* The label stays on the stage, wherever the stage ends up. */}
                        <FitBox reserve={CONTROLS_HEIGHT + 37} className="mt-[var(--row)]">
                            <div className="flex h-[21px] items-center justify-end mb-4">{label}</div>
                            {viewer}
                        </FitBox>
                        {title(TITLE + " right-0")}
                    </div>
                ) : (
                    <div className="relative h-full flex flex-col pt-[var(--row)]">
                        <div className="flex h-[21px] shrink-0 items-center justify-between gap-8">
                            <div className="flex min-w-0 items-baseline gap-5">
                                <SectionTitle className="shrink-0" />
                                <p className="hidden xl:block truncate text-sm opacity-60">{INTRO}</p>
                            </div>
                            {label}
                        </div>
                        <FitBox
                            reserve={CONTROLS_HEIGHT}
                            below={<Details projects={projects} current={view.p} layout="row" />}
                            className="flex-1 mt-4"
                        >
                            {viewer}
                        </FitBox>
                        {title(TITLE + " right-0")}
                    </div>
                )}
            </div>
        </section>
    );
}
