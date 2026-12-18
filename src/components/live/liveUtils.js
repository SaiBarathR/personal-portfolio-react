import { useContext, useEffect, useState } from "react";
import { ModeContext } from "../../context/ModeContext";

export { EASE } from "../activity/ease";

export const pad = (n) => String(n).padStart(2, "0");

/** Mirrors the bold-on-small-light-screens rule the other pages use. */
export function useNeedBoldFont() {
    const { theme } = useContext(ModeContext);
    return theme === "light" ? window.innerWidth < 768 : false;
}

/** Live boolean for a CSS media query. */
export function useMediaQuery(query) {
    const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
    useEffect(() => {
        const mq = window.matchMedia(query);
        const onChange = () => setMatches(mq.matches);
        onChange();
        mq.addEventListener("change", onChange);
        return () => mq.removeEventListener("change", onChange);
    }, [query]);
    return matches;
}
