import { useEffect, useRef } from "react";
import { pad, useNeedBoldFont } from "../liveUtils";

// The project names, set as a second navigation that hangs off the site nav:
// under it on desktops ("column"), beside it and on its rows on portrait
// tablets ("table"), and as a wrapped line of names on phones ("flow").
// The current name swaps its number for a ■, the way the site nav swaps the
// current page for a ●.

const LIST = {
    column: "flex flex-col",
    table: "grid grid-flow-col grid-rows-[repeat(5,21px)] justify-start gap-x-12 gap-y-3",
    flow: "flex flex-wrap gap-x-3",
};

const ROW = {
    column: "h-[var(--pitch)]",
    table: "h-[21px]",
    flow: "py-[7px] text-xs",
};

export default function ChannelIndex({ projects, current, onSelect, onPeek, variant = "column", hint = false, className = "" }) {
    const list = useRef(null);
    const bold = useNeedBoldFont();
    const numbered = variant !== "flow";

    // Arrow keys move the selection; keep focus on it while focus is in the index.
    useEffect(() => {
        const el = list.current;
        if (el && el.contains(document.activeElement)) {
            el.querySelector('[aria-current="true"]')?.focus({ preventScroll: true });
        }
    }, [current]);

    return (
        <nav aria-label="Live projects" className={className}>
            <ol ref={list} className={LIST[variant]}>
                {projects.map((project, i) => {
                    const on = i === current;
                    return (
                        <li key={project.id}>
                            <button
                                type="button"
                                aria-current={on ? "true" : undefined}
                                onClick={() => onSelect(i)}
                                onPointerEnter={(e) => e.pointerType === "mouse" && onPeek?.(i)}
                                onPointerLeave={() => onPeek?.(null)}
                                className={
                                    "group flex items-center text-left uppercase tracking-[0.04em] whitespace-nowrap outline-none " +
                                    "transition-opacity duration-300 " +
                                    ROW[variant] +
                                    (bold ? " font-semibold" : "") +
                                    (on ? " opacity-100" : " opacity-40 hover:opacity-80 focus-visible:opacity-80")
                                }
                            >
                                <span
                                    aria-hidden="true"
                                    className={
                                        "relative shrink-0 font-NeueMontrealMono text-[10px] tracking-normal tabular-nums " +
                                        (numbered ? "w-6" : "w-3")
                                    }
                                >
                                    {numbered && (
                                        <span className={"transition-opacity duration-300 " + (on ? "opacity-0" : "")}>
                                            {pad(i + 1)}
                                        </span>
                                    )}
                                    <span
                                        className={
                                            "absolute left-0 top-1/2 -translate-y-1/2 text-[9px] transition-opacity duration-300 " +
                                            (on ? "" : "opacity-0")
                                        }
                                    >
                                        ■
                                    </span>
                                    {!numbered && "\u00A0"}
                                </span>
                                <span className="underline-offset-4 group-focus-visible:underline">{project.name}</span>
                            </button>
                        </li>
                    );
                })}
            </ol>
            {hint && (
                <p
                    aria-hidden="true"
                    className="hidden [@media(hover:hover)_and_(min-height:740px)]:block mt-5 pl-6 font-NeueMontrealMono text-[10px] leading-[1.9] tracking-[0.08em] opacity-35"
                >
                    ↑ ↓ project
                    <br />← → media
                </p>
            )}
        </nav>
    );
}
