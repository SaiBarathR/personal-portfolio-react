import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EASE, useNeedBoldFont } from "../liveUtils";

// The current project's name as a thin uppercase display title, right-aligned
// like the Projects page. When the project changes the letters roll: the old
// name leaves in the direction of travel and the new one follows it in.

const LINE = {
    enter: {},
    show: { transition: { staggerChildren: 0.022 } },
    exit: { transition: { staggerChildren: 0.012 } },
};

const CHAR = {
    enter: (sign) => ({ y: sign >= 0 ? "110%" : "-110%" }),
    show: { y: "0%", transition: { duration: 0.8, ease: EASE } },
    exit: (sign) => ({ y: sign >= 0 ? "-110%" : "110%", transition: { duration: 0.4, ease: [0.6, 0, 0.9, 0.3] } }),
};

const FADE = {
    enter: { opacity: 0 },
    show: { opacity: 1, transition: { duration: 0.2 } },
    exit: { opacity: 0, transition: { duration: 0.2 } },
};

export default function RollTitle({ name, sign = 1, className = "" }) {
    const bold = useNeedBoldFont();
    const reduced = useReducedMotion();

    return (
        <h3
            aria-label={name}
            className={
                "relative h-[1em] whitespace-nowrap uppercase leading-none " +
                (bold ? "font-semibold " : "project_title ") +
                className
            }
        >
            <AnimatePresence initial={false} custom={sign}>
                <motion.span
                    key={name}
                    aria-hidden="true"
                    custom={sign}
                    variants={reduced ? FADE : LINE}
                    initial="enter"
                    animate="show"
                    exit="exit"
                    className="absolute right-0 top-0 flex"
                >
                    {reduced
                        ? name
                        : [...name].map((char, i) => (
                              <span key={i} className="inline-block overflow-hidden">
                                  <motion.span custom={sign} variants={CHAR} className="inline-block">
                                      {char === " " ? "\u00A0" : char}
                                  </motion.span>
                              </span>
                          ))}
                </motion.span>
            </AnimatePresence>
        </h3>
    );
}
