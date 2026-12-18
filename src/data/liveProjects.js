// Shipped, public projects for the Live page. Media lives in public/live/<dir>/:
// each project leads with a muted product video (video.mp4 + video-poster.webp),
// followed by screenshots. Videos are H.264 at most 1280px, without audio.
// Links: `site` is the landing page, `download` the latest build, `docs` the
// guide, `repo` the source. Leave a link out when the project has none.

// Every image also comes as <name>-sm.webp, at most 1000px wide, for phones
// and normal-density screens; the full file is at most 1600px wide.
const set = (base) => `${base}-sm.webp 1000w, ${base}.webp 1600w`;

const img = (dir, file, caption) => ({
    type: "image",
    src: `/live/${dir}/${file}.webp`,
    srcSet: set(`/live/${dir}/${file}`),
    caption,
});
const vid = (dir, file, caption, { portrait = false } = {}) => ({
    type: "video",
    src: `/live/${dir}/${file}.mp4`,
    poster: `/live/${dir}/${file}-poster.webp`,
    posterSet: set(`/live/${dir}/${file}-poster`),
    caption,
    portrait,
});

export const liveProjects = [
    {
        id: "helprr",
        name: "Helprr",
        tagline: "Run a media server from your phone.",
        description:
            "Self-hosted, mobile-first PWA for the whole *arr stack: Sonarr, Radarr, Lidarr, qBittorrent, Prowlarr, Jellyfin and Seerr in one app, with push alerts, a calendar and discovery.",
        kind: "Self-hosted PWA",
        platforms: ["Docker", "Web", "iOS", "Android"],
        stack: ["Next.js", "TypeScript", "Prisma", "PostgreSQL"],
        version: "v1.19.0",
        released: "2026-12-02",
        year: 2025,
        links: {
            site: "https://saibarathr.github.io/helprr/",
            demo: "https://saibarathr.github.io/helprr/install/demo/",
            download: "https://github.com/SaiBarathR/helprr/releases/latest",
            docs: "https://saibarathr.github.io/helprr/start-here/",
            repo: "https://github.com/SaiBarathR/helprr",
        },
        media: [
            vid("helprr", "video", "Desktop walkthrough"),
            img("helprr", "dashboard", "Dashboard"),
            img("helprr", "discover", "Discover"),
            img("helprr", "movie-details", "Movie details"),
            img("helprr", "calendar-month", "Release calendar"),
            img("helprr", "anime", "Anime"),
            vid("helprr", "phone", "On the iPhone, as an installed PWA", { portrait: true }),
        ],
    },
    {
        id: "redis-console",
        name: "Redis Console",
        tagline: "A Redis GUI that keeps credentials on the server.",
        description:
            "Secure, browser-based Redis console. Every command passes RBAC and lands in an audit log; OIDC sign-in, a key browser, memory analysis and production guard rails.",
        kind: "Web app",
        platforms: ["Docker", "Web"],
        stack: ["React", "Fastify", "TypeScript", "OIDC"],
        version: "v0.4.3",
        released: "2026-10-30",
        year: 2026,
        links: {
            site: "https://saibarathr.github.io/redis-console/",
            download: "https://github.com/SaiBarathR/redis-console/releases/latest",
            docs: "https://saibarathr.github.io/redis-console/docs/",
            repo: "https://github.com/SaiBarathR/redis-console",
        },
        media: [
            vid("redis-console", "video", "Product film"),
            img("redis-console", "console", "Console"),
            img("redis-console", "key-browser", "Key browser"),
            img("redis-console", "prod-confirmation", "Production changes ask for a reason"),
            img("redis-console", "memory-analysis", "Memory analysis"),
            img("redis-console", "audit-log", "Audit log"),
        ],
    },
    {
        id: "wizzzee",
        name: "Wizzzee",
        tagline: "See what is eating your Mac's disk.",
        description:
            "A fast disk space analyzer for macOS: folder tree, biggest files, file types and a clickable treemap, built natively in SwiftUI.",
        kind: "macOS app",
        platforms: ["macOS"],
        stack: ["Swift", "SwiftUI", "APFS"],
        version: "v0.6.2",
        released: "2026-10-13",
        year: 2026,
        links: {
            site: "https://saibarathr.github.io/wizzzee/",
            download: "https://saibarathr.github.io/wizzzee/download/",
            docs: "https://saibarathr.github.io/wizzzee/docs/",
            repo: "https://github.com/SaiBarathR/wizzzee",
        },
        media: [
            vid("wizzzee", "video", "Product film"),
            img("wizzzee", "tree-view", "Folder tree and treemap"),
            img("wizzzee", "treemap", "Treemap"),
            img("wizzzee", "file-types", "File types"),
            img("wizzzee", "marks", "Mark, review, reclaim"),
            img("wizzzee", "search", "Search"),
        ],
    },
    {
        id: "glint",
        name: "Glint",
        tagline: "Select text anywhere. Get actions.",
        description:
            "Select text in any Mac app and get a bar of actions: search, transform, translate, calculate, plus installable extensions.",
        kind: "macOS menu-bar app",
        platforms: ["macOS"],
        stack: ["Swift", "AppKit", "SwiftUI"],
        version: "v1.2.0",
        released: "2026-11-20",
        year: 2026,
        links: {
            site: "https://saibarathr.github.io/glint/",
            download: "https://saibarathr.github.io/glint/download/",
            docs: "https://saibarathr.github.io/glint/docs/",
            repo: "https://github.com/SaiBarathR/glint",
        },
        media: [
            vid("glint", "video", "Product film"),
            img("glint", "fix-typo", "Fix a typo where it is"),
            img("glint", "calculate", "Do the math in place"),
            img("glint", "extension", "Add an action by selecting it"),
            img("glint", "settings-appearance", "Appearance settings"),
            img("glint", "settings-general", "General settings"),
            vid("glint", "demo", "Step-by-step demo"),
        ],
    },
    {
        id: "mirage",
        name: "Mirage",
        tagline: "A second screen that isn't there.",
        description:
            "Virtual displays for macOS at any size, HiDPI scale, refresh rate and arrangement, plus Keep Awake for headless and remote Macs.",
        kind: "macOS menu-bar app",
        platforms: ["macOS"],
        stack: ["Swift", "CoreGraphics"],
        version: "v0.1.0",
        released: "2026-11-27",
        year: 2026,
        links: {
            site: "https://saibarathr.github.io/mirage/",
            download: "https://saibarathr.github.io/mirage/download/",
            docs: "https://saibarathr.github.io/mirage/docs/",
            repo: "https://github.com/SaiBarathR/mirage",
        },
        media: [
            vid("mirage", "video", "Product film"),
            img("mirage", "studio", "A virtual display, configured"),
            img("mirage", "menu-bar", "Switch modes from the menu bar"),
            img("mirage", "refresh-rates", "Every option a real display has"),
            img("mirage", "keep-awake", "Keep Awake"),
            vid("mirage", "demo", "Step-by-step demo"),
        ],
    },
    {
        id: "drag-timer",
        name: "Drag Timer",
        tagline: "Pull a timer out of your menu bar.",
        description:
            "Native macOS menu-bar timer controlled by a drag gesture: pull down to set, release to start, with presets, routines and history.",
        kind: "macOS menu-bar app",
        platforms: ["macOS"],
        stack: ["Swift", "SwiftUI"],
        version: "v1.8.0",
        released: "2026-12-02",
        year: 2026,
        links: {
            site: "https://saibarathr.github.io/drag-timer/",
            download: "https://saibarathr.github.io/drag-timer/download/",
            docs: "https://saibarathr.github.io/drag-timer/docs/",
            repo: "https://github.com/SaiBarathR/drag-timer",
        },
        media: [
            vid("drag-timer", "video", "Product film"),
            img("drag-timer", "pull", "Pull a timer out of the menu bar"),
            img("drag-timer", "quick-start", "Or click, and start"),
            img("drag-timer", "finished", "It waits for an answer"),
            img("drag-timer", "guide", "A guide on first launch"),
        ],
    },
    {
        id: "port-watch",
        name: "Port Watch",
        tagline: "Who is listening on that port?",
        description:
            "Cross-platform desktop port monitor: scan listening ports, classify the processes behind them, and kill or inspect them in one click.",
        kind: "Desktop app",
        platforms: ["macOS", "Windows", "Linux"],
        stack: ["Tauri", "Rust", "React"],
        version: "v0.5.2",
        released: "2026-10-30",
        year: 2025,
        links: {
            download: "https://github.com/SaiBarathR/port-watch/releases/latest",
            repo: "https://github.com/SaiBarathR/port-watch",
        },
        media: [
            vid("port-watch", "video", "Product film"),
            img("port-watch", "main-window-dark", "Every listening port, and who holds it"),
            img("port-watch", "row-actions-menu", "Everything a row can do"),
            img("port-watch", "welcome-guide", "Welcome guide"),
            img("port-watch", "settings", "Settings"),
        ],
    },
    {
        id: "manga-harbor",
        name: "Manga Harbor",
        tagline: "Browse, read and download manga as CBZ.",
        description:
            "Full-stack Next.js rewrite of Manga Harbor: browse MangaDex, read in the browser, and download whole volumes as CBZ files.",
        kind: "Web app",
        platforms: ["Web"],
        stack: ["Next.js", "TypeScript", "Tailwind"],
        version: "v2",
        released: "2026-12-11",
        year: 2024,
        links: {
            site: "https://manga-harbor.vercel.app",
            repo: "https://github.com/SaiBarathR/manga-harbor-v2",
        },
        media: [
            vid("manga-harbor", "video", "Product tour"),
            img("manga-harbor", "discover", "Discover — featured and popular from MangaDex"),
            img("manga-harbor", "title", "Download a whole series, a volume or one chapter as CBZ"),
            img("manga-harbor", "reader", "In-browser reader"),
            img("manga-harbor", "search", "Quick search (⌘K)"),
        ],
    },
    {
        id: "react-audio-wave-modern",
        name: "React Audio Wave",
        tagline: "An interactive waveform player for React.",
        description:
            "npm package: a React component that draws an interactive, seekable waveform for any audio file, with themes and playback controls.",
        kind: "npm package",
        platforms: ["npm"],
        stack: ["React", "TypeScript", "Web Audio"],
        version: "npm",
        released: "2026-12-11",
        year: 2024,
        links: {
            download: "https://www.npmjs.com/package/react-audio-wave-modern",
            repo: "https://github.com/SaiBarathR/react-audio-wave-modern",
        },
        media: [
            vid("audio-wave", "video", "Live demo — seek, play a region, custom controls"),
            img("audio-wave", "players", "Default controls, regions, progress bar"),
        ],
    },
];

export const linkLabels = {
    site: "Website",
    demo: "Try the demo",
    download: "Download",
    docs: "Docs",
    repo: "Source",
};

/** Links in display order, as [key, label, url]. */
export const projectLinks = (project) =>
    ["site", "demo", "download", "docs", "repo"]
        .filter((key) => project.links[key])
        .map((key) => [key, linkLabels[key], project.links[key]]);
