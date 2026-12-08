"use client";
import { useEffect, useState } from "react";
import { ShaderChunk } from "three";
import { ShaderGradientCanvas, ShaderGradient } from "@shadergradient/react";

// three >= 0.18x dropped this chunk; ShaderGradient's material still #includes it. An empty stub restores compilation (it only feeds env-map sampling).
const chunks = ShaderChunk as unknown as Record<string, string>;
if (chunks.cube_uv_reflection_fragment === undefined) chunks.cube_uv_reflection_fragment = "";

// Risk-scale hues (high / extreme / stop), tuned dark for the dark page and soft for the light page.
const PALETTE = {
  dark: { c1: "#ea580c", c2: "#be244a", c3: "#7c3aed", brightness: 1.0 },
  light: { c1: "#fdba74", c2: "#fecdd3", c3: "#d9c8f7", brightness: 1.15 },
};

export default function GradientCanvas() {
  const [light, setLight] = useState(false);
  const [still, setStill] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setLight(root.classList.contains("light"));
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(root, { attributes: true, attributeFilter: ["class"] });
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const mqSync = () => setStill(mq.matches);
    mqSync();
    mq.addEventListener("change", mqSync);
    return () => { mo.disconnect(); mq.removeEventListener("change", mqSync); };
  }, []);
  const p = light ? PALETTE.light : PALETTE.dark;
  return (
    <ShaderGradientCanvas style={{ position: "absolute", inset: 0 }} pixelDensity={1} fov={45} lazyLoad powerPreference="low-power">
      <ShaderGradient
        type="waterPlane"
        animate={still ? "off" : "on"}
        uSpeed={0.2}
        uStrength={1.6}
        uDensity={1.2}
        uFrequency={0}
        uAmplitude={0}
        color1={p.c1}
        color2={p.c2}
        color3={p.c3}
        brightness={p.brightness}
        grain="on"
        lightType="3d"
        reflection={0.1}
        rotationX={50}
        rotationY={0}
        rotationZ={-60}
        cAzimuthAngle={180}
        cPolarAngle={80}
        cDistance={2.8}
        cameraZoom={9.1}
        positionX={0}
        positionY={0}
        positionZ={0}
      />
    </ShaderGradientCanvas>
  );
}
