import { useReducer, useEffect } from 'react';
import { ModeContext } from './ModeContext';
import { modeReducer } from '../reducers/modeReducer';
import { readBackgroundKey, saveBackgroundKey } from '../components/backgrounds/registry';

// Storage can be unavailable (blocked cookies, some private modes); the site
// still works, it just doesn't remember.
const read = (key) => {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
};
const write = (key, value) => {
    try {
        localStorage.setItem(key, String(value));
    } catch {
        // not persisted
    }
};

const darkScheme = () => window.matchMedia?.('(prefers-color-scheme: dark)');

// 'theme' is saved only when the visitor picks one with the site's toggle, so a
// saved value means "picked" and the OS is no longer followed. Until then the
// site follows the OS, live. Builds before this one saved the theme on every
// visit; those values are kept as picks, which is how they behaved before.
function initialState() {
    const saved = read('theme');
    const picked = saved === 'dark' || saved === 'light';
    const grain = read('grain');
    return {
        theme: picked ? saved : darkScheme()?.matches ? 'dark' : 'light',
        themePicked: picked,
        grain: grain !== null ? grain === 'true' : true,
        monospace: read('monospace') === 'true',
        background: readBackgroundKey(),
    };
}

export function ModeProvider({ children }) {
    const [state, dispatch] = useReducer(modeReducer, undefined, initialState);

    useEffect(() => {
        const mediaQuery = darkScheme();
        if (!mediaQuery?.addEventListener) return undefined;
        const changeHandler = (event) => dispatch({ type: 'SYSTEM_THEME', theme: event.matches ? 'dark' : 'light' });
        mediaQuery.addEventListener('change', changeHandler);
        return () => mediaQuery.removeEventListener('change', changeHandler);
    }, []);

    useEffect(() => {
        if (state.themePicked) write('theme', state.theme);
    }, [state.theme, state.themePicked]);

    useEffect(() => {
        write('grain', state.grain);
    }, [state.grain]);

    useEffect(() => {
        write('monospace', state.monospace);
    }, [state.monospace]);

    useEffect(() => {
        saveBackgroundKey(state.background);
    }, [state.background]);

    return (
        <ModeContext.Provider value={{ ...state, dispatch }}>
            {children}
        </ModeContext.Provider>
    );
}
