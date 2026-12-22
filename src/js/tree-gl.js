(function (root) {
  "use strict";
  var SL = root.SL = root.SL || {};
  var TM = SL.TreeMath;
  var gl = null;

  var POINT_VS = [
    "#version 300 es",
    "precision highp float;",
    "layout(location=0) in vec3 aPos;",
    "layout(location=1) in vec4 aColor;",
    "layout(location=2) in vec3 aMisc;",
    "uniform mat4 uView;",
    "uniform mat4 uProj;",
    "uniform float uTime;",
    "uniform float uZoom;",
    "uniform float uPointScale;",
    "uniform float uGrow;",
    "uniform float uMode;",
    "uniform float uWeatherMode;",
    "uniform float uWeatherSpeed;",
    "uniform float uWind;",
    "uniform float uBrightness;",
    "uniform float uTintAmount;",
    "uniform float uTintGain;",
    "uniform float uEffectTime;",
    "uniform float uEffectSpeed;",
    "uniform float uBurst;",
    "uniform float uCharge;",
    "uniform float uRejoin;",
    "uniform float uShock;",
    "uniform vec2 uShift;",
    "uniform vec3 uAccent;",
    "uniform vec3 uTopperPos;",
    "uniform vec3 uCamRight;",
    "uniform vec3 uCamUp;",
    "out vec3 vColor;",
    "out float vAlpha;",
    "out float vPhase;",
    "vec2 rot2(vec2 p, float a) {",
    "  float c = cos(a); float s = sin(a);",
    "  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);",
    "}",
    "void main() {",
    "  vec3 worldPos = aPos;",
    "  float size = aMisc.x;",
    "  float phase = aMisc.y;",
    "  float motion = aMisc.z;",
    "  float alpha = aColor.a;",
    "  if (uMode > 10.5) {",
    "    if (uMode < 11.5) {",
    "      if (motion < 0.0) {",
    "        worldPos.xz = rot2(worldPos.xz, uTime * 0.32 * (0.4 + abs(motion)) * uEffectSpeed);",
    "        worldPos.y += sin(uTime * 0.8 + phase * 6.283) * 0.07;",
    "      } else {",
    "        worldPos.xz *= 1.0 - 0.2 * uCharge;",
    "        vec2 dir = normalize(worldPos.xz + vec2(0.0001));",
    "        float spread = 0.9 + motion * 1.4 + phase * 0.55;",
    "        worldPos.x += dir.x * uBurst * spread * 1.6 + sin(phase * 6.283 + uTime * 0.45) * uBurst * 0.55;",
    "        worldPos.z += dir.y * uBurst * spread * 1.6 + cos(phase * 6.283) * uBurst * 0.35;",
    "        worldPos.y += uBurst * (0.65 + sin(worldPos.y * 1.5 + phase * 6.283) * 1.15);",
    "        worldPos.xz = rot2(worldPos.xz, uBurst * (0.8 + phase * 1.3));",
    "        float crw = clamp((uRejoin - phase * 0.18) / 0.82, 0.0, 1.0);",
    "        float csw = sin(crw * 3.14159);",
    "        worldPos.xz = rot2(worldPos.xz, csw * (2.1 + phase * 2.6));",
    "        worldPos.y += csw * 0.65;",
    "      }",
    "    } else if (uMode < 12.5) {",
    "      worldPos.xz = rot2(worldPos.xz, uTime * (0.16 + motion * 0.16) * uEffectSpeed);",
    "      worldPos.y += sin(uTime * 0.8 + phase * 6.283) * 0.05;",
    "    } else if (uMode < 13.5) {",
    "      if (aPos.y > 1.05) worldPos.y += smoothstep(3.4, 4.5, uEffectTime) * 0.95;",
    "      worldPos.y += sin(uTime * 1.1 + phase * 6.283) * 0.015;",
    "      worldPos.xz = rot2(worldPos.xz, sin(uTime * 0.45) * 0.06 * uEffectSpeed);",
    "    } else if (uMode < 14.5) {",
    "      float pulse = 1.0 + 0.07 * sin(uTime * 2.3 * uEffectSpeed);",
    "      vec2 hp = aPos.xy * pulse;",
    "      if (motion >= 1.0) {",
    "        hp = rot2(hp, uTime * (0.6 - 0.25 * motion) * uEffectSpeed);",
    "        hp.x *= 1.0 + 0.16 * fract(motion); hp.y *= 0.42 - 0.08 * fract(motion);",
    "      }",
    "      worldPos = uTopperPos + vec3(0.0, 0.02, 0.0) + uCamRight * hp.x + uCamUp * hp.y + vec3(0.0, 0.0, aPos.z);",
    "    } else {",
    "      float ss = 1.0 + uShock * 4.2;",
    "      worldPos.x *= ss; worldPos.z *= ss;",
    "      worldPos.y = 2.8 + (worldPos.y - 2.8) * ss;",
    "    }",
    "  } else if (uMode > 7.5) {",
    "    if (uMode < 8.5) {",
    "      vec2 rp = rot2(worldPos.xz, uTime * (0.07 + motion * 0.18) * uEffectSpeed);",
    "      worldPos.x = rp.x; worldPos.z = rp.y;",
    "      worldPos.y += sin(uTime * (0.4 + motion * 0.5) + phase * 6.283) * 0.025;",
    "    } else if (uMode < 9.5) {",
    "      float spin = uTime * 0.42 * motion * uEffectSpeed;",
    "      vec2 rp = rot2(worldPos.xz, spin);",
    "      worldPos.x = rp.x; worldPos.z = rp.y;",
    "      worldPos.y += sin(uTime * 0.9 + phase * 6.283) * 0.045;",
    "    } else {",
    "      worldPos.y += sin(uTime * 0.8 + phase * 6.283) * 0.025;",
    "    }",
    "  } else if (uMode > 6.5) {",
    "    float ring = clamp(floor(aMisc.z + 0.5), 1.0, 3.0);",
    "    float rx = ring < 1.5 ? 0.78 : (ring < 2.5 ? 0.96 : 1.14);",
    "    float ry = ring < 1.5 ? 0.25 : (ring < 2.5 ? 0.35 : 0.17);",
    "    float tilt = ring < 1.5 ? -0.22 : (ring < 2.5 ? 0.34 : 0.08);",
    "    float spd = ring < 1.5 ? 0.65 : (ring < 2.5 ? -0.48 : 0.4);",
    "    vec2 op = rot2(aPos.xy, uTime * spd * uEffectSpeed);",
    "    op = vec2(op.x * rx, op.y * ry);",
    "    op = rot2(op, tilt);",
    "    worldPos = uTopperPos + vec3(0.0, 0.04, 0.0) + uCamRight * op.x + uCamUp * op.y;",
    "  } else if (uMode > 3.5) {",
    "    if (uWeatherMode < 0.5) {",
    "      float fall = 0.25 + motion * 0.42;",
    "      worldPos.y = mod(aPos.y - 1.5 - uTime * fall * uWeatherSpeed, 12.0) - 2.2;",
    "      worldPos.x = aPos.x + sin(uTime * 0.55 + phase * 6.283) * 0.33 + uWind * (uTime * 0.65 + aPos.y * 0.12);",
    "      worldPos.z = aPos.z + cos(uTime * 0.37 + phase * 5.3) * 0.25;",
    "      worldPos.x = mod(worldPos.x + 6.2, 12.4) - 6.2;",
    "      worldPos.z = mod(worldPos.z + 6.2, 12.4) - 6.2;",
    "    } else {",
    "      float rise = 0.15 + motion * 0.22;",
    "      worldPos.y = mod(aPos.y + 2.2 + uTime * rise * uWeatherSpeed, 7.4) - 0.2;",
    "      worldPos.x = aPos.x + sin(uTime * 0.35 + phase * 6.283) * 0.55 + uWind * (uTime * 0.22 + aPos.y * 0.07);",
    "      worldPos.z = aPos.z + cos(uTime * 0.29 + phase * 4.1) * 0.42;",
    "      worldPos.x = mod(worldPos.x + 6.2, 12.4) - 6.2;",
    "      worldPos.z = mod(worldPos.z + 6.2, 12.4) - 6.2;",
    "    }",
    "  } else if (uMode > 2.5) {",
    "    float floatY = sin(uTime * 0.85) * 0.035 + sin(uTime * 0.33 + 1.4) * 0.02;",
    "    worldPos = uTopperPos + vec3(0.0, floatY, 0.0) + uCamRight * aPos.x + uCamUp * aPos.y + vec3(0.0, 0.0, aPos.z * 0.35);",
    "  }",
    "  if (uCharge > 0.001 && uMode < 3.5) {",
    "    worldPos.xz *= 1.0 - 0.2 * uCharge;",
    "    worldPos.y = 1.0 + (worldPos.y - 1.0) * (1.0 - 0.07 * uCharge);",
    "  }",
    "  if (uBurst > 0.001 && uMode < 3.5) {",
    "    float br = length(worldPos.xz);",
    "    vec2 dir = worldPos.xz / max(0.001, br);",
    "    float spread = 1.0 + br * 0.7 + phase * 0.8;",
    "    worldPos.x += dir.x * uBurst * spread * 1.55 + sin(phase * 6.283) * uBurst * 0.6;",
    "    worldPos.z += dir.y * uBurst * spread * 1.55;",
    "    worldPos.y += uBurst * (0.55 + sin(worldPos.y * 1.6 + phase * 6.283) * 1.1);",
    "    worldPos.xz = rot2(worldPos.xz, uBurst * (0.7 + phase * 1.1));",
    "  }",
    "  if (uRejoin > 0.001 && uMode < 3.5) {",
    "    float rw = clamp((uRejoin - phase * 0.18) / 0.82, 0.0, 1.0);",
    "    float sw = sin(rw * 3.14159);",
    "    worldPos.xz = rot2(worldPos.xz, sw * (1.8 + phase * 2.2));",
    "    worldPos.y += sw * (0.72 + phase * 0.5);",
    "    worldPos.x += sin(rw * 6.283 + phase * 6.283) * 0.24 * sw;",
    "  }",
    "  vec4 viewPos = uView * vec4(worldPos, 1.0);",
    "  float depth = max(-viewPos.z, 0.12);",
    "  vec4 clip = uProj * viewPos;",
    "  clip.xy = clip.xy * uZoom + uShift * clip.w;",
    "  float appear = 1.0;",
    "  if (uMode < 2.5) {",
    "    float hNorm = clamp(worldPos.y / 5.6, 0.0, 1.0);",
    "    appear = smoothstep(0.0, 0.12, uGrow * 1.18 - hNorm * 0.98);",
    "  } else if (uMode < 3.5) {",
    "    float hNorm = clamp((uTopperPos.y + aPos.y) / 6.15, 0.0, 1.0);",
    "    appear = smoothstep(0.0, 0.09, uGrow * 1.18 - hNorm * 0.98);",
    "  } else if (uMode > 10.5) {",
    "    if (uMode < 11.5) {",
    "      if (motion < 0.0) appear = 1.0 - smoothstep(1.9, 2.5, uEffectTime);",
    "      else appear = smoothstep(4.0 + phase * 0.8, 5.0 + phase * 0.8, uEffectTime);",
    "    } else if (uMode < 12.5) appear = smoothstep(0.0, 0.6, uEffectTime) * (1.0 - smoothstep(1.9, 2.5, uEffectTime));",
    "    else if (uMode < 13.5) appear = smoothstep(1.8, 2.6, uEffectTime) * (1.0 - smoothstep(3.8, 4.8, uEffectTime));",
    "    else if (uMode < 14.5) appear = smoothstep(14.4, 15.6, uEffectTime);",
    "    else appear = uShock > 0.001 ? (1.0 - smoothstep(0.62, 1.0, uShock)) : 0.0;",
    "  } else if (uMode > 6.5) {",
    "    if (uMode < 7.5) appear = smoothstep(2.6, 4.0, uEffectTime);",
    "    else if (uMode < 8.5) appear = smoothstep(0.0, 0.8, uEffectTime);",
    "    else if (uMode < 9.5) appear = smoothstep(0.8, 2.2, uEffectTime);",
    "    else appear = smoothstep(3.3 + phase * 0.9, 4.3 + phase * 0.9, uEffectTime);",
    "  }",
    "  float tw = 1.0;",
    "  if (uMode < 0.5) {",
    "    tw = 1.0 + 0.24 * sin(uTime * (0.7 + motion * 1.25) + phase * 6.283);",
    "  } else if (uMode < 1.5) {",
    "    float flow = 0.5 + 0.5 * sin(phase * 18.8496 - uTime * 2.25);",
    "    tw = 0.68 + 0.38 * pow(flow, 2.4);",
    "  } else if (uMode < 2.5) {",
    "    tw = 0.64 + 0.44 * pow(0.5 + 0.5 * sin(uTime * (0.9 + motion * 0.7) + phase * 6.283), 1.8);",
    "  } else if (uMode < 3.5) {",
    "    tw = 0.88 + 0.16 * sin(uTime * (1.5 + motion * 1.4) + phase * 6.283);",
    "  } else if (uMode < 4.5) {",
    "    tw = 1.0;",
    "  } else if (uMode < 6.5) {",
    "    tw = 0.74 + 0.34 * sin(uTime * (0.5 + motion * 1.1) + phase * 6.283);",
    "  } else if (uMode < 7.5) {",
    "    tw = 0.72 + 0.3 * sin(uTime * uEffectSpeed * (0.8 + motion * 1.1) + phase * 6.283);",
    "  } else if (uMode < 8.5) {",
    "    tw = 0.88 + 0.22 * sin(uTime * uEffectSpeed * (0.7 + motion * 1.2) + phase * 6.283);",
    "  } else if (uMode < 9.5) {",
    "    float pulse = 0.5 + 0.5 * sin(worldPos.y * 1.45 + phase * 6.283 - uTime * uEffectSpeed * 2.0);",
    "    tw = 0.62 + 0.46 * pow(pulse, 2.2);",
    "  } else if (uMode < 10.5) {",
    "    float glint = 0.5 + 0.5 * sin(uTime * uEffectSpeed * (0.8 + motion * 1.5) + phase * 6.283);",
    "    tw = 0.18 + 0.98 * pow(glint, 2.6);",
    "  } else {",
    "    tw = 0.8 + 0.2 * sin(uTime * uEffectSpeed * (0.5 + abs(motion) * 1.2) + phase * 6.283);",
    "  }",
    "  vec3 color = aColor.rgb;",
    "  vec3 tint = uAccent / max(max(uAccent.r, uAccent.g), max(uAccent.b, 0.001));",
    "  tint = mix(vec3(1.0), tint, 0.78);",
    "  color = mix(color, tint * uTintGain, uTintAmount);",
    "  if (uMode > 3.5 && uMode < 4.5) {",
    "    if (uWeatherMode > 0.5) color = mix(color, vec3(1.0, 0.83, 0.62), 0.52);",
    "    else color *= vec3(0.92, 0.97, 1.05);",
    "  }",
    "  float nearFade = 1.0 - smoothstep(4.5, 13.0, depth);",
    "  float fadeDepth = mix(0.66, 1.0, nearFade);",
    "  vColor = color * uBrightness * tw;",
    "  vPhase = phase;",
    "  vAlpha = (uMode > 3.5 && uMode < 4.5) ? alpha * appear * fadeDepth : ((uMode > 4.5) ? alpha * tw * 0.95 : alpha * appear * fadeDepth);",
    "  if (uMode > 6.5) vAlpha = alpha * tw * appear * fadeDepth;",
    "  if (uMode > 7.5 && uMode < 8.5) vAlpha *= 1.32;",
    "  else if (uMode > 8.5 && uMode < 9.5) vAlpha *= 1.12;",
    "  if (uMode > 11.5 && uMode < 12.5) vAlpha *= 1.45;",
    "  if (uMode > 14.5) vAlpha *= 1.25;",
    "  gl_Position = clip;",
    "  float pxSize = size * uPointScale / depth;",
    "  if (uMode > 2.5 && uMode < 3.5) pxSize *= mix(0.55, 1.0, appear);",
    "  gl_PointSize = clamp(pxSize, 1.0, 136.0);",
    "  if (uMode > 7.5 && uMode < 8.5) gl_PointSize = min(136.0, gl_PointSize * 1.5);",
    "  else if (uMode > 8.5 && uMode < 10.5) gl_PointSize = min(136.0, gl_PointSize * 1.16);",
    "  if (uMode > 10.5 && uMode < 11.5) gl_PointSize = min(136.0, gl_PointSize * 1.3);",
    "  if (appear < 0.002 || vAlpha < 0.002) {",
    "    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);",
    "    gl_PointSize = 0.0;",
    "  }",
    "}"
  ].join("\n");

  var POINT_FS = [
    "#version 300 es",
    "precision highp float;",
    "in vec3 vColor;",
    "in float vAlpha;",
    "in float vPhase;",
    "uniform float uSoftness;",
    "uniform float uFlare;",
    "uniform float uMode;",
    "uniform float uTime;",
    "out vec4 outColor;",
    "void main() {",
    "  vec2 p = gl_PointCoord * 2.0 - 1.0;",
    "  if (uMode > 10.5 && uMode < 11.5) {",
    "    float ca = vPhase * 6.283 + uTime * (0.35 + vPhase * 1.1);",
    "    float cc = cos(ca); float ss = sin(ca);",
    "    vec2 q = vec2(cc * p.x - ss * p.y, ss * p.x + cc * p.y);",
    "    float halfW = 0.21 + 0.1 * vPhase;",
    "    float k = abs(q.x) / halfW + abs(q.y) / 0.88;",
    "    if (k > 1.0) discard;",
    "    float facet = smoothstep(0.25, 0.85, q.x * 2.2 + q.y * 0.7 + 0.5);",
    "    float ridge = exp(-abs(q.x - q.y * 0.28) * 22.0);",
    "    float rim = smoothstep(0.68, 1.0, k);",
    "    vec3 cc3 = vColor * (0.6 + 0.62 * facet) + vec3(1.0, 0.9, 0.96) * ridge * 0.5 + vec3(1.0, 0.8, 0.9) * rim * 0.3;",
    "    float calpha = (1.0 - smoothstep(0.8, 1.0, k)) * (0.5 + 0.5 * vPhase) * vAlpha;",
    "    outColor = vec4(cc3 * calpha, calpha);",
    "    return;",
    "  }",
    "  float d = length(p);",
    "  if (d > 1.0) discard;",
    "  float edge = 1.0 - d;",
    "  float halo = pow(edge, uSoftness);",
    "  float core = smoothstep(0.42, 0.0, d);",
    "  float alpha = halo * vAlpha;",
    "  vec3 col = vColor * (0.72 + core * 1.1);",
    "  if (uFlare > 0.5) {",
    "    float rayH = exp(-abs(p.y) * 18.0) * exp(-abs(p.x) * 2.2);",
    "    float rayV = exp(-abs(p.x) * 18.0) * exp(-abs(p.y) * 2.2);",
    "    float rayD = (exp(-abs(p.x - p.y) * 17.0) + exp(-abs(p.x + p.y) * 17.0)) * exp(-d * 2.4) * 0.35;",
    "    float flare = (rayH + rayV + rayD) * (0.5 + 0.5 * halo);",
    "    col += vColor * (flare * 1.6 + core * 0.8);",
    "    alpha = min(1.0, max(alpha, flare * vAlpha * 0.9) + core * vAlpha * 0.45);",
    "  }",
    "  outColor = vec4(col * alpha, alpha);",
    "}"
  ].join("\n");

  var FS_VS = [
    "#version 300 es",
    "precision highp float;",
    "out vec2 vUv;",
    "void main() {",
    "  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));",
    "  vUv = p;",
    "  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);",
    "}"
  ].join("\n");

  var EXTRACT_FS = [
    "#version 300 es",
    "precision highp float;",
    "uniform sampler2D uSrc;",
    "uniform vec2 uHalfTexel;",
    "in vec2 vUv;",
    "out vec4 outColor;",
    "void main() {",
    "  vec3 c = texture(uSrc, vUv + uHalfTexel * vec2(-0.5, -0.5)).rgb;",
    "  c += texture(uSrc, vUv + uHalfTexel * vec2(0.5, -0.5)).rgb;",
    "  c += texture(uSrc, vUv + uHalfTexel * vec2(-0.5, 0.5)).rgb;",
    "  c += texture(uSrc, vUv + uHalfTexel * vec2(0.5, 0.5)).rgb;",
    "  c *= 0.25;",
    "  float b = max(c.r, max(c.g, c.b));",
    "  float w = max(0.0, b - 0.22) / max(b, 0.0001);",
    "  c *= w;",
    "  outColor = vec4(c, 1.0);",
    "}"
  ].join("\n");

  var BLUR_FS = [
    "#version 300 es",
    "precision highp float;",
    "uniform sampler2D uSrc;",
    "uniform vec2 uDir;",
    "in vec2 vUv;",
    "out vec4 outColor;",
    "void main() {",
    "  vec3 c = texture(uSrc, vUv).rgb * 0.227027;",
    "  c += (texture(uSrc, vUv + uDir * 2.49).rgb + texture(uSrc, vUv - uDir * 2.49).rgb) * 0.316216;",
    "  c += (texture(uSrc, vUv + uDir * 5.82).rgb + texture(uSrc, vUv - uDir * 5.82).rgb) * 0.070270;",
    "  outColor = vec4(c, 1.0);",
    "}"
  ].join("\n");

  // Procedural sky only. It is rendered to a half-resolution texture at a lower cadence.
  var SCENE_FS = [
    "#version 300 es",
    "precision highp float;",
    "uniform float uTime;",
    "uniform float uBackgroundMode;",
    "uniform float uHaze;",
    "uniform float uAspect;",
    "in vec2 vUv;",
    "out vec4 outColor;",
    "float hash21(vec2 p) {",
    "  p = fract(p * vec2(123.34, 456.21));",
    "  p += dot(p, p + 45.32);",
    "  return fract(p.x * p.y);",
    "}",
    "float noise(vec2 p) {",
    "  vec2 i = floor(p);",
    "  vec2 f = fract(p);",
    "  f = f * f * (3.0 - 2.0 * f);",
    "  float a = hash21(i);",
    "  float b = hash21(i + vec2(1.0, 0.0));",
    "  float c = hash21(i + vec2(0.0, 1.0));",
    "  float d = hash21(i + vec2(1.0, 1.0));",
    "  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);",
    "}",
    "float fbm(vec2 p) {",
    "  float v = 0.0;",
    "  float a = 0.5;",
    "  for (int i = 0; i < 4; i++) {",
    "    v += a * noise(p);",
    "    p = p * 2.03 + vec2(9.1, 5.2);",
    "    a *= 0.5;",
    "  }",
    "  return v;",
    "}",
    "void main() {",
    "  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);",
    "  vec3 topColor;",
    "  vec3 midColor;",
    "  vec3 botColor;",
    "  vec3 glowColor;",
    "  if (uBackgroundMode < 0.5) {",
    "    topColor = vec3(0.006, 0.012, 0.032);",
    "    midColor = vec3(0.018, 0.050, 0.094);",
    "    botColor = vec3(0.008, 0.017, 0.032);",
    "    glowColor = vec3(0.075, 0.16, 0.235);",
    "  } else if (uBackgroundMode < 1.5) {",
    "    topColor = vec3(0.012, 0.012, 0.052);",
    "    midColor = vec3(0.035, 0.05, 0.125);",
    "    botColor = vec3(0.012, 0.018, 0.045);",
    "    glowColor = vec3(0.065, 0.115, 0.24);",
    "  } else if (uBackgroundMode < 2.5) {",
    "    topColor = vec3(0.028, 0.016, 0.05);",
    "    midColor = vec3(0.11, 0.055, 0.11);",
    "    botColor = vec3(0.018, 0.014, 0.029);",
    "    glowColor = vec3(0.24, 0.105, 0.145);",
    "  } else if (uBackgroundMode < 3.5) {",
    "    topColor = vec3(0.012, 0.014, 0.038);",
    "    midColor = vec3(0.035, 0.052, 0.128);",
    "    botColor = vec3(0.012, 0.016, 0.04);",
    "    glowColor = vec3(0.12, 0.16, 0.36);",
    "  } else {",
    "    topColor = vec3(0.026, 0.006, 0.022);",
    "    midColor = vec3(0.12, 0.025, 0.075);",
    "    botColor = vec3(0.022, 0.006, 0.024);",
    "    glowColor = vec3(0.34, 0.085, 0.18);",
    "  }",
    "  vec3 bg = mix(topColor, midColor, smoothstep(0.0, 0.62, uv.y));",
    "  bg = mix(bg, botColor, smoothstep(0.55, 1.0, uv.y));",
    "  float horizon = exp(-pow((uv.y - 0.665) * 3.1, 2.0));",
    "  float sideGlow = 0.35 + 0.65 * exp(-pow((uv.x - 0.57) * 1.8, 2.0));",
    "  bg += glowColor * horizon * sideGlow * (0.24 + 0.46 * uHaze);",
    "  float fog = fbm(vec2(uv.x * uAspect * 2.1, uv.y * 4.2 - uTime * 0.012));",
    "  float fogBand = exp(-pow((uv.y - 0.735) / 0.115, 2.0));",
    "  bg += mix(vec3(0.23, 0.34, 0.45), glowColor * 1.2, 0.35) * fog * fogBand * (0.045 + 0.2 * uHaze);",
    "  if (uBackgroundMode > 0.5 && uBackgroundMode < 1.5) {",
    "    float x = uv.x * uAspect;",
    "    float w1 = uv.y - (0.18 + 0.09 * sin(x * 1.8 + uTime * 0.035) + 0.04 * sin(x * 3.7 - uTime * 0.025));",
    "    float band1 = exp(-w1 * w1 * 70.0) * (0.45 + 0.55 * fbm(vec2(x * 1.9 + uTime * 0.018, uv.y * 4.0)));",
    "    float w2 = uv.y - (0.27 + 0.075 * sin(x * 1.25 + 1.6 - uTime * 0.028));",
    "    float band2 = exp(-w2 * w2 * 90.0) * (0.35 + 0.65 * fbm(vec2(x * 2.3 - uTime * 0.02, uv.y * 4.5 + 3.1)));",
    "    bg += vec3(0.13, 0.52, 0.43) * band1 * 0.34 + vec3(0.36, 0.19, 0.62) * band2 * 0.31;",
    "  }",
    "  if (uBackgroundMode > 2.5 && uBackgroundMode < 3.5) {",
    "    float nx = uv.x * uAspect;",
    "    float n1 = fbm(vec2(nx * 1.15 + 1.7, uv.y * 2.7 - 0.6));",
    "    float n2 = fbm(vec2(nx * 2.1 - 2.3, uv.y * 4.4 + 4.1));",
    "    float cloud = smoothstep(0.46, 0.82, n1) * smoothstep(0.15, 0.75, uv.y);",
    "    bg += vec3(0.05, 0.12, 0.4) * cloud * 0.34;",
    "    bg += vec3(0.25, 0.13, 0.42) * smoothstep(0.56, 0.88, n2) * 0.15;",
    "    bg += vec3(0.72, 0.45, 0.2) * smoothstep(0.6, 0.88, n1 * n2 * 2.2) * 0.13;",
    "  }",
    "  if (uBackgroundMode > 3.5) {",
    "    float rx = uv.x * uAspect;",
    "    float rn1 = fbm(vec2(rx * 1.2 + 3.1, uv.y * 2.9 - 0.4));",
    "    float rn2 = fbm(vec2(rx * 2.2 - 1.7, uv.y * 4.6 + 2.8));",
    "    bg += vec3(0.32, 0.035, 0.14) * smoothstep(0.43, 0.82, rn1) * smoothstep(0.1, 0.8, uv.y) * 0.8;",
    "    bg += vec3(0.55, 0.14, 0.32) * smoothstep(0.56, 0.9, rn2) * 0.26;",
    "    bg += vec3(0.9, 0.55, 0.5) * smoothstep(0.62, 0.9, rn1 * rn2 * 2.2) * 0.16;",
    "  }",
    "  vec2 sp = vec2(uv.x * uAspect, uv.y) * vec2(105.0, 86.0);",
    "  vec2 cell = floor(sp);",
    "  vec2 f = fract(sp);",
    "  float rnd = hash21(cell);",
    "  vec2 center = vec2(hash21(cell + 17.3), hash21(cell + 39.7));",
    "  float d = length(f - center);",
    "  float star = smoothstep(0.085, 0.0, d) * step(0.972, rnd);",
    "  star *= 0.55 + 0.45 * sin(uTime * (0.3 + rnd * 2.2) + rnd * 40.0);",
    "  bg += vec3(0.72, 0.85, 1.0) * star * (0.5 + (1.0 - uHaze) * 0.25) * (1.0 - smoothstep(0.28, 0.82, uv.y));",
    "  vec2 moonPos = (uv - vec2(0.76, 0.22)) * vec2(uAspect, 1.0);",
    "  bg += vec3(0.13, 0.24, 0.33) * 0.12 * exp(-dot(moonPos, moonPos) * 4.0);",
    "  outColor = vec4(bg, 1.0);",
    "}"
  ].join("\n");

  var COMPOSITE_FS = [
    "#version 300 es",
    "precision highp float;",
    "uniform sampler2D uParticles;",
    "uniform sampler2D uBloom;",
    "uniform sampler2D uBackground;",
    "uniform float uTime;",
    "uniform float uBloomStrength;",
    "uniform float uExposure;",
    "in vec2 vUv;",
    "out vec4 outColor;",
    "float hash21(vec2 p) {",
    "  p = fract(p * vec2(123.34, 456.21));",
    "  p += dot(p, p + 45.32);",
    "  return fract(p.x * p.y);",
    "}",
    "void main() {",
    "  vec3 particle = texture(uParticles, vUv).rgb;",
    "  vec3 bloom = texture(uBloom, vUv).rgb;",
    "  vec3 bg = texture(uBackground, vUv).rgb;",
    "  vec3 hdr = bg + (particle + bloom * uBloomStrength) * uExposure;",
    "  vec3 mapped = vec3(1.0) - exp(-hdr * 1.35);",
    "  mapped = mapped / (1.0 + mapped * 0.08);",
    "  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);",
    "  vec2 vpos = (uv - 0.5) * vec2(1.06, 1.0);",
    "  float vig = 1.0 - smoothstep(0.28, 0.84, length(vpos));",
    "  mapped *= mix(0.7, 1.0, vig);",
    "  float grain = (hash21(gl_FragCoord.xy + floor(uTime * 16.0) * 0.37) - 0.5) * 0.014;",
    "  mapped += grain;",
    "  outColor = vec4(clamp(mapped, 0.0, 1.0), 1.0);",
    "}"
  ].join("\n");

  function noop() {}

  function compileShader(context, type, source) {
    var shader = context.createShader(type);
    context.shaderSource(shader, source);
    context.compileShader(shader);
    if (!context.getShaderParameter(shader, context.COMPILE_STATUS)) {
      var log = context.getShaderInfoLog(shader) || "unknown shader error";
      context.deleteShader(shader);
      throw new Error("Shader compile failed: " + log);
    }
    return shader;
  }

  function makeProgram(context, vsSource, fsSource) {
    var vs = compileShader(context, context.VERTEX_SHADER, vsSource);
    var fs = compileShader(context, context.FRAGMENT_SHADER, fsSource);
    var program = context.createProgram();
    context.attachShader(program, vs);
    context.attachShader(program, fs);
    context.linkProgram(program);
    context.deleteShader(vs);
    context.deleteShader(fs);
    if (!context.getProgramParameter(program, context.LINK_STATUS)) {
      var log = context.getProgramInfoLog(program) || "unknown link error";
      context.deleteProgram(program);
      throw new Error("Program link failed: " + log);
    }
    var uniforms = {};
    var count = context.getProgramParameter(program, context.ACTIVE_UNIFORMS) || 0;
    for (var i = 0; i < count; i++) {
      var info = context.getActiveUniform(program, i);
      if (info) uniforms[info.name] = context.getUniformLocation(program, info.name);
    }
    return { program: program, uniforms: uniforms };
  }

  function WebGLTreeRenderer(options) {
    var self = this;
    this.options = options || {};
    this.canvas = this.options.canvas;
    this.onPhotos = typeof this.options.onPhotos === "function" ? this.options.onPhotos : noop;
    this.onFatal = typeof this.options.onFatal === "function" ? this.options.onFatal : noop;
    this.onContextLost = typeof this.options.onContextLost === "function" ? this.options.onContextLost : noop;
    this.kind = "webgl2";
    this.config = SL.normalizeConfig(null);
    this.active = false;
    this.paused = false;
    this.destroyed = false;
    this.lost = false;
    this.lostTimer = 0;
    this.raf = 0;
    this.simTime = 0;
    this.growStart = 0;
    this.effectStart = 0;
    this.lastTime = 0;
    this.reduced = false;
    this.qualityMode = "auto";
    this.qualityScale = 1;
    this.autoQuality = true;
    this.isMobile = false;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.focusRect = { x: 0, y: 0, width: 1, height: 1 };
    this.floatFbo = false;
    this.targets = null;
    this.geometryByPreset = {};
    this.buffersByPreset = {};
    this.vortexGeometry = null;
    this.vortexBuffers = null;
    this.crystalGeometry = null;
    this.crystalBuffers = null;
    this.geometry = null;
    this.buffers = null;
    this.geometrySeed = 0;
    this.fpsFrames = 0;
    this.fpsAccum = 0;
    this._fastFrames = 0;
    this._lastQualityChange = 0;
    this._photoCount = 0;
    this._needsRender = true;
    this._inViewport = true;
    this._bgDirty = true;
    this._bgRenderedAt = -1;
    this._planKey = "";

    var context = this.canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance"
    });
    if (!context) throw new Error("当前浏览器没有可用的 WebGL2");
    gl = context;
    this.gl = context;
    this.floatFbo = !!(context.getExtension("EXT_color_buffer_float") || context.getExtension("EXT_color_buffer_half_float"));
    this._isMobileQuery = window.matchMedia("(max-width: 900px)");
    this.isMobile = this._isMobileQuery.matches;

    this.orbit = new TM.OrbitController(this.canvas, function () { self._kickLoop(); });
    this._initPrograms();
    this._measure(true);

    this._onLost = function (event) {
      event.preventDefault();
      self.lost = true;
      self._stopLoop();
      self.onContextLost();
      clearTimeout(self.lostTimer);
      self.lostTimer = setTimeout(function () {
        if (self.lost && !self.destroyed) self.onFatal(new Error("WebGL 上下文未能恢复"));
      }, 2600);
    };
    this._onRestored = function () {
      clearTimeout(self.lostTimer);
      try {
        gl = self.gl;
        self._initPrograms();
        self._uploadGeometryFromPresets(self.geometryByPreset, self.vortexGeometry, self.crystalGeometry);
        self._initTargetsPlan(self._computePlan(self.canvas.width, self.canvas.height));
        self.lost = false;
        self.lastTime = performance.now();
        self._needsRender = true;
        if (self.active) self._kickLoop();
      } catch (error) {
        self.onFatal(error);
      }
    };
    this._onResize = function () {
      if (self.destroyed) return;
      self._measure();
      if (self.active) self._kickLoop();
    };
    this._onVisibility = function () {
      self.lastTime = performance.now();
      if (self.active && !document.hidden) self._kickLoop();
    };
    this._onMobileChange = function (event) {
      self.isMobile = event.matches;
      self._needsRender = true;
      self._kickLoop();
    };
    this.canvas.addEventListener("webglcontextlost", this._onLost);
    this.canvas.addEventListener("webglcontextrestored", this._onRestored);
    window.addEventListener("resize", this._onResize);
    document.addEventListener("visibilitychange", this._onVisibility);
    if (this._isMobileQuery.addEventListener) this._isMobileQuery.addEventListener("change", this._onMobileChange);
    this._resizeObserver = new ResizeObserver(function () { self._onResize(); });
    this._resizeObserver.observe(this.canvas);
    if (typeof IntersectionObserver === "function") {
      this._viewObserver = new IntersectionObserver(function (entries) {
        var entry = entries[entries.length - 1];
        self._inViewport = !!entry.isIntersecting;
        if (self._inViewport) {
          self._needsRender = true;
          self._kickLoop();
        } else {
          self._stopLoop();
        }
      }, { threshold: 0.01 });
      this._viewObserver.observe(this.canvas);
    }
  }

  WebGLTreeRenderer.prototype._initPrograms = function () {
    var context = this.gl;
    this.point = makeProgram(context, POINT_VS, POINT_FS);
    this.extract = makeProgram(context, FS_VS, EXTRACT_FS);
    this.blur = makeProgram(context, FS_VS, BLUR_FS);
    this.scene = makeProgram(context, FS_VS, SCENE_FS);
    this.composite = makeProgram(context, FS_VS, COMPOSITE_FS);
    this.fsVao = context.createVertexArray();
  };

  WebGLTreeRenderer.prototype._computePlan = function (backingW, backingH, full) {
    backingW = Math.max(1, backingW | 0);
    backingH = Math.max(1, backingH | 0);
    var pixels = backingW * backingH;
    var budget = 2.0e6;
    var countScale = 1;
    var bgHz = 30;
    if (!full) {
      if (this.qualityMode === "smooth") {
        budget = 0.85e6;
        countScale = 0.72;
        bgHz = 15;
      } else if (this.qualityMode === "cinematic") {
        budget = 3.2e6;
        countScale = 1;
        bgHz = 30;
      } else {
        budget = 2.0e6 * this.qualityScale * this.qualityScale;
        countScale = Math.max(0.62, 1 - (1 - this.qualityScale) * 0.58);
        bgHz = this.qualityScale < 0.8 ? 20 : 30;
      }
    }
    var scale = full ? 1 : Math.min(1, Math.sqrt(budget / Math.max(1, pixels)));
    var particleW = Math.max(1, Math.round(backingW * scale));
    var particleH = Math.max(1, Math.round(backingH * scale));
    var bloomW = Math.max(1, particleW >> 1);
    var bloomH = Math.max(1, particleH >> 1);
    var bgW = Math.max(1, Math.round(backingW * 0.5));
    var bgH = Math.max(1, Math.round(backingH * 0.5));
    return {
      backingW: backingW, backingH: backingH,
      particleW: particleW, particleH: particleH,
      bloomW: bloomW, bloomH: bloomH,
      bgW: bgW, bgH: bgH,
      scale: scale, countScale: countScale, bgHz: bgHz
    };
  };

  WebGLTreeRenderer.prototype._samePlan = function (a, b) {
    return !!a && !!b &&
      a.backingW === b.backingW && a.backingH === b.backingH &&
      a.particleW === b.particleW && a.particleH === b.particleH &&
      a.bloomW === b.bloomW && a.bloomH === b.bloomH &&
      a.bgW === b.bgW && a.bgH === b.bgH;
  };

  WebGLTreeRenderer.prototype._measure = function (force) {
    var rect = this.canvas.getBoundingClientRect();
    var w = rect.width || window.innerWidth || 1;
    var h = rect.height || window.innerHeight || 1;
    var dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
    var bw = Math.max(1, Math.round(w * dpr));
    var bh = Math.max(1, Math.round(h * dpr));
    var changed = force || bw !== this.canvas.width || bh !== this.canvas.height;
    this.width = w;
    this.height = h;
    this.dpr = dpr;
    if (changed) {
      this.canvas.width = bw;
      this.canvas.height = bh;
    }
    var plan = this._computePlan(this.canvas.width, this.canvas.height);
    if (changed || !this.targets || !this._samePlan(plan, this.targets.plan)) {
      this._initTargetsPlan(plan);
      this._needsRender = true;
    }
  };

  WebGLTreeRenderer.prototype._createTarget = function (w, h, useFloat) {
    var context = this.gl;
    var tex = context.createTexture();
    context.bindTexture(context.TEXTURE_2D, tex);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, context.LINEAR);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MAG_FILTER, context.LINEAR);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_S, context.CLAMP_TO_EDGE);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_T, context.CLAMP_TO_EDGE);
    if (useFloat) {
      context.texImage2D(context.TEXTURE_2D, 0, context.RGBA16F, w, h, 0, context.RGBA, context.HALF_FLOAT, null);
    } else {
      context.texImage2D(context.TEXTURE_2D, 0, context.RGBA8, w, h, 0, context.RGBA, context.UNSIGNED_BYTE, null);
    }
    var fbo = context.createFramebuffer();
    context.bindFramebuffer(context.FRAMEBUFFER, fbo);
    context.framebufferTexture2D(context.FRAMEBUFFER, context.COLOR_ATTACHMENT0, context.TEXTURE_2D, tex, 0);
    var status = context.checkFramebufferStatus(context.FRAMEBUFFER);
    if (status !== context.FRAMEBUFFER_COMPLETE) {
      context.bindFramebuffer(context.FRAMEBUFFER, null);
      context.deleteFramebuffer(fbo);
      context.deleteTexture(tex);
      throw new Error("Framebuffer incomplete: 0x" + status.toString(16));
    }
    context.bindFramebuffer(context.FRAMEBUFFER, null);
    return { fbo: fbo, tex: tex, w: w, h: h };
  };

  WebGLTreeRenderer.prototype._deleteTargetObject = function (target) {
    if (!target || !this.gl) return;
    try {
      this.gl.deleteFramebuffer(target.fbo);
      this.gl.deleteTexture(target.tex);
    } catch (error) { /* context may be lost */ }
  };

  WebGLTreeRenderer.prototype._destroyTargets = function () {
    if (!this.targets) return;
    this._deleteTargetObject(this.targets.particle);
    this._deleteTargetObject(this.targets.bloomA);
    this._deleteTargetObject(this.targets.bloomB);
    this._deleteTargetObject(this.targets.bg);
    this.targets = null;
  };

  WebGLTreeRenderer.prototype._initTargetsPlan = function (plan) {
    if (this.lost || !this.gl) return;
    var context = this.gl;
    this._destroyTargets();
    var useFloat = this.floatFbo;
    var particle, a, b;
    if (useFloat) {
      try {
        particle = this._createTarget(plan.particleW, plan.particleH, true);
        a = this._createTarget(plan.bloomW, plan.bloomH, true);
        b = this._createTarget(plan.bloomW, plan.bloomH, true);
      } catch (error) {
        useFloat = false;
        this.floatFbo = false;
        this._deleteTargetObject(particle);
        this._deleteTargetObject(a);
        this._deleteTargetObject(b);
        particle = a = b = null;
      }
    }
    if (!useFloat) {
      if (!particle) particle = this._createTarget(plan.particleW, plan.particleH, false);
      if (!a) a = this._createTarget(plan.bloomW, plan.bloomH, false);
      if (!b) b = this._createTarget(plan.bloomW, plan.bloomH, false);
    }
    var bg = this._createTarget(plan.bgW, plan.bgH, false);
    this.targets = { particle: particle, bloomA: a, bloomB: b, bg: bg, w: plan.backingW, h: plan.backingH, plan: plan };
    this._planKey = [plan.particleW, plan.particleH, plan.bgW, plan.bgH].join("x");
    this._bgDirty = true;
    this._bgRenderedAt = -1;
    context.bindFramebuffer(context.FRAMEBUFFER, null);
  };

  WebGLTreeRenderer.prototype._refreshTargets = function () {
    if (this.lost || !this.gl) return;
    var plan = this._computePlan(this.canvas.width, this.canvas.height);
    if (!this.targets || !this._samePlan(plan, this.targets.plan)) {
      this._initTargetsPlan(plan);
    }
    this._needsRender = true;
  };

  WebGLTreeRenderer.prototype._clearBufferObjects = function () {
    if (!this.gl) return;
    var context = this.gl;
    Object.keys(this.buffersByPreset).forEach(function (preset) {
      var map = this.buffersByPreset[preset];
      Object.keys(map).forEach(function (key) {
        var buffer = map[key];
        try {
          context.deleteVertexArray(buffer.vao);
          context.deleteBuffer(buffer.vbo);
        } catch (error) { /* noop */ }
      });
    }, this);
    this.buffersByPreset = {};
    this.buffers = null;
    if (this.vortexBuffers) {
      Object.keys(this.vortexBuffers).forEach(function (key) {
        var buffer = this.vortexBuffers[key];
        try {
          context.deleteVertexArray(buffer.vao);
          context.deleteBuffer(buffer.vbo);
        } catch (error) { /* noop */ }
      }, this);
    }
    this.vortexBuffers = null;
    if (this.crystalBuffers) {
      Object.keys(this.crystalBuffers).forEach(function (key) {
        var buffer = this.crystalBuffers[key];
        try { context.deleteVertexArray(buffer.vao); context.deleteBuffer(buffer.vbo); } catch (error) {}
      }, this);
    }
    this.crystalBuffers = null;
  };

  WebGLTreeRenderer.prototype._createPointBuffer = function (particleBuffer) {
    var context = this.gl;
    var vao = context.createVertexArray();
    var vbo = context.createBuffer();
    context.bindVertexArray(vao);
    context.bindBuffer(context.ARRAY_BUFFER, vbo);
    context.bufferData(context.ARRAY_BUFFER, particleBuffer.data, context.STATIC_DRAW);
    var stride = 40;
    context.enableVertexAttribArray(0);
    context.vertexAttribPointer(0, 3, context.FLOAT, false, stride, 0);
    context.enableVertexAttribArray(1);
    context.vertexAttribPointer(1, 4, context.FLOAT, false, stride, 12);
    context.enableVertexAttribArray(2);
    context.vertexAttribPointer(2, 3, context.FLOAT, false, stride, 28);
    context.bindVertexArray(null);
    return { vao: vao, vbo: vbo, count: particleBuffer.count };
  };

  WebGLTreeRenderer.prototype._activatePreset = function (preset) {
    var id = preset;
    if (!this.geometryByPreset[id]) {
      var keys = Object.keys(this.geometryByPreset);
      id = keys.length ? keys[0] : null;
    }
    this.geometry = id ? this.geometryByPreset[id] : null;
    this.buffers = id ? this.buffersByPreset[id] : null;
    this.activePresetId = id;
  };

  WebGLTreeRenderer.prototype._uploadGeometryFromPresets = function (presets, vortexGeo, crystalGeo) {
    if (this.lost || !this.gl) return;
    if (presets) this.geometryByPreset = presets;
    if (vortexGeo !== undefined) this.vortexGeometry = vortexGeo;
    if (crystalGeo !== undefined) this.crystalGeometry = crystalGeo;
    this._clearBufferObjects();
    var TM_PRESETS = TM.GEOMETRY_PRESETS;
    for (var p = 0; p < TM_PRESETS.length; p++) {
      var preset = TM_PRESETS[p];
      var geo = this.geometryByPreset[preset];
      if (!geo) continue;
      var map = {};
      for (var name in geo) {
        if (!Object.prototype.hasOwnProperty.call(geo, name)) continue;
        if (!geo[name] || !geo[name].data) continue;
        map[name] = this._createPointBuffer(geo[name]);
      }
      this.buffersByPreset[preset] = map;
    }
    if (this.vortexGeometry) {
      this.vortexBuffers = {};
      for (var vname in this.vortexGeometry) {
        if (!Object.prototype.hasOwnProperty.call(this.vortexGeometry, vname)) continue;
        var vb = this.vortexGeometry[vname];
        if (!vb || !vb.data) continue;
        this.vortexBuffers[vname] = this._createPointBuffer(vb);
      }
    }
    if (this.crystalGeometry) {
      this.crystalBuffers = {};
      for (var cname in this.crystalGeometry) {
        if (!Object.prototype.hasOwnProperty.call(this.crystalGeometry, cname)) continue;
        var cb = this.crystalGeometry[cname];
        if (cb && cb.data) this.crystalBuffers[cname] = this._createPointBuffer(cb);
      }
    }
    this.geometrySeed = this.geometryByPreset.frost ? this.geometryByPreset.frost.seed : this.config.tree.seed;
    this._activatePreset(this.config.scene.preset);
  };

  WebGLTreeRenderer.prototype.setGeometry = function (payload) {
    if (!payload) return;
    var presets = payload.presets || payload;
    var vortex = payload.vortex !== undefined ? payload.vortex : this.vortexGeometry;
    var crystal = payload.crystal !== undefined ? payload.crystal : this.crystalGeometry;
    this.geometryByPreset = presets;
    this.vortexGeometry = vortex;
    this.crystalGeometry = crystal;
    if (this.lost || !this.gl) return;
    this._uploadGeometryFromPresets(presets, vortex, crystal);
    this._activatePreset(this.config.scene.preset);
    this._needsRender = true;
    this._kickLoop();
  };

  WebGLTreeRenderer.prototype._deleteGeometry = function () {
    this._clearBufferObjects();
    this.geometryByPreset = {};
    this.vortexGeometry = null;
    this.crystalGeometry = null;
    this.geometry = null;
  };

  WebGLTreeRenderer.prototype.setFocusRect = function (rect) {
    if (!rect) return;
    this.focusRect = {
      x: rect.x,
      y: rect.y,
      width: Math.max(1, rect.width),
      height: Math.max(1, rect.height)
    };
    this._needsRender = true;
    this._kickLoop();
  };

  WebGLTreeRenderer.prototype.setConfig = function (rawConfig, alreadyNormalized) {
    var next = alreadyNormalized ? rawConfig : SL.normalizeConfig(rawConfig);
    var prev = this.config;
    var qualityChanged = next.scene.quality !== this.qualityMode;
    var presetChanged = next.scene.preset !== prev.scene.preset;
    var effectChanged = next.scene.effect !== prev.scene.effect;
    var backgroundChanged = next.scene.background !== prev.scene.background || next.scene.haze !== prev.scene.haze;
    this.config = next;
    this.orbit.setAuto(next.scene.autoRotate);
    this.orbit.setReducedMotion(this.reduced);
    if (qualityChanged) {
      this.qualityMode = next.scene.quality;
      if (this.qualityMode === "auto") this.qualityScale = 1;
      this._fastFrames = 0;
      this.fpsFrames = 0;
      this.fpsAccum = 0;
      this._refreshTargets();
    } else if (presetChanged || backgroundChanged) {
      this._bgDirty = true;
    }
    if (backgroundChanged) this._bgDirty = true;
    if (presetChanged) this._activatePreset(next.scene.preset);
    if (effectChanged) {
      this.effectStart = this.simTime;
      if (next.scene.effect !== "classic") this.growStart = this.simTime;
    }
    this._needsRender = true;
    this._kickLoop();
  };

  WebGLTreeRenderer.prototype.setReducedMotion = function (reduced) {
    this.reduced = !!reduced;
    this.orbit.setReducedMotion(this.reduced);
    this._needsRender = true;
  };

  WebGLTreeRenderer.prototype.setPaused = function (paused) {
    paused = !!paused;
    this.paused = paused;
    this.orbit.setPaused(paused);
    if (paused) {
      this.orbit.settle();
    } else {
      this._needsRender = true;
    }
    this._kickLoop();
  };

  WebGLTreeRenderer.prototype.replay = function () {
    this.growStart = this.simTime;
    this.effectStart = this.simTime;
    this._needsRender = true;
    this._kickLoop();
  };

  WebGLTreeRenderer.prototype.requestRender = function () {
    this._needsRender = true;
    this._kickLoop();
  };

  WebGLTreeRenderer.prototype.resetCamera = function () {
    this.orbit.reset();
  };

  WebGLTreeRenderer.prototype.setActive = function (active) {
    active = !!active;
    if (this.active !== active) {
      this.active = active;
      this.orbit.setEnabled(active);
      if (active) {
        this._measure();
        this.fpsFrames = 0;
        this.fpsAccum = 0;
        this._needsRender = true;
      } else {
        this._stopLoop();
      }
    }
    if (this.active) this._kickLoop();
  };

  WebGLTreeRenderer.prototype._shouldContinue = function () {
    if (this._needsRender) return true;
    if (!this.paused) return true;
    if (this.orbit.pointers.size > 0) return true;
    if (this.orbit.isMoving()) return true;
    return false;
  };

  WebGLTreeRenderer.prototype._queueFrame = function () {
    if (this.raf || !this.active || this.destroyed || this.lost || !this._inViewport) return;
    var self = this;
    this.raf = requestAnimationFrame(function (now) {
      self.raf = 0;
      if (!self.active || self.destroyed || self.lost || !self._inViewport) return;
      self._frame(now);
      self._needsRender = false;
      if (self._shouldContinue()) self._queueFrame();
    });
  };

  WebGLTreeRenderer.prototype._kickLoop = function () {
    if (!this.active || this.destroyed || this.lost || !this._inViewport) return;
    if (this.raf) return;
    this.lastTime = performance.now();
    this._queueFrame();
  };

  WebGLTreeRenderer.prototype._startLoop = function () {
    this._kickLoop();
  };

  WebGLTreeRenderer.prototype._stopLoop = function () {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  };

  WebGLTreeRenderer.prototype._frame = function (now) {
    var rawDt = this.lastTime ? (now - this.lastTime) / 1000 : 0.016;
    this.lastTime = now;
    var dt = Math.min(0.05, Math.max(0, rawDt));
    if (!this.paused) this.simTime += dt;
    this.orbit.update(dt);
    if (!this.targets) this._measure(true);
    if (this.geometry && this.buffers) {
      var info = this._renderScene({
        cssW: this.width,
        cssH: this.height,
        targetW: this.canvas.width,
        targetH: this.canvas.height,
        focusRect: this.focusRect
      });
      var photos = TM.computePhotoScreens(info.camera, info.framing, this.config.photos);
      this._photoCount = photos.length;
      this.onPhotos(photos);
    }
    if (this.qualityMode === "auto" && !this.paused && rawDt > 0 && rawDt < 0.2 && this.simTime > 2.0) {
      this.fpsAccum += rawDt;
      this.fpsFrames++;
      if (this.fpsFrames >= 45) {
        var avg = this.fpsAccum / this.fpsFrames;
        this.fpsAccum = 0;
        this.fpsFrames = 0;
        var wall = performance.now();
        if (avg > 0.03 && this.qualityScale > 0.52 && wall - this._lastQualityChange > 700) {
          this.qualityScale = Math.max(0.52, this.qualityScale - 0.16);
          this._lastQualityChange = wall;
          this._fastFrames = 0;
          this._refreshTargets();
          this._kickLoop();
        } else if (avg < 0.0175 && this.qualityScale < 1 && wall - this._lastQualityChange > 2400) {
          this._fastFrames++;
          if (this._fastFrames >= 2) {
            this.qualityScale = Math.min(1, this.qualityScale + 0.1);
            this._fastFrames = 0;
            this._lastQualityChange = wall;
            this._refreshTargets();
            this._kickLoop();
          }
        } else {
          this._fastFrames = 0;
        }
      }
    }
  };

  WebGLTreeRenderer.prototype._bindPointUniforms = function (info) {
    var context = this.gl;
    var u = this.point.uniforms;
    var config = this.config;
    var vortex = config.scene.effect === "vortex";
    var crystal = config.scene.effect === "crystal";
    var growSpan = vortex ? 4.2 : (crystal ? 3.0 : 3.8);
    var growDelay = crystal ? 4.0 : 0;
    var grow = info.forceGrow ? 1 : (this.reduced ? TM.clamp((this.simTime - this.growStart) / 0.78, 0, 1) : TM.clamp((this.simTime - this.growStart - growDelay) / growSpan, 0, 1));
    var effectTime = (info.forceGrow || this.reduced) ? 99 : Math.max(0, this.simTime - this.effectStart);
    var charge = 0, burst = 0, rejoin = 0, shock = 0;
    if (crystal && !info.forceGrow && !this.reduced) {
      var cs = TM.clamp((effectTime - 7.8) / 1.1, 0, 1);
      var co = TM.clamp((effectTime - 9.15) / 0.2, 0, 1);
      charge = cs * cs * (3 - 2 * cs) * (1 - co * co * (3 - 2 * co));
      var ex = TM.clamp((effectTime - 9.15) / 0.35, 0, 1);
      var expand = 1 - Math.pow(1 - ex, 3);
      var rj = TM.clamp((effectTime - 10.9) / 2.9, 0, 1);
      rejoin = rj * rj * (3 - 2 * rj);
      burst = expand * (1 - rejoin);
      shock = TM.clamp((effectTime - 9.12) / 1.15, 0, 1);
    }
    var accent = SL.hexToRgb(config.tree.accent);
    var weatherMode = config.scene.weather === "snow" ? 0 : (config.scene.weather === "motes" ? 1 : 2);
    context.useProgram(this.point.program);
    context.uniformMatrix4fv(u.uView, false, info.camera.view);
    context.uniformMatrix4fv(u.uProj, false, info.proj);
    context.uniform1f(u.uTime, this.simTime);
    context.uniform1f(u.uZoom, info.framing.zoom);
    context.uniform1f(u.uPointScale, info.particleH * 0.5 * TM.FOCAL * info.framing.zoom);
    context.uniform1f(u.uGrow, grow);
    context.uniform1f(u.uEffectTime, effectTime);
    context.uniform1f(u.uEffectSpeed, this.reduced ? 0.0 : 1.0);
    context.uniform1f(u.uBurst, burst);
    context.uniform1f(u.uCharge, charge);
    context.uniform1f(u.uRejoin, rejoin);
    context.uniform1f(u.uShock, shock);
    context.uniform1f(u.uWeatherMode, weatherMode);
    context.uniform1f(u.uWeatherSpeed, config.scene.speed / 100);
    context.uniform1f(u.uWind, config.scene.wind / 100);
    context.uniform1f(u.uBrightness, config.tree.brightness / 100);
    context.uniform2f(u.uShift, info.framing.shiftX, info.framing.shiftY);
    context.uniform3f(u.uAccent, accent[0], accent[1], accent[2]);
    context.uniform3f(u.uTopperPos, TM.TOPPER_POS[0], TM.TOPPER_POS[1], TM.TOPPER_POS[2]);
    context.uniform3f(u.uCamRight, info.camera.right[0], info.camera.right[1], info.camera.right[2]);
    context.uniform3f(u.uCamUp, info.camera.up[0], info.camera.up[1], info.camera.up[2]);
  };

  WebGLTreeRenderer.prototype._callPoints = function (buffer, count, mode, softness, tintAmount, tintGain, flare) {
    if (!buffer || count <= 0) return;
    var context = this.gl;
    var u = this.point.uniforms;
    context.uniform1f(u.uMode, mode);
    context.uniform1f(u.uSoftness, softness);
    context.uniform1f(u.uTintAmount, tintAmount);
    context.uniform1f(u.uTintGain, tintGain == null ? 1 : tintGain);
    context.uniform1f(u.uFlare, flare ? 1 : 0);
    context.bindVertexArray(buffer.vao);
    context.drawArrays(context.POINTS, 0, Math.min(buffer.count, Math.floor(count)));
  };

  WebGLTreeRenderer.prototype._renderScene = function (opts) {
    var context = this.gl;
    var config = this.config;
    var targets = this.targets;
    if (!targets) return null;
    var plan = targets.plan;
    var targetW = opts.targetW;
    var targetH = opts.targetH;
    var framing = TM.computeFraming(opts.focusRect || this.focusRect, opts.cssW, opts.cssH, this.orbit.zoom, config.tree.scale);
    var camera = TM.buildCamera(this.orbit);
    var proj = TM.perspective(TM.FOV_Y, opts.cssW / opts.cssH, TM.NEAR, TM.FAR);
    var info = {
      camera: camera, framing: framing, proj: proj,
      targetW: targetW, targetH: targetH, particleH: targets.particle.h,
      plan: plan, forceGrow: !!opts.forceGrow
    };
    var interval = 1 / Math.max(1, plan.bgHz);
    var updateBackground = !!opts.forceBackground || this._bgDirty || this._bgRenderedAt < 0 || (this.simTime - this._bgRenderedAt) >= interval;

    context.disable(context.DEPTH_TEST);
    context.disable(context.CULL_FACE);
    context.disable(context.BLEND);
    if (updateBackground) {
      context.bindFramebuffer(context.FRAMEBUFFER, targets.bg.fbo);
      context.viewport(0, 0, targets.bg.w, targets.bg.h);
      context.useProgram(this.scene.program);
      var su = this.scene.uniforms;
      context.uniform1f(su.uTime, this.simTime);
      context.uniform1f(su.uBackgroundMode, config.scene.background === "night" ? 0 : (config.scene.background === "aurora" ? 1 : (config.scene.background === "dusk" ? 2 : (config.scene.background === "nebula" ? 3 : 4))));
      context.uniform1f(su.uHaze, config.scene.haze / 100);
      context.uniform1f(su.uAspect, targetW / targetH);
      context.bindVertexArray(this.fsVao);
      context.drawArrays(context.TRIANGLES, 0, 3);
      this._bgRenderedAt = this.simTime;
      this._bgDirty = false;
    }

    var buffers = this.buffers;
    var geo = this.geometry;
    var q = this.qualityScale * plan.countScale;
    var mobile = this.isMobile;
    var vortex = config.scene.effect === "vortex";
    var crystal = config.scene.effect === "crystal";
    var vortexBuffers = this.vortexBuffers;
    var crystalBuffers = this.crystalBuffers;
    if (buffers && geo) {
      var scalar = (mobile ? 0.58 : 0.92) * q;
      context.bindFramebuffer(context.FRAMEBUFFER, targets.particle.fbo);
      context.viewport(0, 0, targets.particle.w, targets.particle.h);
      context.enable(context.BLEND);
      context.blendEquation(context.FUNC_ADD);
      context.blendFunc(context.ONE, context.ONE);
      context.clearColor(0, 0, 0, 0);
      context.clear(context.COLOR_BUFFER_BIT);
      this._bindPointUniforms(info);

      this._callPoints(buffers.ambient, Math.floor(geo.ambient.count * scalar), 5, 2.22, 0.0, 1.0);
      if (vortex && vortexBuffers && vortexBuffers.galaxy) {
        var galaxyCount = Math.floor(vortexBuffers.galaxy.count * Math.min(1, q) * (mobile ? 0.55 : 1));
        this._callPoints(vortexBuffers.galaxy, galaxyCount, 8, 2.15, 0.0, 1.0);
      } else if (!crystal) {
        this._callPoints(buffers.ground, Math.floor(geo.ground.count * scalar), 5, 2.05, 0.0, 1.0);
      }
      this._callPoints(buffers.tree, Math.floor(geo.tree.count * scalar), 0, 2.22, 0.0, 1.0);
      if (config.tree.ribbon) {
        this._callPoints(buffers.ribbon, geo.ribbon.count, 1, 2.52, 0.88, 1.02);
      }
      this._callPoints(buffers.lights, TM.clamp(config.tree.lightCount, 24, 72), 2, 2.5, 0.78, 1.05);
      if (config.tree.topper === "star") {
        this._callPoints(buffers.star, Math.floor(geo.star.count * (mobile ? 0.68 : 1) * q), 3, 2.25, 0.64, 1.06);
      } else if (config.tree.topper === "heart") {
        this._callPoints(buffers.heart, Math.floor(geo.heart.count * (mobile ? 0.68 : 1) * q), 3, 2.25, 0.64, 1.06);
      }
      if (vortex && vortexBuffers) {
        if (vortexBuffers.streams) {
          this._callPoints(vortexBuffers.streams, Math.floor(vortexBuffers.streams.count * Math.min(1, q) * (mobile ? 0.5 : 1)), 9, 2.38, 0.0, 1.0);
        }
        if (vortexBuffers.orbits && config.tree.topper !== "none") {
          this._callPoints(vortexBuffers.orbits, Math.floor(vortexBuffers.orbits.count * Math.min(1, q) * (mobile ? 0.72 : 1)), 7, 2.45, 0.0, 1.0);
        }
        if (vortexBuffers.sparkles) {
          this._callPoints(vortexBuffers.sparkles, Math.floor(vortexBuffers.sparkles.count * Math.min(1, q) * (mobile ? 0.82 : 1)), 10, 1.0, 0.0, 1.0, 1);
        }
      }
      if (crystal && crystalBuffers) {
        if (crystalBuffers.portal) {
          this._callPoints(crystalBuffers.portal, Math.floor(crystalBuffers.portal.count * Math.min(1, q) * (mobile ? 0.65 : 1)), 12, 2.15, 0.0, 1.0);
        }
        if (crystalBuffers.gift) {
          this._callPoints(crystalBuffers.gift, Math.floor(crystalBuffers.gift.count * Math.min(1, q) * (mobile ? 0.72 : 1)), 13, 2.25, 0.0, 1.0);
        }
        if (crystalBuffers.crystals) {
          this._callPoints(crystalBuffers.crystals, Math.floor(crystalBuffers.crystals.count * Math.min(1, q) * (mobile ? 0.82 : 1)), 11, 1.0, 0.0, 1.0);
        }
        if (crystalBuffers.heartHalo) {
          this._callPoints(crystalBuffers.heartHalo, Math.floor(crystalBuffers.heartHalo.count * Math.min(1, q) * (mobile ? 0.82 : 1)), 14, 2.0, 0.0, 1.0);
        }
        if (crystalBuffers.shock) {
          this._callPoints(crystalBuffers.shock, Math.floor(crystalBuffers.shock.count * Math.min(1, q) * (mobile ? 0.75 : 1)), 15, 2.0, 0.0, 1.0);
        }
      }
      if (config.scene.weather !== "none" && config.scene.intensity > 0) {
        var weatherCount = Math.floor(2000 * (config.scene.intensity / 100) * (mobile ? 0.64 : 1) * q);
        this._callPoints(buffers.snow, Math.min(geo.snow.count, weatherCount), 4, 2.72, 0.34, 1.0);
      }
      context.bindVertexArray(null);
      context.disable(context.BLEND);

      context.bindFramebuffer(context.FRAMEBUFFER, targets.bloomA.fbo);
      context.viewport(0, 0, targets.bloomA.w, targets.bloomA.h);
      context.useProgram(this.extract.program);
      context.activeTexture(context.TEXTURE0);
      context.bindTexture(context.TEXTURE_2D, targets.particle.tex);
      context.uniform1i(this.extract.uniforms.uSrc, 0);
      context.uniform2f(this.extract.uniforms.uHalfTexel, 1 / targets.particle.w, 1 / targets.particle.h);
      context.bindVertexArray(this.fsVao);
      context.drawArrays(context.TRIANGLES, 0, 3);

      context.useProgram(this.blur.program);
      context.bindFramebuffer(context.FRAMEBUFFER, targets.bloomB.fbo);
      context.bindTexture(context.TEXTURE_2D, targets.bloomA.tex);
      context.uniform1i(this.blur.uniforms.uSrc, 0);
      context.uniform2f(this.blur.uniforms.uDir, 1 / targets.bloomA.w, 0);
      context.drawArrays(context.TRIANGLES, 0, 3);

      context.bindFramebuffer(context.FRAMEBUFFER, targets.bloomA.fbo);
      context.bindTexture(context.TEXTURE_2D, targets.bloomB.tex);
      context.uniform2f(this.blur.uniforms.uDir, 0, 1 / targets.bloomA.h);
      context.drawArrays(context.TRIANGLES, 0, 3);
    }

    context.bindFramebuffer(context.FRAMEBUFFER, null);
    context.viewport(0, 0, targetW, targetH);
    context.useProgram(this.composite.program);
    var cu = this.composite.uniforms;
    context.activeTexture(context.TEXTURE0);
    context.bindTexture(context.TEXTURE_2D, targets.particle.tex);
    context.uniform1i(cu.uParticles, 0);
    context.activeTexture(context.TEXTURE1);
    context.bindTexture(context.TEXTURE_2D, targets.bloomA.tex);
    context.uniform1i(cu.uBloom, 1);
    context.activeTexture(context.TEXTURE2);
    context.bindTexture(context.TEXTURE_2D, targets.bg.tex);
    context.uniform1i(cu.uBackground, 2);
    context.uniform1f(cu.uTime, this.simTime);
    context.uniform1f(cu.uBloomStrength, (config.tree.glow / 100) * 1.22);
    context.uniform1f(cu.uExposure, 1.04);
    context.bindVertexArray(this.fsVao);
    context.drawArrays(context.TRIANGLES, 0, 3);
    context.bindVertexArray(null);
    context.activeTexture(context.TEXTURE2);
    context.bindTexture(context.TEXTURE_2D, null);
    context.activeTexture(context.TEXTURE1);
    context.bindTexture(context.TEXTURE_2D, null);
    context.activeTexture(context.TEXTURE0);
    context.bindTexture(context.TEXTURE_2D, null);
    return info;
  };

  WebGLTreeRenderer.prototype.snapshot = function (width, height, focusRect) {
    if (this.lost || !this.gl) return null;
    var context = this.gl;
    var canvas = this.canvas;
    var oldW = canvas.width;
    var oldH = canvas.height;
    var w = Math.max(2, Math.round(width));
    var h = Math.max(2, Math.round(height));
    var rect = focusRect || { x: w * 0.07, y: h * 0.035, width: w * 0.86, height: h * 0.61 };
    try {
      canvas.width = w;
      canvas.height = h;
      var fullPlan = this._computePlan(w, h, true);
      this._initTargetsPlan(fullPlan);
      var info = this._renderScene({
        cssW: w, cssH: h, targetW: w, targetH: h,
        focusRect: rect, forceGrow: true, forceBackground: true
      });
      context.finish();
      var out = document.createElement("canvas");
      out.width = w;
      out.height = h;
      out.getContext("2d").drawImage(canvas, 0, 0);
      var photos = TM.computePhotoScreens(info.camera, info.framing, this.config.photos);
      return { canvas: out, photos: photos, framing: info.framing };
    } finally {
      canvas.width = oldW;
      canvas.height = oldH;
      try {
        this._initTargetsPlan(this._computePlan(oldW, oldH));
      } catch (error) { /* noop */ }
      this.lastTime = performance.now();
      this._needsRender = true;
    }
  };

  WebGLTreeRenderer.prototype.getPhotoPositions = function () {
    var framing = TM.computeFraming(this.focusRect, this.width, this.height, this.orbit.zoom, this.config.tree.scale);
    var camera = TM.buildCamera(this.orbit);
    return TM.computePhotoScreens(camera, framing, this.config.photos);
  };

  WebGLTreeRenderer.prototype.destroy = function () {
    if (this.destroyed) return;
    this.active = false;
    this._stopLoop();
    clearTimeout(this.lostTimer);
    this.canvas.removeEventListener("webglcontextlost", this._onLost);
    this.canvas.removeEventListener("webglcontextrestored", this._onRestored);
    window.removeEventListener("resize", this._onResize);
    document.removeEventListener("visibilitychange", this._onVisibility);
    if (this._isMobileQuery.removeEventListener) this._isMobileQuery.removeEventListener("change", this._onMobileChange);
    if (this._resizeObserver) this._resizeObserver.disconnect();
    if (this._viewObserver) this._viewObserver.disconnect();
    this.orbit.destroy();
    this._deleteGeometry();
    this._destroyTargets();
    this.destroyed = true;
  };

  SL.WebGLTreeRenderer = WebGLTreeRenderer;
})(window);
