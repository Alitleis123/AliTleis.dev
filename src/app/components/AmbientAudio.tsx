"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LuVolume2, LuVolumeOff } from "react-icons/lu";
import { withBasePath } from "../data";

type AudioState = "off" | "on";

/** Remembers an explicit opt-out so the bed doesn't restart on every visit. */
const PREF_KEY = "ambient-audio";
const VOLUME = 0.45;

/**
 * Ambient audio bed, a 3-minute loop cut from a longer recording, with a
 * crossfaded seam so the wrap-around isn't audible. Fades rather than cuts
 * on both ends, since an abrupt start is the thing that makes site audio
 * feel like an accident.
 */
export default function AmbientAudio() {
  const [state, setState] = useState<AudioState>("off");

  const elRef = useRef<HTMLAudioElement | null>(null);
  const fadeRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const disarmRef = useRef<(() => void) | null>(null);
  const startingRef = useRef(false);
  // What the listener last asked for. The fade-out pauses on a timer rather
  // than from the fade's completion callback, so this is what tells that timer
  // whether the request still stands.
  const desiredRef = useRef<"on" | "off">("off");

  const fade = useCallback((to: number, ms: number, onDone?: () => void) => {
    const el = elRef.current;
    if (!el) return;
    if (fadeRef.current) clearInterval(fadeRef.current);

    const step = 40;
    const from = el.volume;
    const delta = (to - from) / (ms / step);

    fadeRef.current = setInterval(() => {
      const next = el.volume + delta;
      const done = delta > 0 ? next >= to : next <= to;
      el.volume = Math.min(1, Math.max(0, done ? to : next));
      if (done) {
        if (fadeRef.current) clearInterval(fadeRef.current);
        fadeRef.current = null;
        onDone?.();
      }
    }, step);
  }, []);

  /** Drops the armed gesture listeners, if any. */
  const disarm = useCallback(() => {
    disarmRef.current?.();
    disarmRef.current = null;
  }, []);

  const play = useCallback(
    (remember = true) => {
      const el = elRef.current;
      if (!el) return;
      // A click on the button also fires the armed pointerdown listener, so
      // drop it first, because two overlapping play() calls on one element race and
      // leave the UI reporting the wrong state.
      disarm();
      if (startingRef.current) return;
      startingRef.current = true;
      desiredRef.current = "on";

      el.volume = 0;
      el.play()
        .then(() => {
          startingRef.current = false;
          fade(VOLUME, 3000);
          setState("on");
          try {
            if (remember) localStorage.setItem(PREF_KEY, "on");
          } catch {
            // Playback still works when the browser blocks saved preferences.
          }
        })
        .catch(() => {
          // A press is a gesture, so this is a genuine failure rather than
          // the autoplay policy. Report it rather than pretending.
          startingRef.current = false;
          setState("off");
        });
    },
    [fade, disarm],
  );

  const pause = useCallback(() => {
    disarm();
    // Never leave this latched: a play() whose promise never settles would
    // otherwise make every later press a no-op.
    startingRef.current = false;
    desiredRef.current = "off";
    fade(0, 600);
    // Pausing from the fade's completion callback loses the pause entirely if
    // anything supersedes that fade, because starting a new one clears the
    // interval before it finishes. The timer survives that; the intent check
    // means a press of play in the meantime still wins.
    window.setTimeout(() => {
      if (desiredRef.current === "off") elRef.current?.pause();
    }, 650);
    setState("off");
    try {
      localStorage.setItem(PREF_KEY, "off");
    } catch {}
  }, [fade, disarm]);

  /**
   * Resume only for someone who asked for it before.
   *
   * This used to attempt playback on every arrival and, when the browser
   * refused, arm pointerdown, keydown, wheel and touchstart so the bed came
   * up on the visitor's first scroll. That is autoplay with extra steps: the
   * policy it routed around exists precisely to stop a portfolio playing
   * music at someone reading it in an open office, and the visitor was never
   * asked. Nothing starts here now without a press of the button.
   */
  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    let resume = false;
    try {
      resume = localStorage.getItem(PREF_KEY) === "on";
    } catch {}
    if (!resume) {
      // Defensive: a hot reload can hand us an element that is already
      // playing, and silence has to win over whatever state it is in.
      el.pause();
      return;
    }

    el.volume = 0;
    desiredRef.current = "on";
    el.play()
      .then(() => {
        fade(VOLUME, 4000);
        setState("on");
      })
      .catch(() => setState("off"));
  }, [fade]);

  useEffect(
    () => () => {
      if (fadeRef.current) clearInterval(fadeRef.current);
      disarmRef.current?.();
      // A detached element keeps playing. Without this, React's development
      // double-mount leaves the first one audible and unreachable, so the
      // button pauses the second element while the first plays on.
      const el = elRef.current;
      if (el) {
        el.pause();
        el.currentTime = 0;
      }
      startingRef.current = false;
      desiredRef.current = "off";
    },
    [],
  );

  return (
    <>
      <audio
        ref={elRef}
        src={withBasePath("/audio/ambient.m4a")}
        loop
        // Nobody who leaves this off should pay 1.4MB for it. The fetch
        // happens on the first press instead.
        preload="none"
        // The element is the source of truth, not our own bookkeeping. Without
        // this the label and the sound could disagree, and then the button
        // does the opposite of what it says: it reads "off" while audio plays,
        // so pressing it calls play() and the sound never stops.
        onPlay={() => setState("on")}
        onPause={() => setState("off")}
      />
      <button
        type="button"
        onClick={() => (state === "on" ? pause() : play())}
        aria-pressed={state === "on"}
        aria-label={
          state === "on" ? "Pause ambient audio" : "Play ambient audio"
        }
        title={state === "on" ? "Pause ambient audio" : "Play ambient audio"}
        className="grid size-10 shrink-0 place-items-center rounded-full text-white/75 hover:bg-white/5 hover:text-white"
      >
        {state === "on" ? <LuVolume2 aria-hidden className="text-[#ffb465]" /> : <LuVolumeOff aria-hidden />}
      </button>
    </>
  );
}
