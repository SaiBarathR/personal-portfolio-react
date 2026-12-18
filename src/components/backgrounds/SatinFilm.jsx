import { createFilmBackground } from './filmBackground';

// Satin: a sheet of satin filling the frame, long folds drifting diagonally
// and one softbox streak rolling along their crests. Rendered in Blender.
const SatinFilm = createFilmBackground({
    name: 'satin',
    range: { dark: [13, 110], light: [222, 255] },
    focus: [0.5, 0.5],
});

export default SatinFilm;
