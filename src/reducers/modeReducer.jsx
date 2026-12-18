export function modeReducer(state, action) {
    switch (action.type) {
        // The visitor picked a theme with the site's own toggle.
        case 'SET_THEME':
            return { ...state, theme: action.theme, themePicked: true };
        // The OS colour scheme changed. Follow it unless the visitor has picked.
        case 'SYSTEM_THEME':
            if (state.themePicked || state.theme === action.theme) return state;
            return { ...state, theme: action.theme };
        case 'TOGGLE_GRAIN':
            return { ...state, grain: !state.grain };
        case 'SET_BACKGROUND':
            return { ...state, background: action.background };
        case 'TOGGLE_MONOSPACE':
            return { ...state, monospace: !state.monospace };
        default:
            // Throwing here would unmount the whole app; ignore instead.
            if (import.meta.env.DEV) console.warn(`modeReducer: unhandled action type ${action.type}`);
            return state;
    }
}
