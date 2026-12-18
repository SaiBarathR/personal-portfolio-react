// noGrain text uses mix-blend-difference over this gradient, so keep those
// palettes away from mid-gray: dark sets stay below ~#4a4a4a and light sets
// above ~#d5d5d5. Grain mode uses solid text colors instead (halftone dither
// + difference blend speckles glyphs), so the grain palettes can sit midtone.
export const colorSets = {
    dark: {
        grain: {
            color1: '#0d0d0d',
            color2: '#6e706e',
            color3: '#141414'
        },
        noGrain: {
            color1: '#000000',
            color2: '#2b2b2b',
            color3: '#2b2b2b'
        }
    },
    light: {
        grain: {
            color1: '#dedada',
            color2: '#ffffff',
            color3: '#efecec'
        },
        noGrain: {
            color1: '#a1a1a1',
            color2: '#e6e6e6',
            color3: '#e6e6e6'
        }
    }
};

// What ShaderBackdrop paints while the animated background is not on screen:
// before it has loaded, without WebGL, or while its context is lost. Sampled
// from frozen frames of the wave above at 1280x720; it runs dark to light from
// the top-right corner. Grain mode's halftone can't be drawn in CSS, so those
// are plain gradients of the same tones. Retune these if the background changes.
export const staticBackdrops = {
    dark: {
        grain: 'linear-gradient(to bottom left, #000000 0%, #030303 45%, #080808 70%, #111111 100%)',
        noGrain: 'linear-gradient(to bottom left, #000000 0%, #060606 25%, #121212 50%, #181818 75%, #1d1d1d 100%)',
    },
    light: {
        grain: 'linear-gradient(to bottom left, #d3c9c8 0%, #e8e2e1 25%, #f6f4f4 50%, #fefdfd 75%, #ffffff 85%)',
        noGrain: 'linear-gradient(to bottom left, #878787 0%, #979797 25%, #aaaaaa 50%, #b4b4b4 75%, #bbbbbb 100%)',
    },
};
