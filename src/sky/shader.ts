export const vertex = /* glsl */ `#version 300 es
in vec2 at;
void main() { gl_Position = vec4(at, 0.0, 1.0); }`;

/** An eclipse over stars. Its light falls through the letters of the name, and every strum runs through it as a ring. */
export const fragment = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uSize;
/** Place and radius of the eclipse, in pixels from the lower left. */
uniform vec3 uSun;
uniform vec2 uLook;
uniform float uTime, uLit, uStrum, uDawn, uRise;
/** Age of the last rings in seconds, and their strength. */
uniform vec2 uRings[4];
uniform sampler2D uName, uNoise;
uniform int uRays;
out vec4 result;

const vec3 PALE = vec3(1.0, 0.91, 0.78), TUNGSTEN = vec3(0.94, 0.46, 0.12), RED = vec3(0.62, 0.07, 0.03), NIGHT = vec3(0.05, 0.09, 0.2);
const vec3 PLASTER = vec3(0.914, 0.875, 0.839);

float hash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
/** Smooth noise, read from a small picture: two layers of it lie next to each other in red and green. */
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 layers = textureLod(uNoise, (i.xy + vec2(37.0, 17.0) * i.z + f.xy + 0.5) / 256.0, 0.0).rg;
  return mix(layers.x, layers.y, f.z);
}
float cloud(vec3 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.0) * 0.28 + noise(p * 4.3 + 3.0) * 0.17; }

vec3 stars(vec2 px, float size, float amount) {
  vec2 cell = floor(px / size);
  float chance = hash(vec3(cell, size));
  if (chance > amount) return vec3(0.0);
  vec2 place = vec2(hash(vec3(cell, 1.7)), hash(vec3(cell, 9.2))) * 0.8 + 0.1;
  float far = length(px - (cell + place) * size);
  float power = hash(vec3(cell, 4.4));
  float shine = 0.6 + 0.4 * sin(uTime * (0.5 + power * 1.7) + chance * 90.0);
  return mix(vec3(0.62, 0.76, 1.0), PALE, hash(vec3(cell, 5.5))) * smoothstep(1.5, 0.2, far / (0.6 + power * power * 1.1)) * (0.25 + power * power) * shine;
}

void main() {
  vec2 px = gl_FragCoord.xy;
  vec2 p = (px - uSun.xy) / uSun.z;
  float r = length(p);
  vec2 way = p / max(r, 1e-4);
  float turn = atan(p.y, p.x);

  float ring = 0.0;
  for (int i = 0; i < 4; i++) {
    float far = r - 0.9 - uRings[i].x * 1.5;
    ring += uRings[i].y * exp(-uRings[i].x * 1.5) * exp(-far * far * 26.0);
  }

  // The rim swings like a struck string.
  float rim = 1.0 + uStrum * 0.022 * sin(turn * 14.0) * sin(uTime * 38.0);
  float edge = r - rim;
  float outside = smoothstep(0.0, 3.0 / uSun.z, edge);

  // The night: dust, and stars that the rings push aside.
  vec2 sky = px + uLook * 9.0 + way * ring * 16.0;
  float dust = cloud(vec3(sky / uSize.y * 2.6, uTime * 0.012));
  vec3 colour = NIGHT * smoothstep(0.38, 0.85, dust) * 0.75;
  colour += stars(sky, 46.0, 0.5) * (0.35 + dust) + stars(sky * 1.0 + uLook * 10.0, 120.0, 0.55) * 1.5;
  colour *= 0.35 + 0.65 * uLit;

  // The corona: long calm streamers, with fine threads in them. It catches fire from one point.
  float streamer = cloud(vec3(way * 1.7, uTime * 0.05));
  float thread = noise(vec3(way * 11.0, r * 0.9 - uTime * 0.12));
  float reach = pow(max(r, 1.0), -(2.6 + 2.6 * (1.0 - streamer)));
  float corona = reach * (0.2 + 1.1 * streamer * streamer) * (0.72 + 0.5 * thread);
  float burn = exp(-max(edge, 0.0) * 9.0);
  float from = acos(clamp(dot(way, normalize(vec2(0.62, 0.78))), -1.0, 1.0)) / 3.1416;
  float caught = smoothstep(from - 0.12, from + 0.1, uLit * 1.2);
  float power = caught * (1.0 + uStrum * 0.5);
  vec3 fire = mix(RED, TUNGSTEN, smoothstep(0.02, 0.42, corona)) * corona * 1.5 + mix(TUNGSTEN, PALE, 0.6) * burn * 1.15;
  colour += fire * power * outside;
  colour += mix(TUNGSTEN, PALE, 0.25) * ring * 0.5 * outside;

  // The dark disc, just lit enough to be a body, and the hot line around it.
  vec3 disc = vec3(0.013, 0.011, 0.012) + TUNGSTEN * pow(clamp(r, 0.0, 1.0), 14.0) * 0.1 * power + NIGHT * cloud(vec3(p * 2.4, 3.0)) * 0.1;
  colour = mix(disc, colour, outside);
  colour += PALE * exp(-abs(edge) * uSun.z * 0.34) * 1.1 * power;

  // The last point of the sun that shows, where the fire began.
  vec2 pearl = p - normalize(vec2(0.62, 0.78)) * rim;
  float near = dot(pearl, pearl);
  float open = smoothstep(0.0, 0.16, uLit) * (1.0 + uStrum * 0.6 + uDawn * 9.0);
  colour += PALE * (0.0032 / (near + 0.0016)) * open * 0.62 + TUNGSTEN * (0.03 / (near + 0.05)) * open * 0.28;

  // Light through the letters: each pixel looks back towards the sun and gathers the letters on the way.
  vec2 uv = px / uSize - vec2(0.0, uRise);
  vec2 stride = (uv - uSun.xy / uSize) * 0.66 / float(uRays);
  vec2 look = uv + stride * hash(vec3(px, 1.0));
  float gathered = 0.0, weight = 1.0;
  for (int i = 0; i < uRays; i++) {
    look -= stride;
    // With a fixed level Windows need not write out the whole loop, which took it seconds.
    gathered += textureLod(uName, look, 0.0).r * weight;
    weight *= 1.0 - 1.35 / float(uRays);
  }
  gathered /= float(uRays);
  float shaft = 0.65 + 0.7 * noise(vec3(way * 9.0, uTime * 0.16));
  colour += mix(TUNGSTEN, PALE, 0.3) * gathered * shaft * uLit * (0.62 + uStrum * 0.7) * mix(0.25, 1.0, outside);

  colour = 1.0 - exp(-colour * 1.35);

  // Dawn: the sun comes out and becomes the lit wall of the next chapter.
  float light = uDawn * uDawn * 5.0 / (near * 0.3 + 0.12);
  colour = mix(colour, mix(PALE, vec3(1.0), 0.4), 1.0 - exp(-light));
  colour = mix(colour, PLASTER, smoothstep(0.62, 0.96, uDawn));
  colour += (hash(vec3(px, uTime)) - 0.5) / 160.0;
  result = vec4(colour, 1.0);
}`;
