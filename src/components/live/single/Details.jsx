import { LinkList } from "../primitives";

// What a project is, what it runs on and where to get it. Every project's
// block sits in the same grid cell and only the current one is visible, so the
// block keeps the height of the longest one and the stage never moves.
//   side  — a column beside the stage (wide screens)
//   row   — three columns under the stage (4:3, 16:10 and portrait tablets)
//   stack — one column (phones)

const shortDate = (iso) =>
    new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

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
                    className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-baseline gap-x-3 border-t border-black/15 dark:border-white/15 py-2"
                >
                    <dt className="text-[10px] uppercase tracking-[0.2em] opacity-50">{label}</dt>
                    <dd className="text-sm leading-snug">{value}</dd>
                </div>
            ))}
        </dl>
    );
}

function Summary({ project, hideWhenShort = false }) {
    return (
        <>
            <p className="font-semibold leading-snug">{project.tagline}</p>
            <p
                className={
                    "mt-2 text-sm leading-relaxed opacity-60 " + (hideWhenShort ? "[@media(max-height:700px)]:hidden" : "")
                }
            >
                {project.description}
            </p>
        </>
    );
}

function Detail({ project, layout }) {
    if (layout === "row") {
        return (
            <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] gap-x-8 xl:gap-x-12">
                <div className="max-w-xl">
                    <Summary project={project} />
                </div>
                <Facts project={project} />
                <LinkList project={project} className="items-end text-right" />
            </div>
        );
    }
    if (layout === "side") {
        return (
            <div>
                <Summary project={project} hideWhenShort />
                <Facts project={project} className="mt-5" />
                <LinkList project={project} inline className="mt-4" />
            </div>
        );
    }
    return (
        <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,16rem)] md:gap-10">
            <div>
                <Summary project={project} />
                <LinkList project={project} inline className="mt-6" />
            </div>
            <Facts project={project} />
        </div>
    );
}

export default function Details({ projects, current, layout, className = "" }) {
    return (
        <div className={"grid " + className}>
            {projects.map((project, i) => {
                const on = i === current;
                return (
                    <div
                        key={project.id}
                        aria-hidden={!on}
                        className={
                            "col-start-1 row-start-1 min-w-0 transition-[opacity,visibility] " +
                            (layout === "side" ? "self-end " : "") +
                            (on ? "visible opacity-100 duration-500 delay-200" : "invisible opacity-0 duration-200")
                        }
                    >
                        <Detail project={project} layout={layout} />
                    </div>
                );
            })}
        </div>
    );
}
