import React from "react";
import * as THREE from "three";
import { useGLTF, useAnimations } from "@react-three/drei";
import { SkeletonUtils } from "three-stdlib";
import { Pane } from "tweakpane";

export function Warwick({
  debug = false,
  debugPane = null,
  mirrorX = false,
  ...props
}) {
  const { scene, animations } = useGLTF("/models/warwick.glb");
  const clone = React.useMemo(() => SkeletonUtils.clone(scene), [scene]);

  // 🔑 루트를 clone으로 고정 (ref 타이밍/바인딩 이슈 제거)
  const { actions, names, mixer } = useAnimations(animations, clone);
  const cur = React.useRef(null);

  React.useEffect(() => {
    if (!actions || !names?.length) return;
    const joke = names.find((n) => /joke/i.test(n)) ?? names[0];
    const a = actions[joke];
    a?.reset().fadeIn(0.2).play();
    cur.current = a;
    return () => {
      Object.values(actions).forEach((v) => v?.stop());
    };
  }, [actions, names]);

  // 선택: 공용 Pane 아래 폴더로 디버그
  React.useEffect(() => {
    if (!(debug || debugPane) || !names?.length || !actions) return;
    const ui = debugPane
      ? debugPane.addFolder({ title: "Warwick", expanded: true })
      : new Pane({ title: "Warwick Anim Debug" });
    const state = {
      clip: cur.current?.getClip()?.name ?? names[0],
      speed: 1,
      loop: true,
      crossfade: 0.2,
      playing: true,
    };

    const play = (name) => {
      const prev = cur.current;
      const next = actions[name];
      if (!next) return;
      next.setLoop(state.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
      next.clampWhenFinished = !state.loop;
      next.setEffectiveTimeScale(state.speed);
      prev && prev !== next
        ? prev.crossFadeTo(next.reset(), state.crossfade, false).play()
        : next.reset().fadeIn(state.crossfade).play();
      cur.current = next;
    };

    ui.addBinding(state, "clip", {
      options: Object.fromEntries(names.map((n) => [n, n])),
    }).on("change", ({ value }) => play(value));
    ui.addBinding(state, "speed", { min: 0, max: 3, step: 0.05 }).on(
      "change",
      ({ value }) => {
        state.speed = value;
        mixer.timeScale = state.playing ? value : 0;
        cur.current?.setEffectiveTimeScale(value);
      }
    );
    ui.addBinding(state, "loop").on("change", ({ value }) => {
      state.loop = value;
      cur.current?.setLoop(value ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
      if (cur.current) cur.current.clampWhenFinished = !value;
    });
    ui.addButton({ title: "Play/Pause" }).on("click", () => {
      state.playing = !state.playing;
      mixer.timeScale = state.playing ? state.speed : 0;
    });

    play(state.clip);
    return () => ui.dispose();
  }, [debug, debugPane, names, actions, mixer]);

  return (
    <group {...props} frustumCulled={false}>
      <group scale={mirrorX ? [-1, 1, 1] : [1, 1, 1]}>
        <primitive object={clone} />
      </group>
    </group>
  );
}

useGLTF.preload("/models/warwick.glb");
