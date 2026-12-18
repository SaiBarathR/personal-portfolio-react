import { Suspense, useContext } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { ModeContext } from "../context/ModeContext";
import PortfolioHeader from "./PortfolioHeader";

export default function PortfolioContent({ onNavIntent }) {
    const { grain } = useContext(ModeContext);
    const { pathname } = useLocation();
    // Screenshots must keep their real colors, so the Live page never blends.
    const solid = grain || pathname === "/live";

    // Shader grain is a halftone dither; mix-blend-difference over it speckles text.
    // Keep difference blend for the smooth gradient; use solid colors when grain is on.
    const textClass = solid
        ? "text-black dark:text-white"
        : "text-[#C8B7B7] dark:text-white";

    return (
        <>
            <PortfolioHeader onNavIntent={onNavIntent} />
            <main
                className={
                    "fixed block z-[2] left-0 top-0 w-full h-full overflow-hidden" +
                    (solid ? "" : " mix-blend-difference")
                }
            >
                <div className={"relative min-h-full transform-[translate3d(0px,0px,0px)] " + textClass}>
                    {/* Pages are lazy. On a deep link the shell paints first and the
                        page follows; on navigation the router's transition keeps
                        the current page up until the next one is ready. */}
                    <Suspense fallback={null}>
                        <Outlet />
                    </Suspense>
                </div>
            </main>
        </>
    );
}
