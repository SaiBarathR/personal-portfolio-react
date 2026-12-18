import { createElement, useEffect, useRef } from 'react';
import { mountShaderCanvas } from './shaderCanvas';

// Backgrounds rendered offline in Blender (Cycles, 10 s seamless loops) and
// played back as video. Each frame goes through the same finish() as the
// shader backgrounds, so the grain, the theme fade and the no-grain contrast
// rule match them exactly. Only the current theme's video is downloaded; the
// other one loads when the theme changes.

// The renders are 16:9.
const REF_ASPECT = 16 / 9;

// With grain off the page text is drawn with mix-blend-difference, so the
// dark theme has to stay below about #4a for it to read.
const DARK_CAP = 0x4a / 255;

/**
 * The part of a 16:9 frame to show in a width x height box ("cover"), keeping
 * `focus` (0..1 across, 0..1 down) in view. Screen point s (0..1, y down)
 * shows frame point offset + s * shown.
 */
function coverCrop(width, height, focus) {
    const aspect = width / height;
    const shown = aspect < REF_ASPECT ? [aspect / REF_ASPECT, 1] : [1, REF_ASPECT / aspect];
    return {
        shown,
        offset: [(1 - shown[0]) * focus[0], (1 - shown[1]) * focus[1]],
    };
}

// tone(dark, light): the render's grey for each theme -> finish(). uRange is
// the renders' dark lo, dark hi, light lo, light hi. Grain density follows the
// light: dense specks where the dark render is bright, sparse ones where the
// light render is brightest.
const TONE_GLSL = /* glsl */ `
uniform vec4 uRange;
uniform float uDarkCap;

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

vec3 tone(float dark, float light) {
    float nd = clamp((dark - uRange.x) / (uRange.y - uRange.x), 0.0, 1.0);
    float nl = clamp((light - uRange.z) / (uRange.w - uRange.z), 0.0, 1.0);
    // Grain off: squeeze the dark highlights under the cap, keep the blacks.
    float capped = uRange.x + (dark - uRange.x) * (uDarkCap - uRange.x) / (uRange.y - uRange.x);
    float darkLum = mix(min(dark, capped), dark, uGrain);
    return finish(darkLum, light, 0.02 + 0.5 * pow(nd, 1.15), 0.14 - 0.12 * nl);
}
`;

function setToneUniforms(gl, program, range) {
    gl.uniform4f(gl.getUniformLocation(program, 'uRange'), range.dark[0] / 255, range.dark[1] / 255,
        range.light[0] / 255, range.light[1] / 255);
    gl.uniform1f(gl.getUniformLocation(program, 'uDarkCap'), DARK_CAP);
}

// Above this many device pixels across, the 1080p file is worth its bytes.
const HD_WIDTH = 1400;

const FRAGMENT = TONE_GLSL + /* glsl */ `
uniform sampler2D uDark;
uniform sampler2D uLight;
uniform vec4 uCrop;    // shown.xy, offset.xy, in frame units (y down)
uniform vec4 uTexel;   // 1 / dark texture size, 1 / light texture size

// 8-bit video bands in long dark gradients. Average a few samples around the
// pixel when they all sit within a couple of steps of it: flat areas smooth
// out, edges stay sharp.
float frame(sampler2D tex, vec2 uv, vec2 texel) {
    float c = luma(texture2D(tex, uv).rgb);
    float angle = hash12(gl_FragCoord.xy) * 6.2831853;
    float radius = 6.0 + 8.0 * hash12(gl_FragCoord.yx + 3.1);
    float sum = c;
    float spread = 0.0;
    for (int i = 0; i < 4; i++) {
        float a = angle + float(i) * 1.5707963;
        float s = luma(texture2D(tex, uv + vec2(cos(a), sin(a)) * radius * texel).rgb);
        sum += s;
        spread = max(spread, abs(s - c));
    }
    return spread < 3.0 / 255.0 ? sum / 5.0 : c;
}

void main() {
    vec2 screen = vec2(gl_FragCoord.x / uRes.x, 1.0 - gl_FragCoord.y / uRes.y);
    vec2 uv = uCrop.zw + screen * uCrop.xy;

    float dark = uRange.x;
    float light = uRange.z;
    if (uTheme < 0.999) dark = frame(uDark, uv, uTexel.xy);
    if (uTheme > 0.001) light = frame(uLight, uv, uTexel.zw);

    gl_FragColor = vec4(tone(dark, light), 1.0);
}
`;

const THEMES = ['dark', 'light'];

function pickHeight(host) {
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    return host.getBoundingClientRect().width * scale > HD_WIDTH ? 1080 : 720;
}

/**
 * name: file prefix under /backgrounds ("satin" -> satin-dark-1080.mp4,
 * satin-dark-poster.webp, ...). range: [lo, hi] grey levels of the dark and
 * light renders (0..255). focus: what to keep in view when cropping.
 */
export function createFilmBackground({ name, range, focus }) {
    return function FilmBackground({ theme, grain, onReady }) {
        const hostRef = useRef(null);
        const apiRef = useRef(null);
        const modeRef = useRef({ theme, grain });
        modeRef.current = { theme, grain };
        const readyRef = useRef(onReady);
        readyRef.current = onReady;

        useEffect(() => {
            const host = hostRef.current;
            const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
            const saveData = navigator.connection?.saveData === true;
            const height = pickHeight(host);
            // Per theme: { video, poster, texture, size, time, hasFrame }
            const layers = { dark: {}, light: {} };
            let shown = modeRef.current.theme === 'light' ? 'light' : 'dark';
            let gl = null;
            let locations = {};
            let disposed = false;
            let reported = false;

            const motionAllowed = () => !reducedMotion.matches && !saveData && !document.hidden;

            const upload = (key, source, width, h) => {
                const layer = layers[key];
                if (!gl || !layer.texture) return;
                gl.activeTexture(key === 'dark' ? gl.TEXTURE0 : gl.TEXTURE1);
                gl.bindTexture(gl.TEXTURE_2D, layer.texture);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
                layer.size = [width, h];
                // The first real picture: the slot may fade us in after this draw.
                if (!reported) {
                    reported = true;
                    requestAnimationFrame(() => {
                        if (!disposed) readyRef.current?.();
                    });
                }
            };

            const makeTexture = (key) => {
                const texture = gl.createTexture();
                gl.activeTexture(key === 'dark' ? gl.TEXTURE0 : gl.TEXTURE1);
                gl.bindTexture(gl.TEXTURE_2D, texture);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                // Until the poster arrives: one pixel of the render's black.
                const grey = key === 'dark' ? range.dark[0] : range.light[0];
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
                    new Uint8Array([grey, grey, grey, 255]));
                layers[key].texture = texture;
                layers[key].size = [1, 1];
            };

            const loadPoster = (key) => {
                const layer = layers[key];
                if (layer.poster) return layer.poster;
                const img = new Image();
                img.decoding = 'async';
                img.src = `/backgrounds/${name}-${key}-poster.webp`;
                layer.poster = img.decode().then(() => {
                    // A video frame may have beaten it here.
                    if (disposed || layer.hasFrame) return;
                    upload(key, img, img.naturalWidth, img.naturalHeight);
                    scene.redraw();
                }, () => { });
                return layer.poster;
            };

            const startVideo = (key) => {
                const layer = layers[key];
                if (!motionAllowed()) return;
                if (!layer.video) {
                    const video = document.createElement('video');
                    video.muted = true;
                    video.loop = true;
                    video.playsInline = true;
                    video.setAttribute('playsinline', '');
                    video.setAttribute('aria-hidden', 'true');
                    video.preload = 'auto';
                    // Kept in the page, under the canvas: browsers may stop
                    // decoding a video that is not rendered, and without WebGL
                    // this is what shows.
                    video.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;'
                        + `object-position:${focus[0] * 100}% ${focus[1] * 100}%;pointer-events:none;opacity:0`;
                    video.src = `/backgrounds/${name}-${key}-${height}.mp4`;
                    host.insertBefore(video, host.firstChild);
                    layer.video = video;
                }
                // Under the opaque canvas this costs nothing to show.
                layer.video.style.opacity = key === shown ? '1' : '0';
                layer.video.play().catch(() => { });
            };

            const stopVideo = (key) => layers[key].video?.pause();

            const scene = mountShaderCanvas(host, {
                fragment: FRAGMENT,
                ...modeRef.current,
                onBuild(context, program) {
                    gl = context;
                    for (const n of ['uDark', 'uLight', 'uCrop', 'uTexel']) {
                        locations[n] = gl.getUniformLocation(program, n);
                    }
                    gl.uniform1i(locations.uDark, 0);
                    gl.uniform1i(locations.uLight, 1);
                    setToneUniforms(gl, program, range);
                    // Fresh textures after a context loss: start again from the posters.
                    for (const key of THEMES) {
                        makeTexture(key);
                        layers[key].hasFrame = false;
                        layers[key].time = undefined;
                        if (layers[key].poster) {
                            layers[key].poster = null;
                            loadPoster(key);
                        }
                    }
                },
                onDraw(context, frame) {
                    for (const key of THEMES) {
                        const layer = layers[key];
                        const { video } = layer;
                        // Upload only when the video has moved on to a new frame.
                        if (video && video.readyState >= 2 && video.videoWidth && video.currentTime !== layer.time) {
                            layer.time = video.currentTime;
                            layer.hasFrame = true;
                            upload(key, video, video.videoWidth, video.videoHeight);
                        }
                    }
                    const crop = coverCrop(frame.width, frame.height, focus);
                    gl.uniform4f(locations.uCrop, crop.shown[0], crop.shown[1], crop.offset[0], crop.offset[1]);
                    const d = layers.dark.size;
                    const l = layers.light.size;
                    gl.uniform4f(locations.uTexel, 1 / d[0], 1 / d[1], 1 / l[0], 1 / l[1]);
                    // Units can be rebound by an upload; pin them for the draw.
                    gl.activeTexture(gl.TEXTURE0);
                    gl.bindTexture(gl.TEXTURE_2D, layers.dark.texture);
                    gl.activeTexture(gl.TEXTURE1);
                    gl.bindTexture(gl.TEXTURE_2D, layers.light.texture);
                },
                onDispose(context) {
                    for (const key of THEMES) {
                        if (layers[key].texture) context.deleteTexture(layers[key].texture);
                    }
                },
            });

            loadPoster(shown);
            startVideo(shown);

            const show = (key, nextGrain) => {
                const previous = shown;
                shown = key;
                loadPoster(key).then(() => {
                    if (disposed || shown !== key) return;
                    startVideo(key);
                    scene.setMode(key, nextGrain);
                    if (previous !== key) {
                        // Let the fade finish, then stop decoding the old one.
                        setTimeout(() => {
                            if (disposed || shown === previous) return;
                            stopVideo(previous);
                            if (layers[previous].video) layers[previous].video.style.opacity = '0';
                        }, 600);
                    }
                });
            };

            const onVisibility = () => {
                if (motionAllowed()) startVideo(shown);
                else THEMES.forEach(stopVideo);
            };
            document.addEventListener('visibilitychange', onVisibility);
            reducedMotion.addEventListener('change', onVisibility);

            apiRef.current = {
                setMode(nextTheme, nextGrain) {
                    const key = nextTheme === 'light' ? 'light' : 'dark';
                    if (key === shown) scene.setMode(key, nextGrain);
                    else show(key, nextGrain);
                },
            };

            return () => {
                disposed = true;
                apiRef.current = null;
                document.removeEventListener('visibilitychange', onVisibility);
                reducedMotion.removeEventListener('change', onVisibility);
                scene.dispose();
                for (const key of THEMES) {
                    const { video } = layers[key];
                    if (!video) continue;
                    video.pause();
                    // Drop the source so the browser frees the decoder now.
                    video.removeAttribute('src');
                    video.load();
                    video.remove();
                }
            };
        }, []);

        useEffect(() => {
            apiRef.current?.setMode(theme, grain);
        }, [theme, grain]);

        return createElement('div', { ref: hostRef, className: 'absolute inset-0 overflow-hidden' });
    };
}
