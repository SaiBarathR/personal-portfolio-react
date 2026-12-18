import { lazy } from "react";
import { createBrowserRouter, redirect } from "react-router-dom";
import PortfolioContent from "../components/PortfolioContent";

// One chunk per page. Keys match the route paths, so a nav link can prefetch
// its page by path.
export const pageLoaders = {
    home: () => import("../pages/Home"),
    projects: () => import("../pages/Projects"),
    activity: () => import("../pages/Activity"),
    live: () => import("../pages/Live"),
    info: () => import("../pages/Info"),
    contact: () => import("../pages/Contact"),
};

// When a chunk is missing after a deploy, main.jsx reloads the page and
// swallows the error, so the import resolves to undefined. Keep suspending
// until the reload lands instead of rendering an undefined module.
const lazyPage = (load) =>
    lazy(() => load().then((module) => module ?? new Promise(() => {})));

// Load a page's chunk ahead of the click (nav link hover, focus or touch).
export function prefetchPage(path) {
    const load = pageLoaders[String(path).replace(/^\//, "")];
    load?.().catch(() => {});
}

// Load every page chunk once the browser is idle. Skipped in data-saver mode.
export function prefetchPages() {
    if (navigator.connection?.saveData) return;
    const run = () => Object.keys(pageLoaders).forEach(prefetchPage);
    if (typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(run, { timeout: 3000 });
    } else {
        setTimeout(run, 200);
    }
}

export const portfolioContentRouter = createBrowserRouter([
    {
        path: "/",
        element: <PortfolioContent onNavIntent={prefetchPage} />,
        children: [
            { index: true, loader: () => redirect("/home") },
            { path: "/home", Component: lazyPage(pageLoaders.home) },
            { path: "/projects", Component: lazyPage(pageLoaders.projects) },
            { path: "/activity", Component: lazyPage(pageLoaders.activity) },
            { path: "/live", Component: lazyPage(pageLoaders.live) },
            { path: "/info", Component: lazyPage(pageLoaders.info) },
            { path: "/contact", Component: lazyPage(pageLoaders.contact) },
            { path: "*", loader: () => redirect("/home") },
        ],
    },
]);
