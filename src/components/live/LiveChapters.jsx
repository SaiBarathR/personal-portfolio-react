import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import MediaViewer from "./MediaViewer";
import { Label, LinkList, SectionTitle, Title } from "./primitives";
import { pad, useMediaQuery } from "./liveUtils";

// Live · Chapters — one project per chapter. On wide, landscape screens every
// chapter fills the frame and snaps into place; everywhere else (phones,
// portrait tablets, short landscape phones) chapters stack and scroll freely.
// The language follows Projects/Activity: bare type, thin uppercase titles,
// mono numbers, hairlines, "Label ↗" links.

// Wide enough for media beside text, and not too short or too tall.
const STAGE_QUERY = "(min-width: 1024px) and (min-height: 600px) and (min-aspect-ratio: 5/4)";

const shortDate = (iso) =>
    new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

function FactList({ project, className = "" }) {
    const facts = [
        ["Latest", `${project.version} · ${shortDate(project.released)}`],
        ["Runs on", project.platforms.join(" · ")],
        ["Built with", project.stack.join(" · ")],
    ];
    return (
        <dl className={className}>
            {facts.map(([label, value]) => (
                <div key={label} className="border-t border-black/15 dark:border-white/15 pt-2.5 pb-3">
                    <dt className="text-[10px] uppercase tracking-[0.2em] opacity-50">{label}</dt>
                    <dd className="mt-1.5 text-sm leading-snug">{value}</dd>
                </div>
            ))}
        </dl>
    );
}

/** Wide screens: a full-frame chapter that snaps. */
function StageChapter({ project, number, total, active, near, chapterRef }) {
    return (
        <article
            ref={chapterRef}
            data-chapter={number - 1}
            aria-label={project.name}
            className="h-full snap-start snap-always grid grid-rows-[minmax(0,1fr)_auto] gap-4 xl:gap-6 pt-3 pb-5"
        >
            <div className="min-h-0 grid grid-cols-[minmax(0,1fr)_clamp(14rem,22vw,22rem)] gap-8 xl:gap-12">
                <MediaViewer
                    project={project}
                    active={active}
                    near={near}
                    eager={number === 1}
                    className="h-full"
                    stageClassName="flex-1"
                    compact
                />
                <aside className="min-h-0 flex flex-col justify-end overflow-hidden">
                    <Label>
                        {pad(number)} / {pad(total)} — {project.kind}
                    </Label>
                    <p className="mt-4 font-semibold leading-snug">{project.tagline}</p>
                    <p className="mt-2 text-sm leading-relaxed opacity-60 [@media(max-height:720px)]:hidden">
                        {project.description}
                    </p>
                    <FactList project={project} className="mt-6" />
                </aside>
            </div>

            <div className="flex items-end justify-between gap-10">
                <LinkList project={project} inline className="pb-1 xl:pb-2" />
                <Title as="h3" className="text-[clamp(2.5rem,4.6vw,6rem)] whitespace-nowrap">
                    {project.name}
                </Title>
            </div>
        </article>
    );
}

/** Phones, portrait tablets, short landscape: a stacked chapter. */
function StackChapter({ project, number, total, active, near, chapterRef }) {
    return (
        <article
            ref={chapterRef}
            data-chapter={number - 1}
            aria-label={project.name}
            className={
                "py-10 sm:py-14 " + (number === 1 ? "pt-4 sm:pt-4" : "border-t border-black/15 dark:border-white/15")
            }
        >
            <div className="flex items-baseline justify-between gap-4">
                <Label>
                    {pad(number)} / {pad(total)} — {project.kind}
                </Label>
                <span className="font-NeueMontrealMono text-[10px] tracking-[0.08em] opacity-50 tabular-nums">
                    {project.version}
                </span>
            </div>
            <Title as="h3" className="mt-3 text-[clamp(2.25rem,9vw,5rem)] [@media(max-height:560px)]:text-5xl">
                {project.name}
            </Title>

            <MediaViewer
                project={project}
                active={active}
                near={near}
                eager={number === 1}
                className="mt-6 sm:mt-8"
                stageClassName="aspect-[16/10] w-full"
            />

            <div className="mt-8 grid gap-8 sm:grid-cols-[minmax(0,1fr)_minmax(0,16rem)] sm:gap-10">
                <div>
                    <p className="font-semibold leading-snug">{project.tagline}</p>
                    <p className="mt-2 text-sm leading-relaxed opacity-60">{project.description}</p>
                    <LinkList project={project} inline className="mt-6" />
                </div>
                <FactList project={project} />
            </div>
        </article>
    );
}

export default function LiveChapters({ projects }) {
    const stage = useMediaQuery(STAGE_QUERY);
    // Short landscape phones: the header scrolls away with the chapters.
    const short = useMediaQuery("(max-height: 560px)") && !stage;
    const reduced = useReducedMotion();
    const scroller = useRef(null);
    const chapters = useRef([]);
    const [current, setCurrent] = useState(0);
    const total = projects.length;

    // Track the chapter that owns the middle of the scroller.
    useEffect(() => {
        const root = scroller.current;
        if (!root) return undefined;
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) setCurrent(Number(entry.target.dataset.chapter));
                });
            },
            { root, rootMargin: "-45% 0px -45% 0px", threshold: 0 }
        );
        chapters.current.forEach((el) => el && observer.observe(el));
        return () => observer.disconnect();
    }, [stage, total]);

    const jump = useCallback(
        (i) => {
            const target = chapters.current[Math.max(0, Math.min(total - 1, i))];
            const root = scroller.current;
            if (!target || !root) return;
            root.scrollTo({ top: target.offsetTop - (stage ? 0 : 8), behavior: reduced ? "auto" : "smooth" });
        },
        [total, stage, reduced]
    );

    // On the stage layout, ↑/↓ and PageUp/PageDown move a whole chapter.
    useEffect(() => {
        if (!stage) return undefined;
        const onKey = (e) => {
            if (e.target.closest?.("input, textarea")) return;
            if (e.key === "ArrowDown" || e.key === "PageDown") {
                e.preventDefault();
                jump(current + 1);
            } else if (e.key === "ArrowUp" || e.key === "PageUp") {
                e.preventDefault();
                jump(current - 1);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [stage, current, jump]);

    const Chapter = stage ? StageChapter : StackChapter;

    const header = (
        <header
            className={
                "shrink-0 flex flex-wrap items-end justify-between gap-x-10 gap-y-4 pb-3 animate-appear-smooth " +
                (stage
                    ? ""
                    : // Phones: the header sits beside the nav and ends below it, so the chapters can use the full width.
                      "pl-28 pr-4 min-h-[11.5rem] content-start sm:pl-0 sm:pr-0 sm:min-h-0 " +
                      "[@media(max-height:560px)]:pl-0 [@media(max-height:560px)]:min-h-0")
            }
        >
            <div>
                <SectionTitle />
                <p className="mt-2 text-sm opacity-60 max-w-xl">
                    Shipped and running — apps, sites and packages you can open, download or install.
                </p>
            </div>
            <nav aria-label="Chapters" className="flex flex-wrap gap-x-4 gap-y-2">
                {projects.map((p, i) => {
                    const on = i === current;
                    return (
                        <button
                            key={p.id}
                            type="button"
                            onClick={() => jump(i)}
                            aria-current={on ? "true" : undefined}
                            aria-label={`${pad(i + 1)} ${p.name}`}
                            title={p.name}
                            className={
                                "text-btn font-NeueMontrealMono text-xs tracking-[0.14em] tabular-nums " +
                                (on ? "opacity-100" : "opacity-35")
                            }
                        >
                            <span className={"inline-block mr-1 transition-opacity duration-300 " + (on ? "opacity-100" : "opacity-0")}>
                                ■
                            </span>
                            {pad(i + 1)}
                        </button>
                    );
                })}
            </nav>
        </header>
    );

    return (
        <section
            className={
                "fixed z-[1] flex flex-col left-5 right-5 bottom-5 " +
                (stage
                    ? "top-24 xl:top-32 pl-40 xl:pl-52 pr-8 md:pr-14"
                    : // Same frame as Activity: beside the nav, below the name.
                      "top-28 sm:pl-40 pr-0 sm:pr-10 " +
                      // Short landscape phones: the header fills the left, so sit beside it.
                      "[@media(max-height:560px)]:top-5 [@media(max-height:560px)]:left-[250px] [@media(max-height:560px)]:pl-4")
            }
        >
            {!short && header}

            <div
                ref={scroller}
                className={
                    "relative flex-1 min-h-0 overflow-y-scroll scrollbar-hide animate-appear-smooth " +
                    (stage ? "snap-y snap-mandatory" : "pb-24 px-6 sm:px-0 [@media(max-height:560px)]:px-0")
                }
            >
                {short && header}
                {projects.map((project, i) => (
                    <Chapter
                        key={project.id}
                        project={project}
                        number={i + 1}
                        total={total}
                        active={i === current}
                        near={Math.abs(i - current) <= 1}
                        chapterRef={(el) => (chapters.current[i] = el)}
                    />
                ))}
            </div>
        </section>
    );
}
