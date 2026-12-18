// The page backgrounds, picked in the sidebar. Each entry is lazy-loaded, so only the
// background on screen is downloaded. Every module default-exports
// `function XBackground({ theme, grain })` (theme: "dark" | "light", grain:
// boolean) and renders something that fills its parent (absolute inset-0).
export const DEFAULT_BACKGROUND = 'komorebi'

export const backgrounds = {
    komorebi: { label: 'Komorebi', load: () => import('./Komorebi') },
    satin: { label: 'Satin', load: () => import('./SatinFilm') },
}

const STORAGE_KEY = 'bg'
const isKnown = (key) => Object.prototype.hasOwnProperty.call(backgrounds, key || '')

// `?bg=<key>` wins and is remembered, because the site's nav links drop the query.
export function readBackgroundKey() {
    try {
        const fromQuery = new URLSearchParams(window.location.search).get('bg')
        if (isKnown(fromQuery)) {
            localStorage.setItem(STORAGE_KEY, fromQuery)
            return fromQuery
        }
        const saved = localStorage.getItem(STORAGE_KEY)
        if (isKnown(saved)) return saved
    } catch {
        // Storage can be blocked (private mode); fall through to the default.
    }
    return DEFAULT_BACKGROUND
}

export function saveBackgroundKey(key) {
    try {
        localStorage.setItem(STORAGE_KEY, key)
        // Keep a `?bg=` already in the address bar in step, or a reload would undo the pick.
        const url = new URL(window.location.href)
        if (url.searchParams.has('bg')) {
            url.searchParams.set('bg', key)
            window.history.replaceState(window.history.state, '', url)
        }
    } catch {
        // Not persisted; the pick still applies for this page view.
    }
}
