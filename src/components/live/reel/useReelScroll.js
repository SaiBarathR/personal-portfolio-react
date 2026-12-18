import { useCallback, useEffect, useRef } from "react";

// Drives the reel's sideways scroll.
// Touch swipes and sideways trackpad scrolls are left to the browser (native
// momentum, CSS scroll-snap, back gesture at the edges). Everything else —
// the vertical wheel, mouse drags, keys and the timeline — goes through one
// eased position that always comes to rest with a frame in the gate.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const GLIDE = 110; // ms; time constant of the ease towards the target
const IDLE = 140; // ms without wheel input before the strip settles

/** True when something between the target and the reel can still scroll that way. */
function scrollsVertically(target, root, dy) {
    for (let el = target; el && el !== root; el = el.parentElement) {
        if (el.scrollHeight <= el.clientHeight + 1) continue;
        const overflow = getComputedStyle(el).overflowY;
        if (overflow !== "auto" && overflow !== "scroll") continue;
        if (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
    }
    return false;
}

export default function useReelScroll({ rootRef, scrollerRef, stops, reduced, onMove }) {
    const state = useRef({ pos: 0, target: 0, raf: 0, last: 0, driving: false, settling: false, idle: 0, origin: 0, dir: 0, tween: null, dragged: 0, drag: null });
    const stopsRef = useRef(stops);
    stopsRef.current = stops;
    const onMoveRef = useRef(onMove);
    onMoveRef.current = onMove;
    const reducedRef = useRef(reduced);
    reducedRef.current = reduced;

    const limit = () => {
        const list = stopsRef.current;
        return list.length ? list[list.length - 1] : 0;
    };

    /** Where to rest for a strip released at x, having started the gesture at `from`. */
    const restFor = useCallback((x, from) => {
        const list = stopsRef.current;
        if (!list.length) return 0;
        let i = 0;
        while (i < list.length - 1 && list[i + 1] <= x) i++;
        const lo = list[i];
        const hi = list[Math.min(i + 1, list.length - 1)];
        if (hi === lo) return lo;
        const along = (x - lo) / (hi - lo);
        const moved = x - from;
        // A small push in one direction is enough to advance a frame, so one
        // notch of a mouse wheel always moves the strip.
        if (Math.abs(moved) < 24) return along < 0.5 ? lo : hi;
        if (moved > 0) return along > 0.08 ? hi : lo;
        return along < 0.92 ? lo : hi;
    }, []);

    const release = useCallback(() => {
        const st = state.current;
        const el = scrollerRef.current;
        cancelAnimationFrame(st.raf);
        clearTimeout(st.idle);
        st.raf = 0;
        st.driving = false;
        st.settling = false;
        st.tween = null;
        if (el) {
            el.style.scrollSnapType = "";
            st.pos = st.target = el.scrollLeft;
        }
    }, [scrollerRef]);

    const tick = useCallback(
        (now) => {
            const st = state.current;
            const el = scrollerRef.current;
            if (!el) return;
            // Real elapsed time, so a slow frame costs smoothness, not speed.
            const dt = Math.max(0, Math.min(400, now - st.last));
            st.last = now;
            if (st.tween) {
                // A jump: a fixed-length glide, however far it goes.
                const { from, to, start, length } = st.tween;
                const t = Math.min(1, (now - start) / length);
                st.pos = from + (to - from) * (1 - Math.pow(1 - t, 4));
                el.scrollLeft = st.pos;
                if (t < 1) {
                    st.raf = requestAnimationFrame(tick);
                    return;
                }
                st.tween = null;
            }
            const gap = st.target - st.pos;
            if (Math.abs(gap) < 0.5) {
                st.pos = st.target;
                el.scrollLeft = st.pos;
                st.raf = 0;
                if (st.settling) release();
                return;
            }
            st.pos += gap * (1 - Math.exp(-dt / GLIDE));
            el.scrollLeft = st.pos;
            st.raf = requestAnimationFrame(tick);
        },
        [scrollerRef, release]
    );

    /** Take the strip over from the browser. */
    const drive = useCallback(() => {
        const st = state.current;
        const el = scrollerRef.current;
        if (!el || st.driving) return;
        st.driving = true;
        st.pos = st.target = st.origin = el.scrollLeft;
        // Snap would fight every step of an eased scroll.
        el.style.scrollSnapType = "none";
    }, [scrollerRef]);

    const run = useCallback(() => {
        const st = state.current;
        const el = scrollerRef.current;
        if (!el) return;
        if (reducedRef.current) {
            st.pos = st.target;
            el.scrollLeft = st.pos;
            if (st.settling) release();
            return;
        }
        if (!st.raf) {
            st.last = performance.now();
            st.raf = requestAnimationFrame(tick);
        }
    }, [scrollerRef, tick, release]);

    /** Glide to an offset and rest there. `instant` skips the glide. */
    const goTo = useCallback(
        (x, { instant = false } = {}) => {
            const st = state.current;
            const el = scrollerRef.current;
            if (!el) return;
            clearTimeout(st.idle);
            if (instant) {
                release();
                el.scrollLeft = clamp(x, 0, limit());
                st.pos = st.target = el.scrollLeft;
                return;
            }
            drive();
            st.target = clamp(x, 0, limit());
            st.settling = true;
            const distance = Math.abs(st.target - st.pos);
            st.tween = reducedRef.current
                ? null
                : { from: st.pos, to: st.target, start: performance.now(), length: clamp(420 + distance * 0.12, 480, 1100) };
            run();
        },
        [scrollerRef, drive, run, release]
    );

    /** Follow a pointer (timeline scrub) without resting; call settle() after. */
    const follow = useCallback(
        (x) => {
            const st = state.current;
            clearTimeout(st.idle);
            drive();
            st.settling = false;
            st.tween = null;
            st.target = clamp(x, 0, limit());
            run();
        },
        [drive, run]
    );

    /** Come to rest on a frame: the nearest one, or the next one in the direction of travel. */
    const settle = useCallback((nearest = false) => {
        const st = state.current;
        if (!st.driving) return;
        st.target = restFor(st.target, nearest === true ? st.target : st.origin);
        st.settling = true;
        run();
    }, [restFor, run]);

    useEffect(() => {
        const root = rootRef.current;
        const el = scrollerRef.current;
        if (!root || !el) return undefined;
        const st = state.current;

        const onScroll = () => {
            if (!st.driving) st.pos = st.target = el.scrollLeft;
            onMoveRef.current?.(el.scrollLeft);
        };

        const onWheel = (e) => {
            if (e.ctrlKey || e.metaKey) return; // pinch-zoom
            const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientWidth : 1;
            const dx = e.deltaX * unit;
            const dy = e.deltaY * unit;
            if (Math.abs(dy) <= Math.abs(dx)) {
                // Sideways input scrolls natively; hand the strip back first.
                if (st.driving && dx) release();
                return;
            }
            if (scrollsVertically(e.target, root, dy)) return;
            e.preventDefault();
            // Wheel notches are coarse, so they travel further than trackpad pixels.
            const notch = e.deltaMode === 1 || (Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY));
            // A new push (after a rest, or the other way) is judged from where it starts.
            const fresh = !st.driving || st.settling || Math.sign(dy) !== st.dir;
            drive();
            if (fresh) st.origin = st.pos;
            st.dir = Math.sign(dy);
            st.settling = false;
            st.tween = null;
            st.target = clamp(st.target + dy * (notch ? 2.4 : 1.2), 0, limit());
            run();
            clearTimeout(st.idle);
            st.idle = setTimeout(settle, IDLE);
        };

        // A finger on the strip always wins over a running glide.
        const onTouchStart = () => {
            if (st.driving) release();
        };

        // Mouse: grab the frames and pull.
        const onPointerDown = (e) => {
            if (e.pointerType !== "mouse" || e.button !== 0) return;
            if (!e.target.closest?.("[data-reel-grab]")) return;
            st.drag = { id: e.pointerId, x: e.clientX, from: el.scrollLeft, moved: false, lastX: e.clientX, lastT: e.timeStamp, v: 0 };
        };
        const onPointerMove = (e) => {
            const drag = st.drag;
            if (!drag || e.pointerId !== drag.id) return;
            const dx = e.clientX - drag.x;
            if (!drag.moved) {
                if (Math.abs(dx) < 5) return;
                drag.moved = true;
                clearTimeout(st.idle);
                cancelAnimationFrame(st.raf);
                st.raf = 0;
                drive();
                st.origin = drag.from;
                st.settling = false;
                st.tween = null;
                el.setPointerCapture?.(drag.id);
                root.dataset.grabbing = "true";
            }
            const dt = e.timeStamp - drag.lastT;
            if (dt > 0) drag.v = 0.6 * drag.v + 0.4 * ((drag.lastX - e.clientX) / dt);
            drag.lastX = e.clientX;
            drag.lastT = e.timeStamp;
            st.pos = st.target = clamp(drag.from - dx, 0, limit());
            el.scrollLeft = st.pos;
        };
        const onPointerUp = (e) => {
            const drag = st.drag;
            if (!drag || e.pointerId !== drag.id) return;
            st.drag = null;
            if (!drag.moved) return;
            delete root.dataset.grabbing;
            st.dragged = performance.now();
            // Carry a little of the throw, then rest on a frame.
            st.target = restFor(clamp(st.pos + drag.v * 160, 0, limit()), st.origin);
            st.settling = true;
            run();
        };

        el.addEventListener("scroll", onScroll, { passive: true });
        root.addEventListener("wheel", onWheel, { passive: false });
        el.addEventListener("touchstart", onTouchStart, { passive: true });
        el.addEventListener("pointerdown", onPointerDown);
        el.addEventListener("pointermove", onPointerMove);
        el.addEventListener("pointerup", onPointerUp);
        el.addEventListener("pointercancel", onPointerUp);
        return () => {
            el.removeEventListener("scroll", onScroll);
            root.removeEventListener("wheel", onWheel);
            el.removeEventListener("touchstart", onTouchStart);
            el.removeEventListener("pointerdown", onPointerDown);
            el.removeEventListener("pointermove", onPointerMove);
            el.removeEventListener("pointerup", onPointerUp);
            el.removeEventListener("pointercancel", onPointerUp);
            cancelAnimationFrame(st.raf);
            clearTimeout(st.idle);
            st.raf = 0;
            st.driving = false;
        };
    }, [rootRef, scrollerRef, drive, run, settle, release, restFor]);

    /** True right after a mouse drag, so the click that ends it can be ignored. */
    const justDragged = useCallback(() => performance.now() - state.current.dragged < 250 && state.current.dragged > 0, []);

    /** Where the strip is heading (or is, when it is at rest). */
    const heading = useCallback(() => {
        const st = state.current;
        return st.driving ? st.target : scrollerRef.current?.scrollLeft ?? 0;
    }, [scrollerRef]);

    return { goTo, follow, settle, heading, justDragged };
}
