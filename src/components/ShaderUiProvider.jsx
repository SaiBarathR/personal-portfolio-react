import { ShaderGradientCanvas, ShaderGradient } from 'shadergradient'
import { useFrame } from '@react-three/fiber'
import { useCallback, useMemo, useRef } from 'react'
import { colorSets } from '../utils/constants'

// Calls onReady on the first frame after the wave has been drawn. The canvas
// exists (onCreated) a little before shadergradient mounts its mesh, and the
// shader compiles on the first frame that draws it, which is a long task.
// Revealing any earlier would fade in an empty canvas.
function ReportFirstFrame({ onReady }) {
    const done = useRef(false);
    useFrame(({ gl }) => {
        if (done.current || !gl.info.programs?.length) return;
        done.current = true;
        onReady?.();
    });
    return null;
}

// The site's background: shadergradient's wave. ShaderBackdrop loads this one
// module after first paint and renders it inside the bordered box; the contract
// is described there. To change the background, change what this renders.
export default function WaveBackground({ theme, grain, onReady }) {
    const colors = useMemo(() => colorSets[theme][grain ? 'grain' : 'noGrain'], [theme, grain]);

    // Passing onCreated replaces shadergradient's own handler (its rest props
    // are spread after it), which swaps the canvas for an orange "graphics
    // context has been lost" placeholder. Instead, ask for the context back;
    // ShaderBackdrop shows its static layer meanwhile, and three.js rebuilds its
    // GPU state on webglcontextrestored.
    const handleCreated = useCallback(({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (event) => event.preventDefault());
    }, []);

    return (
        <div className='absolute inset-0'>
            <ShaderGradientCanvas pointerEvents={'none'} onCreated={handleCreated}
                style={{
                    userSelect: 'none',
                    transform: 'none',
                    pointerEvents: 'none',
                }}
            >
                <ShaderGradient
                    animate='on'
                    brightness={1.1}
                    cameraZoom={9.1}
                    frameRate={30}
                    envPreset='city'
                    grain={grain ? 'on' : 'off'}
                    positionX={0}
                    positionY={0}
                    positionZ={0}
                    cAzimuthAngle={180}
                    lightType='3d'
                    range='enabled'
                    rangeStart={0}
                    rangeEnd={40}
                    reflection={0.1}
                    rotationX={50}
                    rotationY={0}
                    rotationZ={-60}
                    shader='defaults'
                    type='plane'
                    uAmplitude={2}
                    uDensity={2.5}
                    uFrequency={0}
                    uSpeed={0.35}
                    uStrength={1.3}
                    uTime={3}
                    cPolarAngle={80}
                    wireframe={false}
                    zoomOut={false}
                    toggleAxis={false}
                    cDistance={2}
                    dampingFactor={0.1}
                    control='props'
                    {...colors}
                // urlString='https://www.shadergradient.co/customize?animate=on&axesHelper=off&bgColor1=%23000000&bgColor2=%23000000&brightness=1&cAzimuthAngle=180&cDistance=2.8&cPolarAngle=80&cameraZoom=9.1&color1=%23606080&color2=%238d7dca&color3=%23212121&destination=onCanvas&embedMode=off&envPreset=city&format=gif&fov=45&frameRate=10&gizmoHelper=hide&grain=on&lightType=3d&pixelDensity=1&positionX=0&positionY=0&positionZ=0&range=enabled&rangeEnd=40&rangeStart=0&reflection=0.1&rotationX=50&rotationY=0&rotationZ=-60&shader=defaults&type=waterPlane&uAmplitude=0&uDensity=1.5&uFrequency=0&uSpeed=0.3&uStrength=1.5&uTime=8&wireframe=false'
                />
                <ReportFirstFrame onReady={onReady} />
            </ShaderGradientCanvas>
        </div>
    )
}
