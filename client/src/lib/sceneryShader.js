export const VERTEX = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

// Uma paisagem só (céu, montanhas e lago). O clima e o sol mudam a luz dela
export const FRAGMENT = `
precision highp float;
uniform vec2 resolution;
uniform float sun, clouds, gloom, mist, snow;

const float HORIZON = 0.30;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; }
  return v;
}

// Bordas arredondadas, como em um cúmulo
float puff(vec2 p) {
  float v = 0.0, a = 0.5;
  vec2 q = p;
  for (int i = 0; i < 5; i++) { v += a * abs(2.0 * noise(q) - 1.0); q = mat2(1.6, 1.2, -1.2, 1.6) * q + 5.1; a *= 0.5; }
  return fbm(p * 0.75) * 0.95 + (0.5 - v) * 0.55;
}

float day()  { return smoothstep(-0.18, 0.35, sun); }
float dusk() { return exp(-pow((sun - 0.08) / 0.2, 2.0)) * (1.0 - 0.75 * gloom); }

vec3 skyColor(float h) {
  vec3 night = mix(vec3(0.17, 0.23, 0.33), vec3(0.045, 0.075, 0.14), pow(h, 0.6));
  vec3 noon  = mix(vec3(0.66, 0.77, 0.85), vec3(0.24, 0.41, 0.60), pow(h, 0.65));
  vec3 gold  = mix(vec3(0.89, 0.67, 0.52), vec3(0.29, 0.37, 0.52), pow(h, 0.5));
  vec3 c = mix(mix(night, noon, day()), gold, dusk() * 0.85);
  float g = dot(c, vec3(0.3, 0.59, 0.11));
  return mix(c, vec3(0.86, 0.95, 1.06) * g * 0.72, gloom);
}

vec2 sunPosition(float aspect) { return vec2(aspect * 0.74, HORIZON + 0.06 + 0.5 * abs(sun)); }

vec3 sky(vec2 p, float aspect) {
  float h = clamp((p.y - HORIZON) / (1.0 - HORIZON), 0.0, 1.0);
  vec3 c = skyColor(h);
  vec2 light = sunPosition(aspect);
  float d = distance(p, light);
  float open = 1.0 - smoothstep(0.35, 0.85, clouds);

  vec3 warm = mix(vec3(1.0, 0.95, 0.84), vec3(1.0, 0.72, 0.46), dusk());
  c += warm * (0.55 * exp(-d * 9.0) + 0.24 * exp(-d * 2.6)) * day() * (0.25 + 0.75 * open);
  c = mix(c, vec3(1.0, 0.98, 0.93), smoothstep(0.036, 0.016, d) * day() * open);

  float dark = pow(1.0 - day(), 3.0);
  vec2 cell = p * 95.0;
  float star = hash(floor(cell));
  float tw = smoothstep(0.32, 0.0, length(fract(cell) - 0.5)) * step(0.972, star) * (star - 0.965) * 28.0;
  c += tw * dark * open * smoothstep(0.1, 0.5, h) * 0.75;
  c += vec3(0.75, 0.83, 0.95) * dark * open * (0.16 * exp(-d * 6.0));
  c = mix(c, vec3(0.90, 0.93, 0.97), smoothstep(0.024, 0.021, d) * dark * open);

  // Nuvens achatadas perto do horizonte, com luz vinda do lado do sol
  vec2 q = vec2(p.x * 2.6, (p.y - HORIZON) * 5.2) / (0.5 + h * 0.8) + 4.0;
  vec2 warp = vec2(fbm(q * 0.8 + 3.1), fbm(q * 0.8 + 8.7)) - 0.5;
  vec2 toLight = normalize(light - p + 0.001) * vec2(0.13, 0.2);
  float n = puff(q + warp);
  float nl = puff(q + warp + toLight);
  float threshold = mix(0.80, 0.26, clouds);
  float density = smoothstep(threshold, threshold + 0.22, n);
  float lit = clamp(0.42 + (n - nl) * 3.0 + (0.62 - n) * 0.9, 0.0, 1.0);

  vec3 shade  = mix(vec3(0.10, 0.13, 0.20), mix(vec3(0.50, 0.56, 0.65), vec3(0.37, 0.36, 0.43), dusk()), day());
  vec3 bright = mix(vec3(0.25, 0.31, 0.41), mix(vec3(0.93, 0.95, 0.97), vec3(0.98, 0.80, 0.66), dusk()), day());
  vec3 cloud = mix(shade, bright, lit) * mix(1.0, 0.60, gloom);
  // Céu fechado: uma camada contínua atrás das nuvens
  c = mix(c, mix(shade, bright, 0.55) * mix(0.95, 0.62, gloom), smoothstep(0.6, 1.0, clouds) * 0.75);
  return mix(c, cloud, density * 0.92);
}

float ridge(float x, float seed, float base, float height, float rough) {
  float v = 0.0, a = 0.55;
  vec2 p = vec2(x * rough + seed, seed);
  for (int i = 0; i < 6; i++) { v += a * (1.0 - abs(2.0 * noise(p) - 1.0)); p = p * 2.03 + 1.7; a *= 0.47; }
  return HORIZON + base + height * v;
}

vec3 land(vec2 p, float aspect) {
  vec3 c = sky(p, aspect);
  vec3 haze = mix(skyColor(0.04), vec3(0.5), 0.08);
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float top = ridge(p.x, 4.3 + k * 11.7, -0.035 - k * 0.035, 0.34 - k * 0.09, 1.0 + k * 0.7);
    float inside = smoothstep(top + 0.0022, top - 0.0022, p.y);
    if (inside <= 0.0) continue;

    vec3 rock = mix(vec3(0.045, 0.065, 0.10), vec3(0.16, 0.22, 0.29), day());
    rock = mix(rock, vec3(0.27, 0.22, 0.24), dusk() * 0.5);
    float texture = fbm(vec2(p.x * 14.0, p.y * 26.0) + k * 9.0);
    rock *= 0.72 + texture * 0.6;

    float cap = smoothstep(0.15 - snow * 0.15, 0.23 - snow * 0.12, p.y - HORIZON + (texture - 0.5) * 0.09);
    rock = mix(rock, mix(vec3(0.30, 0.36, 0.46), vec3(0.86, 0.90, 0.95), day()) * (0.62 + texture * 0.5), cap * (0.55 + 0.4 * snow));

    float depth = (0.66 - k * 0.24) + mist * 0.42;
    float low = exp(-(p.y - HORIZON) * 13.0) * (0.22 + mist * 0.6);
    c = mix(c, mix(rock * mix(1.0, 0.75, gloom), haze, clamp(depth + low, 0.0, 0.97)), inside);
  }
  return c;
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution;
  // Em telas largas a cena aproxima, para as montanhas não virarem uma faixa fina
  float aspect = resolution.x / resolution.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  vec3 c;

  if (p.y > HORIZON) {
    c = land(p, aspect);
  } else {
    float depth = (HORIZON - p.y) / HORIZON;
    float scale = 1.0 / (depth * 0.9 + 0.045);
    float wave = fbm(vec2(p.x * 3.0 * scale * 0.35, scale * 5.5));
    vec2 mirrored = vec2(p.x + (wave - 0.5) * 0.05 * (0.4 + depth), 2.0 * HORIZON - p.y + (wave - 0.5) * (0.03 + 0.12 * depth));
    mirrored.y = max(mirrored.y, HORIZON + 0.002);
    c = land(mirrored, aspect) * mix(0.80, 0.52, depth);
    c = mix(c, vec3(0.10, 0.17, 0.25) * (0.35 + 0.65 * day()), 0.22 + depth * 0.22);
    c += (wave - 0.5) * 0.07 * (0.3 + day());
    c = mix(c, skyColor(0.04), exp(-depth * 16.0) * (0.25 + mist * 0.6));
  }

  float bank = fbm(vec2(p.x * 1.3, p.y * 4.5) + 2.0);
  c = mix(c, skyColor(0.08), mist * mist * smoothstep(0.25, 0.8, bank) * smoothstep(0.85, 0.2, p.y) * 0.75);

  c += (hash(gl_FragCoord.xy) - 0.5) * 0.018;
  gl_FragColor = vec4(c, 1.0);
}
`;
