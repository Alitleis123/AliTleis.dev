import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { withBasePath } from "../data";

type Kit = { ctx: AudioContext; analyser: AnalyserNode; music: GainNode; rain: GainNode; song: HTMLAudioElement };

function build(): Kit {
  const ctx = new AudioContext();
  const song = new Audio(withBasePath("/audio/reel.m4a"));
  song.preload = "auto";
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = 0.72;
  const music = ctx.createGain();
  music.gain.value = 0;
  ctx.createMediaElementSource(song).connect(analyser);
  analyser.connect(music).connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const data = noise.getChannelData(0);
  let low = 0;
  for (let i = 0; i < data.length; i++) {
    low += (Math.random() * 2 - 1 - low) * 0.32;
    data[i] = low * 0.6 + (Math.random() < 0.0009 ? (Math.random() - 0.5) * 0.9 : 0);
  }
  const source = ctx.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = "lowpass";
  band.frequency.value = 2600;
  const rain = ctx.createGain();
  rain.gain.value = 0;
  source.connect(band).connect(rain).connect(ctx.destination);
  source.start();
  return { ctx, analyser, music, rain, song };
}

/**
 * The reel's song, and rain made from noise. The song only runs while the reel does.
 * The few sound effects are mixed into the file by scripts/mix-reel-sound.py.
 */
export function useSound() {
  const kit = useRef<Kit | null>(null);
  const [on, setOn] = useState(true);
  const loud = useRef(true), room = useRef(true);
  const idle = useRef<number | undefined>(undefined);

  const level = useCallback(() => {
    const k = kit.current;
    if (!k) return;
    const live = loud.current && !k.song.paused;
    k.music.gain.setTargetAtTime(live ? 0.75 : 0, k.ctx.currentTime, 0.05);
    k.rain.gain.setTargetAtTime(live ? (room.current ? 0.3 : 0.1) : 0, k.ctx.currentTime, 0.3);
  }, []);
  /** Needs a click the first time, like all sound on the web. */
  const play = useCallback((at: number) => {
    clearTimeout(idle.current);
    const k = (kit.current ??= build());
    void k.ctx.resume();
    if (Math.abs(k.song.currentTime - at) > 0.05) k.song.currentTime = at;
    void k.song.play().then(level).catch(() => {});
  }, [level]);
  const pause = useCallback(() => {
    const k = kit.current;
    if (!k) return;
    k.song.pause();
    level();
    /* Let the rain fade before stopping its loop. */
    clearTimeout(idle.current);
    idle.current = window.setTimeout(() => { if (k.song.paused) void k.ctx.suspend(); }, 3000);
  }, [level]);
  const toggle = useCallback(() => { loud.current = !loud.current; setOn(loud.current); level(); }, [level]);

  /** The rain is louder by the window than out over the river. */
  const indoors = useCallback((yes: boolean) => { if (room.current !== yes) { room.current = yes; level(); } }, [level]);

  useEffect(() => () => { clearTimeout(idle.current); kit.current?.song.pause(); void kit.current?.ctx.close(); kit.current = null; }, []);
  return useMemo(() => ({ on, play, pause, toggle, indoors, kit }), [on, play, pause, toggle, indoors]);
}
