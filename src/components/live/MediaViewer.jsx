import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EASE, pad } from "./liveUtils";

// One project's media: a frameless stage that shows a muted product video or a
// screenshot, a row of small grayscale thumbnails (the active one in colour, as
// on the Activity graph), and text "← Prev 01 / 07 Next →" controls.

function Video({ item, playing, label }) {
    const ref = useRef(null);
    const reduced = useReducedMotion();

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (playing && !reduced) {
            el.play().catch(() => {});
        } else {
            el.pause();
        }
    }, [playing, reduced, item.src]);

    return (
        <video
            ref={ref}
            key={item.src}
            src={item.src}
            poster={item.poster}
            muted
            loop
            playsInline
            preload={playing ? "auto" : "none"}
            controls={reduced}
            aria-label={label}
            className="absolute inset-0 h-full w-full object-contain"
        />
    );
}

export default function MediaViewer({ project, active, near, eager = false, compact = false, className = "", stageClassName = "" }) {
    const { media } = project;
    const [index, setIndex] = useState(0);
    const reduced = useReducedMotion();
    const touch = useRef(null);
    const item = media[index];
    const n = media.length;

    const go = (i) => setIndex(((i % n) + n) % n);
    const prev = () => go(index - 1);
    const next = () => go(index + 1);

    // ←/→ change the active chapter's media.
    useEffect(() => {
        if (!active) return undefined;
        const onKey = (e) => {
            if (e.target.closest?.("input, textarea")) return;
            if (e.key === "ArrowLeft") setIndex((i) => (i - 1 + n) % n);
            if (e.key === "ArrowRight") setIndex((i) => (i + 1) % n);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [active, n]);

    const onTouchStart = (e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY });
    const onTouchEnd = (e) => {
        if (!touch.current) return;
        const dx = e.changedTouches[0].clientX - touch.current.x;
        const dy = e.changedTouches[0].clientY - touch.current.y;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx < 0 ? next : prev)();
        touch.current = null;
    };

    const label = `${project.name}: ${item.caption}`;

    const thumbs =
        n > 1 ? (
            <div className="flex shrink-0 gap-1.5 overflow-x-auto scrollbar-hide" role="tablist" aria-label={`${project.name} media`}>
                {media.map((m, i) => {
                    const on = i === index;
                    return (
                        <button
                            key={m.src}
                            type="button"
                            role="tab"
                            aria-selected={on}
                            aria-label={m.caption}
                            onClick={() => go(i)}
                            className="relative shrink-0 w-12 sm:w-14 aspect-[16/10] overflow-hidden"
                        >
                            <img
                                src={m.type === "video" ? m.poster : m.src}
                                alt=""
                                loading="lazy"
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
            </div>
        ) : null;

    return (
        <div className={"flex flex-col min-h-0 " + className}>
            <div
                className={"relative min-h-0 overflow-hidden " + stageClassName}
                onTouchStart={onTouchStart}
                onTouchEnd={onTouchEnd}
            >
                <AnimatePresence initial={false} mode="popLayout">
                    <motion.div
                        key={item.src}
                        className="absolute inset-0"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: reduced ? 0.2 : 0.6, ease: EASE }}
                    >
                        {item.type === "video" ? (
                            near ? (
                                <Video item={item} playing={active} label={label} />
                            ) : (
                                <img src={item.poster} alt={label} loading="lazy" className="absolute inset-0 h-full w-full object-contain" />
                            )
                        ) : (
                            <img
                                src={item.src}
                                alt={label}
                                loading={eager ? "eager" : "lazy"}
                                draggable={false}
                                className="absolute inset-0 h-full w-full object-contain select-none"
                            />
                        )}
                    </motion.div>
                </AnimatePresence>
            </div>

            <div
                className={
                    "mt-4 flex items-center gap-x-6 gap-y-3 " +
                    "flex-wrap " + (compact ? "" : "justify-between")
                }
            >
                {compact && thumbs}
                <p
                    className={
                        "font-NeueMontrealMono text-[11px] tracking-[0.08em] opacity-60 min-w-0 " +
                        (compact ? "flex-1 min-w-[9rem] truncate" : "")
                    }
                >
                    {item.type === "video" ? "▶ " : ""}
                    {item.caption}
                </p>
                {n > 1 && (
                    <div className="shrink-0 flex items-center gap-5 font-NeueMontrealMono text-[11px] tracking-[0.08em]">
                        <button type="button" className="text-btn" onClick={prev} aria-label="Previous">
                            ← Prev
                        </button>
                        <span className="tabular-nums opacity-60">
                            {pad(index + 1)} / {pad(n)}
                        </span>
                        <button type="button" className="text-btn" onClick={next} aria-label="Next">
                            Next →
                        </button>
                    </div>
                )}
            </div>

            {!compact && thumbs && <div className="mt-3">{thumbs}</div>}
        </div>
    );
}
