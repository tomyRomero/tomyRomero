'use client';
import { useEffect, useRef } from 'react';
import { still } from '@/components/effects';
import { FULL_VS, fitCanvas, fullscreen, makeProgram, runLoop, uniformsOf, whenLinked } from './gl';
import { useScene } from './useScene';

type Uniforms = Record<string, number | number[]>;

// A wallpaper drawn by one full-screen fragment shader
export default function ShaderWallpaper({ frag, uniforms, fps = 30, maxDpr = 1.5, maxPixels = 3.2e6, onFail }: {
  frag: string;
  uniforms: (t: number) => Uniforms;
  fps?: number;
  maxDpr?: number;
  maxPixels?: number;
  onFail?: () => void;
}) {
  const latest = useRef(uniforms);
  latest.current = uniforms;

  const { layer, scene } = useScene(async (gl, canvas) => {
    const prog = makeProgram(gl, FULL_VS, frag);
    if (!await whenLinked(gl, prog)) return null;
    return () => {
      const vao = fullscreen(gl, prog);
      const loc = uniformsOf(gl, prog);
      let time = 0;
      const draw = () => {
        if (gl.isContextLost()) return;
        fitCanvas(canvas, maxDpr, maxPixels);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(prog);
        gl.uniform2f(loc('uRes'), canvas.width, canvas.height);
        gl.uniform1f(loc('uTime'), time);
        for (const [name, v] of Object.entries(latest.current(time))) {
          if (typeof v === 'number') gl.uniform1f(loc(name), v);
          else if (v.length === 2) gl.uniform2fv(loc(name), v);
          else if (v.length === 3) gl.uniform3fv(loc(name), v);
          else if (v.length === 4) gl.uniform4fv(loc(name), v);
          else gl.uniform1fv(loc(name), v);
        }
        gl.bindVertexArray(vao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      draw();
      const stop = still() ? undefined : runLoop(canvas, t => { time = t; draw(); }, fps);
      return { draw, stop };
    };
  }, onFail);

  // A new theme or hour shows right away, even with the loop off
  useEffect(() => { scene.current?.draw(); }, [scene, uniforms]);

  return <div {...layer} />;
}
