'use client';
import { useEffect, useRef, useState } from 'react';
import { still } from '@/components/effects';
import { FULL_VS, fitCanvas, fullscreen, hexRGB, makeProgram, runLoop, uniformsOf, whenLinked } from './gl';
import { BUBBLE_FS, BUBBLE_VS, SEA_FS, SHOW_FS } from './bubblesShader';
import { BUBBLES, bubbleAt, easeSwell, onBubbleChange, setDrawn } from './bubbleSim';
import { useScene } from './useScene';

// Bubbles wallpaper. The sea draws into a texture at 30fps; the bubbles draw over
// it at 60, each bending the part of the texture behind it.

const WATER = {
  light: { uTop: '#b8eef5', uMid: '#4fb8d0', uDeep: '#13628a', uRay: '#ffffff', uSand: '#d9cda4', uGrass: '#1f6b5a', uSnow: '#ffffff' },
  dark:  { uTop: '#0f4f6e', uMid: '#0a2f4a', uDeep: '#030e1b', uRay: '#7fd4ff', uSand: '#1d3140', uGrass: '#0a2a2c', uSnow: '#6ff7ff' },
};

export default function BubbleSea({ dark }: { dark: boolean }) {
  const [failed, setFailed] = useState(false);
  const night = useRef(dark);
  night.current = dark;

  const { layer, scene } = useScene(async (gl, canvas) => {
    const sea = makeProgram(gl, FULL_VS, SEA_FS);
    const show = makeProgram(gl, FULL_VS, SHOW_FS);
    const bubble = makeProgram(gl, BUBBLE_VS, BUBBLE_FS);
    const linked = await Promise.all([sea, show, bubble].map(p => whenLinked(gl, p)));
    if (!linked.every(Boolean)) return null;

    return () => {
      const seaVao = fullscreen(gl, sea), showVao = fullscreen(gl, show);
      const quad = gl.createVertexArray();
      gl.bindVertexArray(quad);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      const at = gl.getAttribLocation(bubble, 'aPos');
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);

      const inSea = uniformsOf(gl, sea), inShow = uniformsOf(gl, show), inBubble = uniformsOf(gl, bubble);
      const setColors = (loc: typeof inSea, names: (keyof typeof WATER.light)[]) => {
        const water = WATER[night.current ? 'dark' : 'light'];
        names.forEach(name => gl.uniform3fv(loc(name), hexRGB(water[name])));
        gl.uniform1f(loc('uDark'), night.current ? 1 : 0);
      };

      const tex = gl.createTexture(), fb = gl.createFramebuffer();
      let seaW = 0, seaH = 0, seaAt = -1, time = 0;
      const drawSea = () => {
        // The water is soft; its texture stays smaller than the screen
        const cw = canvas.clientWidth, ch = canvas.clientHeight;
        const k = Math.min(window.devicePixelRatio || 1, 1.25, Math.sqrt(2.4e6 / Math.max(1, cw * ch)));
        const w = Math.max(1, Math.round(cw * k)), h = Math.max(1, Math.round(ch * k));
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        if (w !== seaW || h !== seaH) {
          seaW = w;
          seaH = h;
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        }
        gl.viewport(0, 0, w, h);
        gl.useProgram(sea);
        gl.uniform2f(inSea('uRes'), w, h);
        gl.uniform1f(inSea('uTime'), time);
        setColors(inSea, ['uTop', 'uMid', 'uDeep', 'uRay', 'uSand', 'uGrass', 'uSnow']);
        gl.bindVertexArray(seaVao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        // The squeezed view near a bubble's rim reads the small copies
        gl.generateMipmap(gl.TEXTURE_2D);
        seaAt = time;
      };

      const drawFrame = (freshSea: boolean) => {
        if (gl.isContextLost()) return;
        const dpr = fitCanvas(canvas, 2, 3.6e6);
        const w = canvas.width, h = canvas.height;
        gl.disable(gl.BLEND);
        if (freshSea) drawSea();
        gl.viewport(0, 0, w, h);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.useProgram(show);
        gl.uniform2f(inShow('uRes'), w, h);
        gl.bindVertexArray(showVao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        easeSwell();
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(bubble);
        gl.uniform2f(inBubble('uRes'), w, h);
        gl.uniform1f(inBubble('uTime'), time);
        gl.uniform1f(inBubble('uPx'), dpr);
        setColors(inBubble, ['uTop', 'uDeep', 'uRay']);
        gl.bindVertexArray(quad);
        BUBBLES.forEach((_, i) => {
          const b = bubbleAt(i, canvas.clientWidth, canvas.clientHeight);
          if (!b) return;
          gl.uniform3f(inBubble('uBub'), b.x * dpr, h - b.y * dpr, b.r * dpr);
          gl.uniform1f(inBubble('uSeed'), i * .37);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        });
      };
      const draw = () => drawFrame(true);
      draw();
      setDrawn(true);
      const rest = still()
        ? onBubbleChange(draw)
        : runLoop(canvas, t => { time = t; drawFrame(t - seaAt > 1 / 31); }, 60);
      return {
        draw,
        stop: () => {
          rest();
          setDrawn(false);
        },
      };
    };
  }, () => setFailed(true));

  useEffect(() => { scene.current?.draw(); }, [scene, dark]);

  return failed ? null : <div {...layer} />;
}
