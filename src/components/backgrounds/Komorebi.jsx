import { useEffect, useRef } from 'react';
import { mountShaderCanvas } from './shaderCanvas';

// Komorebi: sunlight through a window and the leaves outside it, falling on
// a wall. The window's uprights stay upright and its rails slope with the
// sun; three depths of foliage cast shadows that are sharper the nearer the
// leaves are to the wall. Leaves stir on their own, a passing cloud dims the
// light now and then, and moving the cursor is a breath of wind.
const FRAGMENT = /* glsl */ `
const float TAU = 6.2831853;

float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
               mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}

// The two boughs of one depth of foliage, reaching down across the window
// from its upper right. Returns how leafy the spot is (0..1) with the angle
// of the nearest bough and the side of it the spot is on; 'wood' is the
// bough's own shadow, as the light it lets through.
float boughs(vec2 pos, float seed, float blur, out float angle, out float side, out float wood) {
    float canopy = 0.0;
    angle = 4.0;
    side = 1.0;
    wood = 1.0;
    for (int k = 0; k < 2; k++) {
        float fk = float(k);
        float h = hash12(vec2(seed, fk * 7.7 + 1.3));
        float ang = mix(3.55, 4.25, h);
        vec2 dir = vec2(cos(ang), sin(ang));
        vec2 r = pos - vec2(0.34 + 0.2 * fk - 0.3 * h, 0.5);
        float along = dot(r, dir);
        float across = dot(r, vec2(-dir.y, dir.x))
            + 0.04 * sin(along * 6.0 + h * TAU) + 0.012 * sin(along * 17.0 + fk * 2.0);
        float reach = mix(0.75, 1.05, fract(h * 13.7));
        float m = exp(-across * across / 0.011)
            * smoothstep(0.0, 0.15, along) * (1.0 - smoothstep(reach - 0.25, reach, along));
        if (m > canopy) {
            canopy = m;
            angle = ang;
            side = across < 0.0 ? -1.0 : 1.0;
        }
        float thick = mix(0.006, 0.0012, clamp(along / reach, 0.0, 1.0));
        wood = min(wood, smoothstep(-blur, blur, max(abs(across) - thick, along - reach)));
    }
    return canopy;
}

// One depth of foliage: how much light it blocks. Leaves sit one per grid
// cell ('scale' cells per unit) but only along the boughs, angled off them
// the way they grow, so the shadow reads as branches and not as a pattern.
// 'blur' is the penumbra in units.
float foliage(vec2 p, float scale, float blur, float seed, float t, float wind) {
    float angle;
    float side;
    float open;
    boughs(p, seed, blur, angle, side, open);

    vec2 q = p * scale;
    vec2 ip = floor(q);
    vec2 fp = fract(q);
    float b = blur * scale;
    for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 id = ip + g + seed;
            float h1 = hash12(id);
            float h2 = hash12(id + 31.7);
            float h3 = hash12(id + 73.1);
            float h4 = hash12(id + 113.3);
            vec2 c = g + 0.5 + (vec2(h2, h3) - 0.5) * 0.9;
            // Everything about a leaf is decided where it is attached, so no
            // leaf is ever cut in two by a change of bough.
            float unused;
            float canopy = boughs((ip + c) / scale, seed, blur, angle, side, unused);
            // Fewer leaves out towards the edge of the canopy.
            float grows = step(h1 * 0.72 + 0.08, canopy);
            // Angled off the bough, turning a little on the stem.
            float turn = sin(t * (0.9 + h3) + h4 * TAU) * (0.12 + 0.3 * wind);
            float a = angle - 1.5708 + side * (0.45 + 0.55 * h4) + (h2 - 0.5) * 0.5 + turn;
            float ca = cos(a);
            float sa = sin(a);
            vec2 d = fp - c;
            d = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);
            float len = mix(0.5, 0.78, h4);
            float wid = len * mix(0.2, 0.3, h1);
            float y = d.y / len;
            // Pointed at both ends, widest in the middle.
            float sd = abs(d.x) - wid * (1.0 - y * y);
            open *= 1.0 - grows * (1.0 - smoothstep(-b, b, sd));
        }
    }
    return 1.0 - open;
}

// Signed distance to the lit panes of one window (negative inside the light).
float windowPanes(vec2 w, vec2 size, float bar) {
    vec2 e = abs(w) - size;
    float box = max(e.x, e.y);
    float bars = min(abs(w.x) - bar, abs(abs(w.y) - size.y / 3.0) - bar);
    return max(box, -bars);
}

void main() {
    float unit = sqrt(uRes.x * uRes.y);
    vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / unit;
    vec2 extent = uRes / unit;
    vec2 lean = uPointer.xy - 0.5;
    float wind = uPointer.z;
    float t = uTime;

    // The window: sheared so the rails fall away from the sun.
    const float SLOPE = -0.42;
    vec2 centre = vec2(0.13 * extent.x, -0.01) + lean * 0.012;
    vec2 w = p - centre;
    w.y -= SLOPE * w.x;
    vec2 size = vec2(0.235, 0.31);
    // The penumbra widens the further the light has travelled along the wall.
    float soft = mix(0.004, 0.016, smoothstep(-0.3, 0.9, w.x));
    float sd = windowPanes(w, size, 0.011);
    // A second window further along, mostly out of frame.
    sd = min(sd, windowPanes(w - vec2(0.66, 0.0), size, 0.011));
    float pane = 1.0 - smoothstep(-soft, soft, sd);

    float shade = 0.0;
    if (pane > 0.002) {
        // Whole boughs sway together; the far ones move more on the wall.
        vec2 sway = vec2(sin(t * 0.33 + p.y * 2.0), 0.4 * sin(t * 0.47 + p.x * 3.0));
        float reach = 0.008 * (1.0 + 2.0 * wind);
        vec2 f = p - centre;
        float nearLeaves = foliage(f + lean * 0.02 + sway * reach, 15.0, 0.006, 3.0, t, wind);
        float midLeaves = foliage(f + vec2(0.08, 0.03) + lean * 0.035 + sway.yx * reach * 1.6, 11.0, 0.016, 11.0, t * 0.8, wind);
        float farLeaves = foliage(f + vec2(-0.1, -0.02) + lean * 0.05 + sway * reach * 2.4, 7.0, 0.04, 23.0, t * 0.6, wind);
        shade = 1.0 - (1.0 - 0.88 * nearLeaves) * (1.0 - 0.66 * midLeaves) * (1.0 - 0.42 * farLeaves);
    }

    // A cloud crossing the sun every so often.
    float sun = 0.82 + 0.18 * smoothstep(0.25, 0.7, valueNoise(vec2(t * 0.035, 3.7)));
    float light = pane * (1.0 - shade) * sun;
    // Brighter near the glass, falling off down the wall.
    light *= 0.86 + 0.14 * smoothstep(-0.4, 0.4, w.y);
    // Light spilling off the lit patch onto the wall around it.
    float spill = (1.0 - smoothstep(-0.2, 0.5, sd)) * 0.1 * sun;
    light = light + spill * (1.0 - light);
    // The wall itself: faintly uneven plaster.
    light *= 0.96 + 0.08 * valueNoise(p * 4.0 + 1.7);

    // No-grain text is difference-blended over this, so dark stays under
    // #4a and light above #d5 (see the text classes in PortfolioContent.jsx).
    float darkLum = 0.014 + 0.25 * light;
    float lightLum = 0.846 + 0.118 * light;
    gl_FragColor = vec4(finish(darkLum, lightLum, 0.018 + 0.5 * light, 0.13 - 0.12 * light), 1.0);
}
`;

export default function KomorebiBackground({ theme, grain, onReady }) {
    const hostRef = useRef(null);
    const sceneRef = useRef(null);
    const modeRef = useRef({ theme, grain });
    modeRef.current = { theme, grain };
    const readyRef = useRef(onReady);
    readyRef.current = onReady;

    useEffect(() => {
        const scene = mountShaderCanvas(hostRef.current, {
            fragment: FRAGMENT,
            ...modeRef.current,
            onFirstFrame: () => readyRef.current?.(),
        });
        sceneRef.current = scene;
        return () => {
            sceneRef.current = null;
            scene.dispose();
        };
    }, []);

    useEffect(() => {
        sceneRef.current?.setMode(theme, grain);
    }, [theme, grain]);

    return <div ref={hostRef} className="absolute inset-0 overflow-hidden" />;
}
