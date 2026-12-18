import { projectLinks } from "../../data/liveProjects";
import { useNeedBoldFont } from "./liveUtils";

// Building blocks for the Live page, in the same visual language as Projects
// and Activity: bare type on the shader, no boxes, black/white only, thin
// uppercase titles, 11px tracked labels, mono numbers, "Label ↗" links.

/** "■ Live" section heading. */
export function SectionTitle({ children = "Live", className = "" }) {
    const bold = useNeedBoldFont();
    return (
        <h2 className={(bold ? "font-semibold " : "font-default ") + className}>■ {children}</h2>
    );
}

/** Small tracked uppercase label, e.g. "Year as signal". */
export function Label({ children, className = "" }) {
    return (
        <p className={"text-[11px] uppercase tracking-[0.22em] opacity-50 " + className}>{children}</p>
    );
}

/** Thin uppercase display title in the Projects-page style. */
export function Title({ children, className = "", as: Tag = "p" }) {
    const bold = useNeedBoldFont();
    return (
        <Tag className={(bold ? "font-semibold " : "project_title ") + "uppercase leading-[0.95] " + className}>
            {children}
        </Tag>
    );
}

/** Links as an Info-page list: "Website ↗", "Download ↓". */
export function LinkList({ project, className = "", inline = false }) {
    return (
        <ul className={(inline ? "flex flex-wrap gap-x-6 gap-y-1 " : "flex flex-col gap-1 ") + "font-semibold " + className}>
            {projectLinks(project).map(([key, label, url]) => (
                <li key={key}>
                    <a className="text-btn" href={url} target="_blank" rel="noreferrer">
                        {label} {key === "download" ? "↓" : "↗"}
                    </a>
                </li>
            ))}
        </ul>
    );
}
