// Sizes for the Live contact sheet, and the key that names one frame on it.

/** Every frame sits in the same 16:10 cell, on the sheet and on the stage. */
export const CELL_RATIO = 1.6;

export const keyOf = (f) => `${f.p}:${f.m}`;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// Width of one thin uppercase letter, in em. Slightly generous on purpose.
const CHAR_EM = 0.7;

/**
 * Sizes for the sheet, from the box it has to fit: nine rows, nothing scrolls.
 * `beside` puts each name to the right of its strip; otherwise it sits above.
 */
export function sheetLayout(box, projects, beside) {
    const rowH = box.h / projects.length;
    const most = Math.max(...projects.map((p) => p.media.length));

    if (beside) {
        const numW = box.w < 640 ? 24 : 38;
        const gap = clamp(Math.round(rowH * 0.085), 3, 9);
        const cellH = Math.floor(Math.min(rowH * 0.8, ((box.w * 0.66 - numW) / most - gap) / CELL_RATIO));
        const cellW = Math.round(cellH * CELL_RATIO);
        // One size for every name: the largest that clears the longest strip.
        const room = (p) => box.w - numW - p.media.length * (cellW + gap) - 20;
        const font = Math.min(rowH * 0.5, ...projects.map((p) => room(p) / (CHAR_EM * p.name.length)));
        return { rowH, numW, gap, cellW, cellH, font: Math.max(11, Math.floor(font)), sub: rowH >= 66 };
    }

    const gap = box.w < 420 ? 3 : 5;
    const labelH = clamp(Math.round(rowH * 0.27), 14, 26);
    const cellW = Math.floor(Math.min((box.w - (most - 1) * gap) / most, (rowH - labelH - 14) * CELL_RATIO));
    return {
        rowH,
        numW: 0,
        gap,
        cellW,
        cellH: Math.round(cellW / CELL_RATIO),
        labelH,
        font: Math.round(labelH * 0.92),
        sub: false,
    };
}
