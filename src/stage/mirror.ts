import type { MeshPhysicalMaterial, Texture } from 'three';

export interface Mirror {
  strength: { value: number };
  ripple: { value: number };
  time: { value: number };
}

/** Lets the lacquer reflect a picture, as if it hung in the dark in front of the guitar. Ripples run through it. */
export function mirror(material: MeshPhysicalMaterial, picture: Texture): Mirror {
  const uniforms = { uArt: { value: picture }, uStrength: { value: 0 }, uRipple: { value: 0.25 }, uMirrorTime: { value: 0 } };
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uArt;\nuniform float uStrength, uRipple, uMirrorTime;')
      .replace('#include <opaque_fragment>', /* glsl */ `
        if (uStrength > 0.001) {
          vec3 away = reflect(-geometryViewDir, normal);
          vec2 at = away.xy / max(away.z + 0.35, 0.25);
          float rings = length(at);
          at += normalize(at + 1e-4) * sin(rings * 26.0 - uMirrorTime * 2.2) * 0.012 * uRipple;
          at.x += sin(at.y * 11.0 + uMirrorTime * 0.9) * 0.008 * uRipple;
          vec2 uv = at * vec2(0.86, 0.86) + 0.5;
          vec2 inside = smoothstep(vec2(0.0), vec2(0.06), uv) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - uv);
          outgoingLight += texture2D(uArt, uv).rgb * inside.x * inside.y * uStrength * 0.9;
        }
        #include <opaque_fragment>`);
  };
  return { strength: uniforms.uStrength, ripple: uniforms.uRipple, time: uniforms.uMirrorTime };
}
