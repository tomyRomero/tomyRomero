import { useEffect, useRef, useState } from 'react';
import { afterLoad, getGL, nextIdle } from './gl';

// Dispatched on a canvas, it fills this with what is drawn along the window's top and
// bottom. The canvas keeps nothing: it is drawn again and read in the same breath.
export type Edges = { top?: Uint8Array; bottom?: Uint8Array };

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
    const edges = (e: Event) => {
      if (!scene.current || !gl) return;
      scene.current.draw();
      const { top, height } = canvas.getBoundingClientRect();
      const at = (y: number) => {
        const color = new Uint8Array(4), row = Math.round((1 - (y - top) / height) * canvas.height);
        gl!.readPixels(canvas.width >> 1, Math.max(0, Math.min(canvas.height - 1, row)), 1, 1, gl!.RGBA, gl!.UNSIGNED_BYTE, color);
        return color;
      };
      Object.assign((e as CustomEvent<Edges>).detail, { top: at(1), bottom: at(window.innerHeight - 1) });
    };
    window.addEventListener('resize', resize);
    canvas.addEventListener('edges', edges);
    canvas.addEventListener('webglcontextlost', lost);
    return () => {
      gone = true;
      cancel();
      clearTimeout(settled);
      release();
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('edges', edges);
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
