// Shared runner for the fragment-shader backgrounds in this folder (raw WebGL,
// no three.js). One full-screen triangle, a 30 fps clock that stops while the
// tab is hidden, a single still frame under prefers-reduced-motion, and a
// dispose() that gives the WebGL context back straight away.

const MAX_DPR = 1.5;
const FRAME_MS = 1000 / 30;
// The frame every background opens on, and the still shown with reduced motion.
const START_TIME = 40;
const MODE_FADE_SECONDS = 0.45;
const GRAIN_FPS = 12;

const VERTEX = 'attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }';

// Prepended to every fragment shader: the uniforms the runner drives, a hash,
// and finish(), which turns a dark-theme and a light-theme luminance plus a
// grain density into the final colour for the current theme and grain toggle.
export const GLSL_HEADER = /* glsl */ `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 uRes;      // drawing buffer size, px
uniform float uTime;    // seconds
uniform float uTheme;   // 0 dark .. 1 light, eased
uniform float uGrain;   // 0 off .. 1 on, eased
uniform vec3 uPointer;  // xy: eased cursor, 0..1 with y up; z: recent cursor speed, 0..1
uniform float uTick;    // grain frame counter

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

// The grain: a stochastic dither, one sample per buffer pixel. A density is
// the share of pixels that carry a speck (light specks on dark, dark specks
// on light). Specks are dim and uneven, measured against the old
// shadergradient grain (its specks sat around 12-45% grey, not white), but
// monochrome. A little of the smooth image stays underneath so fine detail
// survives the speckle.
vec3 finish(float darkLum, float lightLum, float darkDensity, float lightDensity) {
    // Half an 8-bit step of noise stops the long, shallow gradients banding.
    float v = mix(darkLum, lightLum, uTheme) + (hash12(gl_FragCoord.xy + 7.0) - 0.5) / 255.0;
    if (uGrain > 0.001) {
        vec2 cell = gl_FragCoord.xy + uTick * vec2(37.0, 17.0);
        float n = hash12(cell);
        float k = hash12(cell + 91.7);
        float strength = mix(0.1, 0.46, k * k);
        float darkOut = darkLum * 0.35 + step(n, clamp(darkDensity, 0.0, 1.0)) * strength;
        float lightOut = 1.0 - (1.0 - lightLum) * 0.5 - step(n, clamp(lightDensity, 0.0, 1.0)) * strength * 1.15;
        v = mix(v, mix(darkOut, lightOut, uTheme), uGrain);
    }
    return vec3(v);
}
`;

function compile(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error('Background shader failed to compile: ' + log);
    }
    return shader;
}

const UNIFORMS = ['uRes', 'uTime', 'uTheme', 'uGrain', 'uPointer', 'uTick'];

/**
 * Starts a shader background inside `host` (an absolutely positioned box).
 * Returns { setMode(theme, grain), dispose() }.
 *
 * Optional hooks, for backgrounds with inputs of their own (textures):
 * - onBuild(gl, program): after the program links (and after a context restore)
 * - onDraw(gl, frame): before each draw, with the program bound
 * - onDispose(gl): before the context is handed back
 * - onFirstFrame(): once, after the first frame is drawn (the page's
 *   background slot fades the canvas in then)
 * frame = { width, height }, the drawing buffer in pixels.
 * The returned object also has redraw(), for a still frame whose inputs changed.
 */
export function mountShaderCanvas(host, {
    fragment, theme, grain, onBuild, onDraw, onDispose, onFirstFrame,
}) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
        'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
    host.appendChild(canvas);

    const gl = canvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'low-power',
    });
    if (!gl) {
        // No WebGL: leave the page's own flat background showing.
        canvas.remove();
        return { setMode() { }, redraw() { }, dispose() { }, failed: true };
    }

    let program = null;
    let buffer = null;
    let locations = {};

    const build = () => {
        const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
        const fs = compile(gl, gl.FRAGMENT_SHADER, GLSL_HEADER + fragment);
        program = gl.createProgram();
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.bindAttribLocation(program, 0, 'aPos');
        gl.linkProgram(program);
        // The program keeps the compiled code; the shader objects can go now.
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            throw new Error('Background shader failed to link: ' + gl.getProgramInfoLog(program));
        }
        gl.useProgram(program);
        locations = {};
        for (const name of UNIFORMS) locations[name] = gl.getUniformLocation(program, name);

        buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        onBuild?.(gl, program);
    };

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const target = { theme: theme === 'light' ? 1 : 0, grain: grain ? 1 : 0 };
    const mode = { ...target };
    const pointerTarget = { x: 0.5, y: 0.5 };
    const pointer = { x: 0.5, y: 0.5, speed: 0, energy: 0 };
    let rect = null;
    let elapsed = START_TIME;
    let lastFrame = 0;
    let raf = 0;
    let disposed = false;
    let lost = false;

    const draw = () => {
        if (disposed || lost || !canvas.width || !canvas.height) return;
        gl.viewport(0, 0, canvas.width, canvas.height);
        onDraw?.(gl, { width: canvas.width, height: canvas.height });
        gl.uniform2f(locations.uRes, canvas.width, canvas.height);
        gl.uniform1f(locations.uTime, elapsed);
        gl.uniform1f(locations.uTheme, mode.theme);
        gl.uniform1f(locations.uGrain, mode.grain);
        gl.uniform3f(locations.uPointer, pointer.x, pointer.y, pointer.energy);
        gl.uniform1f(locations.uTick, Math.floor(elapsed * GRAIN_FPS) % 1024);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (onFirstFrame) {
            const report = onFirstFrame;
            onFirstFrame = null;
            report();
        }
    };

    const resize = () => {
        rect = host.getBoundingClientRect();
        const scale = Math.min(window.devicePixelRatio || 1, MAX_DPR);
        const width = Math.max(1, Math.round(rect.width * scale));
        const height = Math.max(1, Math.round(rect.height * scale));
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
        }
        // Resizing clears the buffer, so repaint before the browser shows it.
        draw();
    };

    const approach = (from, to, dt, seconds) => from + (to - from) * (1 - Math.exp(-dt / seconds));

    const tick = (now) => {
        raf = requestAnimationFrame(tick);
        const since = now - lastFrame;
        if (since < FRAME_MS - 3) return;
        lastFrame = now;
        // A long gap means the tab was throttled; don't jump the scene forward.
        const dt = Math.min(since, 100) / 1000;
        elapsed += dt;

        const fade = Math.min(1, dt / MODE_FADE_SECONDS);
        mode.theme += Math.sign(target.theme - mode.theme) * Math.min(Math.abs(target.theme - mode.theme), fade);
        mode.grain += Math.sign(target.grain - mode.grain) * Math.min(Math.abs(target.grain - mode.grain), fade);

        pointer.x = approach(pointer.x, pointerTarget.x, dt, 0.9);
        pointer.y = approach(pointer.y, pointerTarget.y, dt, 0.9);
        // Cursor speed rises quickly and settles slowly, like a draught dying down.
        pointer.energy = approach(pointer.energy, pointer.speed, dt, pointer.speed > pointer.energy ? 0.5 : 2.6);
        pointer.speed = approach(pointer.speed, 0, dt, 0.25);
        draw();
    };

    const stop = () => {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
    };

    const start = () => {
        stop();
        if (disposed || lost) return;
        if (reducedMotion.matches || document.hidden) {
            if (reducedMotion.matches) {
                mode.theme = target.theme;
                mode.grain = target.grain;
                elapsed = START_TIME;
                pointer.x = pointer.y = 0.5;
                pointer.energy = 0;
            }
            draw();
            return;
        }
        lastFrame = performance.now() - FRAME_MS;
        raf = requestAnimationFrame(tick);
    };

    let lastMove = null;
    const onPointerMove = (event) => {
        if (!rect || !rect.width || !rect.height) return;
        pointerTarget.x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
        pointerTarget.y = 1 - Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
        if (lastMove) {
            const dt = Math.max(1, event.timeStamp - lastMove.t);
            const dist = Math.hypot(event.clientX - lastMove.x, event.clientY - lastMove.y);
            // About 1.5 px/ms (a brisk sweep) saturates it.
            pointer.speed = Math.max(pointer.speed, Math.min(1, dist / dt / 1.5));
        }
        lastMove = { x: event.clientX, y: event.clientY, t: event.timeStamp };
    };

    const onContextLost = (event) => {
        event.preventDefault();
        lost = true;
        stop();
    };
    const onContextRestored = () => {
        lost = false;
        build();
        start();
    };

    try {
        build();
    } catch (error) {
        // A driver that rejects the shader must not take the page down with it:
        // drop the canvas and let the page's flat background show.
        console.warn(error);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        canvas.remove();
        return { setMode() { }, redraw() { }, dispose() { }, failed: true };
    }
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    document.addEventListener('visibilitychange', start);
    reducedMotion.addEventListener('change', start);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);
    start();

    return {
        setMode(nextTheme, nextGrain) {
            target.theme = nextTheme === 'light' ? 1 : 0;
            target.grain = nextGrain ? 1 : 0;
            // The loop eases towards the target; a still frame has to be redrawn.
            if (!raf) start();
        },
        redraw() {
            if (!raf) draw();
        },
        dispose() {
            if (disposed) return;
            stop();
            disposed = true;
            observer.disconnect();
            document.removeEventListener('visibilitychange', start);
            reducedMotion.removeEventListener('change', start);
            window.removeEventListener('pointermove', onPointerMove);
            canvas.removeEventListener('webglcontextlost', onContextLost);
            canvas.removeEventListener('webglcontextrestored', onContextRestored);
            if (!lost) {
                onDispose?.(gl);
                gl.deleteBuffer(buffer);
                gl.deleteProgram(program);
            }
            // Browsers cap live WebGL contexts and only free them on GC; hand it back now.
            gl.getExtension('WEBGL_lose_context')?.loseContext();
            canvas.remove();
        },
    };
}
