import { useEffect, useRef, useState } from 'react';
import { afterLoad, getGL, nextIdle } from './gl';

export type Scene = { draw: () => void; resize?: () => void; stop?: () => void };

// Compiles the shaders, then returns a function that starts the scene. null if they fail.
export type Build = (gl: WebGL2RenderingContext, canvas: HTMLCanvasElement) => Promise<(() => Scene) | null>;

// A full-size WebGL canvas inside the element that takes `layer`. It starts once the page is
// idle and gives its context back on the way out. onFail lets the caller show a static version.
export function useScene(build: Build, onFail?: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const latest = useRef({ build, onFail });
  latest.current = { build, onFail };
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // A new canvas each time: a released context can't be used again
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
    ref.current!.appendChild(canvas);
    let gl: WebGL2RenderingContext | null = null;
    let gone = false, settled = 0;

    const release = () => {
      scene.current?.stop?.();
      scene.current = null;
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      gl = null;
    };
    const cancel = afterLoad(async () => {
      gl = await getGL(canvas);
      const start = gl && !gone ? await latest.current.build(gl, canvas) : null;
      await nextIdle();
      if (gone || !start) {
        release();
        if (!gone) latest.current.onFail?.();
        return;
      }
      scene.current = start();
      setReady(true);
    });

    // The canvas stretches with the window until the size settles
    const resize = () => {
      clearTimeout(settled);
      settled = window.setTimeout(() => {
        scene.current?.resize?.();
        scene.current?.draw();
      }, 120);
    };
    const lost = (e: Event) => {
      if (!scene.current) return;
      e.preventDefault();
      release();
      latest.current.onFail?.();
    };
    window.addEventListener('resize', resize);
    canvas.addEventListener('webglcontextlost', lost);
    return () => {
      gone = true;
      cancel();
      clearTimeout(settled);
      release();
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.remove();
    };
  }, []);

  // Fades in after the first frame
  const layer = {
    ref,
    'aria-hidden': true,
    style: { position: 'absolute', inset: 0, opacity: ready ? 1 : 0, transition: 'opacity .9s ease' } as const,
  };
  return { layer, scene };
}
