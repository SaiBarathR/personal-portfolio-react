import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { SectionTitle } from "./primitives";
import { pad, useMediaQuery } from "./liveUtils";
import Sheet from "./zoom/Sheet";
import Detail, { PhoneIdentity } from "./zoom/Detail";
import { IDENTITY, cameraFor, dipFor, flightPath, sheetOpacity } from "./zoom/camera";
import { keyOf } from "./zoom/layout";

// Live · Contact sheet — see everything, then zoom in.
//
// The page opens on a contact sheet: nine rows, one per project, and every
// video and screenshot as a small grey frame. Picking a frame flies the camera
// into it: the sheet scales up around that frame until it fills the stage,
// then the words arrive. From there the camera pans along the row to the next
// frame, hops to another project (pulling back so the sheet passes underneath)
// or zooms back out. Only transforms and opacity move.
//
// The language follows Projects/Activity: bare type, thin uppercase titles,
// mono numbers, grey frames that turn colour when active, "Label ↗" links.

// Wide enough for words beside the stage, and not too short or too tall.
const STAGE_QUERY = "(min-width: 1024px) and (min-height: 600px) and (min-aspect-ratio: 5/4)";
// Landscape phones: the site header fills the left, so sit beside it.
const SHORT_QUERY = "(max-height: 560px) and (orientation: landscape)";

const ZOOM_EASE = [0.5, 0, 0.12, 1];
const PAN_EASE = [0.6, 0, 0.2, 1];

const same = (a, b) => (a && b ? a.p === b.p && a.m === b.m : a === b);

export default function LiveZoom({ projects }) {
    const stage = useMediaQuery(STAGE_QUERY);
    const short = useMediaQuery(SHORT_QUERY) && !stage;
    const phone = useMediaQuery("(max-width: 639px)") && !short;
    const wide = stage || short;
    const reduced = Boolean(useReducedMotion());

    const [sel, setSel] = useState(null); // { p, m }: the frame the camera is on, or heading for
    const [ghosts, setGhosts] = useState([]); // frames the camera is leaving
    const [open, setOpen] = useState(false); // zoomed-in layer mounted
    const [flight, setFlight] = useState(null); // null | "zoom" | "pan" | "hop"
    const [gate, setGate] = useState(false); // clip the stage while panning along a row
    const [textP, setTextP] = useState(0); // project whose words are on screen
    const [hot, setHot] = useState(null); // hovered or focused frame on the sheet
    const [box, setBox] = useState(null); // size the sheet has to fit

    // The camera, as motion values on the sheet. Followers are the full-size
    // frames on the stage; each is moved so it stays on its cell.
    const camX = useMotionValue(0);
    const camY = useMotionValue(0);
    const camS = useMotionValue(1);
    const sheetFade = useMotionValue(1);
    const layerFade = useMotionValue(1);
    const cam = useRef(IDENTITY);
    const zoom = useRef(0);
    const geom = useRef({ origin: { x: 0, y: 0 }, stage: null });
    const followers = useRef(new Map());
    const cellEls = useRef(new Map());
    const cellCache = useRef(new Map());
    const anim = useRef(null);
    const flown = useRef(null);
    const live = useRef({ sel: null, flight: null });
    const cursor = useRef({ p: 0, m: 0 });
    const refocus = useRef(false);
    const still = useRef(reduced);
    still.current = reduced;

    const bodyRef = useRef(null);
    const planeRef = useRef(null);
    const stageRef = useRef(null);
    const backRef = useRef(null);
    const viewRef = useRef(null);

    const cellRef = useCallback((p, m, el) => {
        if (el) cellEls.current.set(`${p}:${m}`, el);
        else cellEls.current.delete(`${p}:${m}`);
    }, []);

    /** A cell's rect on the sheet, in the sheet's own pixels. */
    const cellRect = useCallback((f) => {
        const key = keyOf(f);
        const cached = cellCache.current.get(key);
        if (cached) return cached;
        const el = cellEls.current.get(key);
        const plane = planeRef.current;
        if (!el || !plane) return null;
        const pr = plane.getBoundingClientRect();
        const cr = el.getBoundingClientRect();
        const s = pr.width / plane.offsetWidth || 1;
        const rect = { x: (cr.left - pr.left) / s, y: (cr.top - pr.top) / s, w: cr.width / s, h: cr.height / s };
        cellCache.current.set(key, rect);
        return rect;
    }, []);

    const applyCam = useCallback(
        (c) => {
            cam.current = c;
            // With reduced motion the sheet stays put and only cross-fades.
            if (!still.current) {
                camX.set(c.x);
                camY.set(c.y);
                camS.set(c.s);
                sheetFade.set(sheetOpacity(c.s, zoom.current));
            }
            const { origin, stage: st } = geom.current;
            if (!st) return;
            followers.current.forEach(({ frame, mv }) => {
                const cell = cellRect(frame);
                if (!cell) return;
                mv.x.set(origin.x + c.x + c.s * cell.x - st.x);
                mv.y.set(origin.y + c.y + c.s * cell.y - st.y);
                mv.scale.set((c.s * cell.w) / st.w);
            });
        },
        [camX, camY, camS, sheetFade, cellRect]
    );

    const register = useCallback((frame, mv) => {
        const key = keyOf(frame);
        followers.current.set(key, { frame, mv });
        return () => followers.current.delete(key);
    }, []);

    /** Send the camera to a frame, or back out to the sheet with null. */
    const goTo = useCallback((next) => {
        const { sel: prev, flight: flying } = live.current;
        if (same(prev, next)) return;
        const kind = !prev || !next ? "zoom" : prev.p === next.p ? "pan" : "hop";
        live.current = { sel: next, flight: kind };
        cursor.current = next ?? prev;
        setGhosts((old) => {
            if (still.current && next) return [];
            const keep = [...old, prev].filter((f) => f && !same(f, next));
            return keep.filter((f, i) => keep.findIndex((g) => same(f, g)) === i);
        });
        setSel(next);
        setFlight(kind);
        setGate(kind === "pan" && flying === null);
        setHot(next ?? prev);
        if (next) setOpen(true);
        // Coming in from the sheet the words are hidden, so they can be set now.
        if (next && !prev) setTextP(next.p);
    }, []);

    const land = useCallback(() => {
        anim.current = null;
        const now = live.current.sel;
        live.current = { sel: now, flight: null };
        setFlight(null);
        setGhosts([]);
        setGate(false);
        if (now) setTextP(now.p);
        else {
            refocus.current = true;
            setOpen(false);
        }
    }, []);

    // Track the box the sheet lives in.
    useLayoutEffect(() => {
        const el = bodyRef.current;
        const read = () =>
            setBox((old) => {
                const next = { w: el.clientWidth, h: el.clientHeight };
                return old && old.w === next.w && old.h === next.h ? old : next;
            });
        read();
        const observer = new ResizeObserver(read);
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    // Fly whenever the target changes; snap when only the layout did.
    useLayoutEffect(() => {
        const plane = planeRef.current;
        if (!plane || !box) return;
        const o = plane.parentElement.getBoundingClientRect();
        const st = stageRef.current?.getBoundingClientRect();
        const origin = { x: o.left, y: o.top };
        const stageRect = st ? { x: st.left, y: st.top, w: st.width, h: st.height } : null;
        geom.current = { origin, stage: stageRect };
        cellCache.current.clear();

        const cell = sel && cellRect(sel);
        const to = cell && stageRect ? cameraFor(cell, stageRect, origin) : IDENTITY;
        if (to !== IDENTITY) zoom.current = to.s;

        if (same(flown.current, sel)) {
            const flying = anim.current;
            anim.current?.stop();
            applyCam(to);
            sheetFade.set(sel ? 0 : 1);
            if (flying) land();
            return;
        }

        const prev = flown.current;
        flown.current = sel;
        anim.current?.stop();
        layerFade.set(1);
        if (sel && !prev) backRef.current?.focus({ preventScroll: true });

        if (reduced) {
            // No camera move: the sheet and the frame swap with a short fade.
            applyCam(to);
            const from = sheetFade.get();
            anim.current = animate(0, 1, {
                duration: 0.3,
                onUpdate: (v) => {
                    sheetFade.set(from + ((sel ? 0 : 1) - from) * v);
                    if (!sel) layerFade.set(1 - v);
                },
                onComplete: land,
            });
            return;
        }

        const from = cam.current;
        const anchor = stageRect
            ? { x: stageRect.x + stageRect.w / 2 - origin.x, y: stageRect.y + stageRect.h / 2 - origin.y }
            : { x: box.w / 2, y: box.h / 2 };
        const oldCell = prev && cellRect(prev);
        const distance = cell && oldCell ? Math.hypot(cell.x - oldCell.x, cell.y - oldCell.y) : 0;
        const hop = Boolean(prev && sel && prev.p !== sel.p);
        const path = flightPath(from, to, {
            anchor,
            dipTo: hop ? dipFor(distance, to.s, Math.min(window.innerWidth, window.innerHeight)) : 0,
        });
        const rows = hop ? Math.abs(sel.p - prev.p) : 0;
        const cols = prev && sel && !hop ? Math.abs(sel.m - prev.m) : 0;
        const duration = !prev ? 1.05 : !sel ? 0.9 : hop ? Math.min(1.15 + 0.07 * (rows - 1), 1.6) : Math.min(0.7 + 0.08 * (cols - 1), 1.1);

        applyCam(path(0));
        anim.current = animate(0, 1, {
            duration,
            ease: prev && sel ? PAN_EASE : ZOOM_EASE,
            onUpdate: (t) => applyCam(path(t)),
            onComplete: () => {
                applyCam(to);
                land();
            },
        });
        // `box` is compared by size; everything else here is stable.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sel, box?.w, box?.h, wide, phone, reduced]);

    useEffect(() => () => anim.current?.stop(), []);

    // Back on the sheet: hand focus to the frame the camera came out of.
    useEffect(() => {
        if (open || !refocus.current) return;
        refocus.current = false;
        const active = document.activeElement;
        if (active && active !== document.body && !viewRef.current?.contains(active)) return;
        if (active?.dataset?.frame) return;
        cellEls.current.get(keyOf(cursor.current))?.focus({ preventScroll: true });
    }, [open]);

    // Keys: Esc zooms out, ←/→ walk the row, ↑/↓ change project, 1–9 jump to one.
    useEffect(() => {
        const onKey = (e) => {
            if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
            if (e.target.closest?.("input, textarea, select, video")) return;
            const now = live.current.sel;
            const total = projects.length;

            if (/^[1-9]$/.test(e.key) && Number(e.key) <= total) {
                e.preventDefault();
                goTo({ p: Number(e.key) - 1, m: 0 });
                return;
            }

            if (now) {
                const n = projects[now.p].media.length;
                if (e.key === "Escape") goTo(null);
                else if (e.key === "ArrowLeft") goTo({ p: now.p, m: (now.m - 1 + n) % n });
                else if (e.key === "ArrowRight") goTo({ p: now.p, m: (now.m + 1) % n });
                else if (e.key === "ArrowUp" || e.key === "PageUp") now.p > 0 && goTo({ p: now.p - 1, m: 0 });
                else if (e.key === "ArrowDown" || e.key === "PageDown") now.p < total - 1 && goTo({ p: now.p + 1, m: 0 });
                else return;
                e.preventDefault();
                return;
            }

            // On the sheet the arrows walk the frames; Enter or Space zooms in.
            if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
            e.preventDefault();
            const at = document.activeElement?.dataset?.frame;
            let { p, m } = cursor.current;
            if (at) {
                [p, m] = at.split(":").map(Number);
                if (e.key === "ArrowLeft") m -= 1;
                if (e.key === "ArrowRight") m += 1;
                if (e.key === "ArrowUp") p -= 1;
                if (e.key === "ArrowDown") p += 1;
                p = Math.max(0, Math.min(total - 1, p));
                const last = projects[p].media.length - 1;
                if (e.key === "Home") m = 0;
                if (e.key === "End") m = last;
                m = Math.max(0, Math.min(last, m));
            }
            cursor.current = { p, m };
            cellEls.current.get(`${p}:${m}`)?.focus({ preventScroll: true });
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [projects, goTo]);

    // Wheel or trackpad pinch, like a map: in over a frame, out over the stage.
    useEffect(() => {
        const el = viewRef.current;
        let sum = 0;
        let last = 0;
        let rest = 0;
        const onWheel = (e) => {
            const now = live.current.sel;
            const frame = now ? null : e.target.closest?.("[data-frame]");
            if (now ? !stageRef.current?.contains(e.target) : !frame) return;
            e.preventDefault();
            if (e.timeStamp < rest) return;
            if (e.timeStamp - last > 250) sum = 0;
            last = e.timeStamp;
            sum += e.deltaY;
            if (now && sum > 50) goTo(null);
            else if (frame && sum < -50) {
                const [p, m] = frame.dataset.frame.split(":").map(Number);
                goTo({ p, m });
            } else return;
            sum = 0;
            rest = e.timeStamp + 1100;
        };
        el.addEventListener("wheel", onWheel, { passive: false });
        return () => el.removeEventListener("wheel", onWheel);
    }, [goTo]);

    const onHot = useCallback((f) => {
        if (f && f.m >= 0) cursor.current = f;
        setHot(f);
    }, []);
    const onCool = useCallback((f) => setHot((old) => (same(old, f) ? null : old)), []);

    const frameCount = projects.reduce((n, p) => n + p.media.length, 0);
    const hotProject = hot && projects[hot.p];
    const hotItem = hot && hot.m >= 0 ? hotProject.media[hot.m] : null;
    const readout = hotProject
        ? `${pad(hot.p + 1)} · ${hotProject.name} — ${hotItem ? (hotItem.type === "video" ? "▶ " : "") + hotItem.caption : hotProject.tagline}`
        : `${pad(projects.length)} projects · ${frameCount} frames`;

    const frames = [...ghosts, sel].filter(Boolean).sort((a, b) => a.p - b.p || a.m - b.m);
    const textOn = Boolean(sel) && (flight === null || flight === "pan");
    const landed = flight === null;

    const back = (
        <button
            ref={backRef}
            type="button"
            onClick={() => goTo(null)}
            className="text-btn font-semibold whitespace-nowrap underline-offset-4 focus:outline-none focus-visible:underline"
        >
            ← All projects
        </button>
    );
    const mono = "font-NeueMontrealMono text-[11px] tracking-[0.08em] tabular-nums";
    // Top right: what the pointer is on, or how to move once zoomed in.
    const side = sel ? (
        stage && <p className={mono + " shrink-0 opacity-40"}>Esc out · ← → frames · ↑ ↓ projects</p>
    ) : (
        <p aria-live="polite" className={mono + " min-w-0 truncate opacity-60"}>
            {readout}
        </p>
    );

    return (
        // The site's frame is the viewfinder: the camera move is clipped to it.
        <section ref={viewRef} className="fixed z-[1] inset-[21px] overflow-hidden">
            <div
                className={
                    "absolute inset-x-0 bottom-0 flex flex-col pb-5 " +
                    (stage
                        ? "top-[4.75rem] xl:top-[6.75rem] pl-40 xl:pl-52 pr-8 md:pr-14"
                        : short
                          ? "top-0 left-[230px] pl-4 pr-4 pt-1 pb-3"
                          : // Same frame as Activity: beside the nav, below the name.
                            "top-[5.75rem] sm:pl-40 sm:pr-10")
                }
            >
                <header
                    className={
                        "shrink-0 animate-appear-smooth " +
                        (short
                            ? "h-8"
                            : phone
                              ? // Phones: the header sits beside the nav and ends below it.
                                "flex flex-col justify-between pl-28 pr-4 h-[12rem]"
                              : "h-[4.75rem]")
                    }
                >
                    <div className={phone ? "" : "flex items-baseline justify-between gap-x-8"}>
                        <div className={short ? "flex items-baseline gap-6" : ""}>
                            <SectionTitle />
                            {short && sel && back}
                        </div>
                        {!phone && side}
                    </div>
                    {!short && (
                        <div className={phone ? "flex-1 mt-2" : "mt-2"}>
                            {sel ? (
                                <motion.div key="back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
                                    {back}
                                </motion.div>
                            ) : (
                                <motion.p
                                    key="about"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 0.6 }}
                                    transition={{ duration: 0.5 }}
                                    className="text-sm max-w-xl"
                                >
                                    Shipped and running. Every frame of every project is on this sheet — pick one to zoom in.
                                </motion.p>
                            )}
                            {phone && open && (
                                <PhoneIdentity
                                    project={projects[textP]}
                                    number={textP + 1}
                                    total={projects.length}
                                    on={textOn}
                                    reduced={reduced}
                                />
                            )}
                        </div>
                    )}
                    {phone && side}
                </header>

                <div className={"relative flex-1 min-h-0 " + (phone ? "mx-7" : "")}>
                    <div ref={bodyRef} className="absolute inset-0">
                        <Sheet
                            projects={projects}
                            box={box}
                            beside={wide}
                            hot={hot}
                            cursor={cursor.current}
                            idle={!sel}
                            camera={{ x: camX, y: camY, scale: camS, opacity: sheetFade }}
                            planeRef={planeRef}
                            cellRef={cellRef}
                            onHot={onHot}
                            onCool={onCool}
                            onPick={goTo}
                        />
                    </div>
                    {open && (
                        <Detail
                            projects={projects}
                            sel={sel}
                            frames={frames}
                            textP={textP}
                            textOn={textOn}
                            landed={landed}
                            gate={gate}
                            wide={wide}
                            short={short}
                            phone={phone}
                            reduced={reduced}
                            fade={layerFade}
                            stageRef={stageRef}
                            register={register}
                            onGo={goTo}
                        />
                    )}
                </div>
            </div>
        </section>
    );
}
