import { Component, Suspense, lazy, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { ModeContext } from '../context/ModeContext'
import { staticBackdrops } from '../utils/constants'
import { backgrounds } from './backgrounds/registry'

// The site's background slot. It paints a static backdrop at once and loads
// the animated background the visitor picked (backgrounds/registry.js) after
// first paint. Nothing in this file depends on which one it is.
//
// Each background module's default export is `function XBackground({ theme, grain, onReady })`:
//   theme    'dark' | 'light'
//   grain    boolean
//   onReady  optional; call it once the first frame is drawn. The backdrop then
//            fades the background in and drops the static layer. A module that
//            never calls it is still faded in after READY_FALLBACK_MS, with the
//            static layer kept underneath.
// It renders something that fills its parent (absolute inset-0) and manages its
// own WebGL. If it throws, or its WebGL context is lost, the static layer shows
// (until the context is restored).
//
// main.jsx reloads the page when a chunk is missing after a deploy and swallows
// the error, so the import resolves to undefined: keep suspending until then.
const lazyBackgrounds = {}
const getBackground = (key) =>
    (lazyBackgrounds[key] ||= lazy(() => backgrounds[key].load().then((module) => module ?? new Promise(() => {}))))

const FADE_MS = 500
const READY_FALLBACK_MS = 1000
const FADE_BACKSTOP_MS = 3000

// Runs fn two animation frames from now. A frame drawn in the first has been
// presented by the second.
function afterTwoFrames(fn) {
    let id = requestAnimationFrame(() => {
        id = requestAnimationFrame(fn)
    })
    return () => cancelAnimationFrame(id)
}

// True once the browser is idle after first paint (or after 800 ms at most),
// so the background's code does not compete with the shell and fonts.
function useIdle() {
    const [idle, setIdle] = useState(false)
    useEffect(() => {
        if (typeof window.requestIdleCallback === 'function') {
            const id = window.requestIdleCallback(() => setIdle(true), { timeout: 800 })
            return () => window.cancelIdleCallback(id)
        }
        const id = setTimeout(() => setIdle(true), 200) // Safari
        return () => clearTimeout(id)
    }, [])
    return idle
}

// No WebGL, a failed import or a render error: render nothing and leave the
// static layer up.
class BackgroundBoundary extends Component {
    state = { failed: false }

    static getDerivedStateFromError() {
        return { failed: true }
    }

    componentDidCatch(error) {
        console.warn('Background unavailable; showing the static backdrop.', error)
        this.props.onError()
    }

    render() {
        return this.state.failed ? null : this.props.children
    }
}

// Commits together with the loaded module (same Suspense boundary).
function Mounted({ onMount }) {
    useEffect(() => onMount(), [onMount])
    return null
}

export default function ShaderBackdrop({ onSettled }) {
    const { theme, grain, background } = useContext(ModeContext)
    const idle = useIdle()

    // Page prefetch waits for the first background only, once per page load.
    const settledCalled = useRef(false)
    const handleSettled = useCallback(() => {
        if (settledCalled.current) return
        settledCalled.current = true
        onSettled?.()
    }, [onSettled])

    // Keyed: picking another background starts its slot afresh (static layer,
    // load, fade in).
    return (
        <BackgroundSlot
            key={background}
            background={background}
            theme={theme}
            grain={grain}
            idle={idle}
            onSettled={handleSettled}
        />
    )
}

function BackgroundSlot({ background, theme, grain, idle, onSettled }) {
    const Background = getBackground(background)
    const boxRef = useRef(null)
    const readyCalled = useRef(false)

    const [confirmed, setConfirmed] = useState(false) // the module drew its first frame
    const [timedOut, setTimedOut] = useState(false) // it mounted but never said so
    const [failed, setFailed] = useState(false)
    const [lost, setLost] = useState(false)
    const [faded, setFaded] = useState(false)

    const visible = (confirmed || timedOut) && !lost && !failed
    const showStatic = !(visible && faded && confirmed)

    const handleReady = useCallback(() => {
        if (readyCalled.current) return
        readyCalled.current = true
        afterTwoFrames(() => setConfirmed(true))
    }, [])

    const handleMounted = useCallback(() => {
        const id = setTimeout(() => setTimedOut(true), READY_FALLBACK_MS)
        return () => clearTimeout(id)
    }, [])

    const handleError = useCallback(() => setFailed(true), [])

    // Context loss, for any canvas inside the box. The events don't bubble, so
    // listen in the capture phase. Asking for the context back
    // (preventDefault) is the module's call; this only swaps layers.
    useEffect(() => {
        const box = boxRef.current
        let cancel = () => {}
        const onLost = () => {
            cancel()
            setLost(true)
            setFaded(false)
        }
        const onRestored = () => {
            cancel()
            cancel = afterTwoFrames(() => setLost(false))
        }
        box.addEventListener('webglcontextlost', onLost, true)
        box.addEventListener('webglcontextrestored', onRestored, true)
        return () => {
            cancel()
            box.removeEventListener('webglcontextlost', onLost, true)
            box.removeEventListener('webglcontextrestored', onRestored, true)
        }
    }, [])

    // The fade finishes on transitionend. The transition only starts at the
    // next style recalc, which a long task (a shader compiling) can hold back,
    // so the backstop, for when no transition runs at all (transitions
    // disabled), is generous: by then the background is opaque over the
    // static layer anyway.
    useEffect(() => {
        if (!visible || faded) return undefined
        const id = setTimeout(() => setFaded(true), FADE_BACKSTOP_MS)
        return () => clearTimeout(id)
    }, [visible, faded])

    const handleTransitionEnd = (event) => {
        if (event.target === event.currentTarget && event.propertyName === 'opacity' && visible) {
            setFaded(true)
        }
    }

    // Tell the app once the background has come up or given up, so it can
    // start lower-priority work (page prefetch).
    const settled = confirmed || timedOut || failed
    useEffect(() => {
        if (settled) onSettled()
    }, [settled, onSettled])

    // Once faded in, the wrapper has no inline style and the static layer is
    // gone, so the steady-state paint is the background alone.
    let revealStyle
    if (!visible) revealStyle = { opacity: 0 }
    else if (!faded) revealStyle = { opacity: 1, transition: `opacity ${FADE_MS}ms ease` }

    return (
        <div className='fixed p-5 w-full h-full'>
            <div
                ref={boxRef}
                className='relative w-full h-full overflow-hidden'
                style={{
                    userSelect: 'none',
                    pointerEvents: 'none',
                    border: '1px solid',
                    borderColor: theme === 'dark' ? 'gray' : '#000000',
                }}
            >
                {showStatic && (
                    <div
                        className='absolute inset-0'
                        style={{ background: staticBackdrops[background][theme][grain ? 'grain' : 'noGrain'] }}
                    />
                )}
                {idle && (
                    <div className='absolute inset-0' style={revealStyle} onTransitionEnd={handleTransitionEnd}>
                        <BackgroundBoundary onError={handleError}>
                            <Suspense fallback={null}>
                                <Background theme={theme} grain={grain} onReady={handleReady} />
                                <Mounted onMount={handleMounted} />
                            </Suspense>
                        </BackgroundBoundary>
                    </div>
                )}
            </div>
        </div>
    )
}
