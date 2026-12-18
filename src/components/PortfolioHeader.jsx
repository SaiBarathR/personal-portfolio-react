import { useContext } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ModeContext } from '../context/ModeContext';

export default function PortfolioHeader({ onNavIntent }) {
    const { theme, grain } = useContext(ModeContext);
    const { pathname } = useLocation();
    const needBoldFont = theme === 'light' ? window.innerWidth < 768 : false

    const navItems = [
        { path: "/home", name: "Home" },
        { path: "/projects", name: "Projects" },
        { path: "/activity", name: "Activity" },
        { path: "/live", name: "Live" },
        { path: "/info", name: "Info" },
        // { path: "/contact", name: "Contact" },
    ];

    // Shader grain is a halftone dither; mix-blend-difference over it speckles text.
    const textClass = grain
        ? "text-black dark:text-white"
        : "text-[#C8B7B7] dark:text-white mix-blend-difference";

    // The header box is as wide as the name, so its rows would sit over page
    // content beside the nav; only the links take pointer events.
    return (
        <header className={"fixed z-10 left-12 top-10 pointer-events-none " + textClass}>
            <h1 className={(needBoldFont ? "font-bold" : "font-normal") + (" text-3xl xl:text-6xl h-[30px] xl:h-[56px]")}>
                Sai Barath R
            </h1>
            <p className={(needBoldFont ? "font-semibold" : "font-normal") + (" mt-1 ml-[1px]")}>
                Software Engineer
            </p>
            <nav className="mt-10">
                <ol className="flex flex-col gap-3">
                    {navItems.map((item) => (
                        <li key={item.path}>
                            <div className={`${pathname === item.path ? "animate-appear-smooth" : " hidden"} absolute`}>
                                ●
                            </div>
                            <Link
                                className={`_text pointer-events-auto ${pathname === item.path ? "animate-disappear-smooth" : "animate-appear-smooth"}`}
                                to={item.path}
                                onPointerEnter={() => onNavIntent?.(item.path)}
                                onFocus={() => onNavIntent?.(item.path)}
                                onTouchStart={() => onNavIntent?.(item.path)}
                            >
                                {item.name}
                            </Link>
                        </li>
                    ))}
                </ol>
            </nav>
        </header>
    )
}
