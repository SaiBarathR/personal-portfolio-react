// What ShaderBackdrop paints while a background is not on screen: before it
// has loaded, without WebGL, or while its context is lost. Sampled from each
// background's opening frame at 1280x720, as the mean grey of five bands
// along the direction it changes most (Komorebi brightens towards the
// lower right, Satin's highlight sits top right). Grain mode's speckle can't
// be drawn in CSS, so those are plain gradients of the same mean tones.
// Retune these if a background changes.
export const staticBackdrops = {
    komorebi: {
        dark: {
            grain: 'linear-gradient(to bottom right, #030303 10%, #080808 30%, #0c0c0c 50%, #141414 70%, #161616 90%)',
            noGrain: 'linear-gradient(to bottom right, #040404 10%, #0b0b0b 30%, #101010 50%, #1a1a1a 70%, #1c1c1c 90%)',
        },
        light: {
            grain: 'linear-gradient(to bottom right, #e3e3e3 10%, #e5e5e5 30%, #e7e7e7 50%, #ebebeb 70%, #ececec 90%)',
            noGrain: 'linear-gradient(to bottom right, #d8d8d8 10%, #dbdbdb 30%, #dedede 50%, #e2e2e2 70%, #e4e4e4 90%)',
        },
    },
    satin: {
        dark: {
            grain: 'linear-gradient(to bottom left, #262626 10%, #121212 30%, #141414 50%, #0d0d0d 70%, #050505 90%)',
            noGrain: 'linear-gradient(to bottom left, #2e2e2e 10%, #1a1a1a 30%, #1c1c1c 50%, #141414 70%, #0d0d0d 90%)',
        },
        light: {
            grain: 'linear-gradient(to bottom left, #f4f4f4 10%, #f0f0f0 30%, #f1f1f1 50%, #ededed 70%, #e7e7e7 90%)',
            noGrain: 'linear-gradient(to bottom left, #f2f2f2 10%, #ececec 30%, #eeeeee 50%, #e8e8e8 70%, #e1e1e1 90%)',
        },
    },
};
