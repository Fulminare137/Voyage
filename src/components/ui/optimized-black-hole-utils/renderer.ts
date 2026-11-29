export interface RendererOptions {
  canvas: HTMLCanvasElement;
}

export interface BlackHoleRenderer {
  ready: Promise<void>;
  dispose: () => void;
}

const VERTEX_SHADER = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

// High-precision Schwarzschild relativistic black hole raytracer
const FRAGMENT_SHADER = `
  precision highp float;

  uniform vec2 u_resolution;
  uniform float u_time;
  uniform vec2 u_pointer;

  #define PI 3.14159265359

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 6; i++) {
      v += a * noise(p);
      p = rot * p * 2.03;
      a *= 0.5;
    }
    return v;
  }

  float stars(vec3 dir) {
    vec2 uv = vec2(atan(dir.z, dir.x) / (2.0 * PI) + 0.5, acos(clamp(dir.y, -1.0, 1.0)) / PI);
    float s = 0.0;

    vec2 g1 = uv * vec2(210.0, 105.0);
    vec2 id1 = floor(g1);
    vec2 f1 = fract(g1) - 0.5;
    float r1 = hash(id1);
    if (r1 > 0.968) {
      float d = length(f1 - (vec2(hash(id1 + 1.1), hash(id1 + 2.3)) - 0.5) * 0.65);
      float twinkle = 0.8 + 0.2 * sin(u_time * 1.4 + r1 * 120.0);
      s += smoothstep(0.11, 0.0, d) * (r1 - 0.968) * 32.0 * twinkle;
    }

    vec2 g2 = uv * vec2(380.0, 190.0);
    vec2 id2 = floor(g2);
    vec2 f2 = fract(g2) - 0.5;
    float r2 = hash(id2 + 9.7);
    if (r2 > 0.98) {
      float d = length(f2);
      s += smoothstep(0.09, 0.0, d) * 0.5;
    }

    return s;
  }

  float diskSample(vec3 hit, vec3 rayDir, float diskInner, float diskOuter) {
    float hr = length(hit.xz);
    if (hr <= diskInner || hr >= diskOuter) return 0.0;

    float radial = (hr - diskInner) / (diskOuter - diskInner);
    float angle = atan(hit.z, hit.x);

    // Keplerian differential shear
    float omega = 2.1 / pow(hr, 1.2);
    float shearedAngle = angle + u_time * 0.28 * omega + 2.8 / (hr + 0.4);

    // Domain-warped turbulent plasma filaments
    vec2 p = vec2(log(hr) * 6.5, shearedAngle * 2.4);
    float warp = fbm(p * 1.4 + vec2(0.0, u_time * 0.07));
    float filaments = fbm(p * vec2(2.2, 4.5) + vec2(warp * 1.8, -u_time * 0.1));
    float fine = fbm(p * vec2(5.0, 9.0) - vec2(warp * 1.1, u_time * 0.14));

    // Bright inner rim + subtle concentric striations
    float innerPeak = smoothstep(0.0, 0.06, radial) * exp(-radial * 2.2);
    float outerTail = pow(1.0 - radial, 1.65) * smoothstep(0.0, 0.08, radial);
    float striations = 0.55 + 0.45 * sin(hr * 11.0 + warp * 5.0);

    float density = (innerPeak * 1.35 + outerTail * 0.85) * (0.3 + 0.7 * filaments) * (0.55 + 0.45 * fine) * striations;

    // Relativistic Doppler beaming (approaching left side brighter)
    vec3 tangent = normalize(vec3(-hit.z, 0.0, hit.x));
    float doppler = clamp(1.0 + 0.55 * dot(tangent, -rayDir), 0.3, 1.85);

    return density * doppler;
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);

    // Frame the black hole large on the upper-right, matching Gargantua framing
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 offset = aspect > 1.1 ? vec2(0.36, 0.06) : vec2(0.08, 0.04);
    uv -= offset;

    // Close camera so the event horizon & lensed halo dominate the frame
    float camDist = 6.2;
    float yaw = -0.28 + u_pointer.x * 0.14;
    float pitch = 0.19 + u_pointer.y * 0.10;

    vec3 camPos = vec3(
      camDist * cos(pitch) * sin(yaw),
      camDist * sin(pitch),
      camDist * cos(pitch) * cos(yaw)
    );

    vec3 forward = normalize(-camPos);
    // Diagonal Gargantua-style tilt
    vec3 worldUp = normalize(vec3(-0.24, 1.0, 0.0));
    vec3 right = normalize(cross(forward, worldUp));
    vec3 up = cross(right, forward);

    vec3 rayPos = camPos;
    vec3 rayDir = normalize(forward * 1.18 + uv.x * right + uv.y * up);

    float rs = 1.0;
    float diskInner = 1.95;
    float diskOuter = 6.8;

    float totalLight = 0.0;
    float minR = 100.0;
    bool hitHorizon = false;

    vec3 prevPos = rayPos;

    for (int i = 0; i < 140; i++) {
      float r = length(rayPos);
      minR = min(minR, r);

      if (r < rs * 1.005) {
        hitHorizon = true;
        break;
      }
      if (r > 18.0) {
        break;
      }

      // Fine adaptive step near photon sphere and disk plane
      float stepSize = clamp((r - rs * 0.9) * 0.07, 0.022, 0.35);
      if (abs(rayPos.y) < 0.3 && r < diskOuter + 0.5) {
        stepSize = min(stepSize, 0.045);
      }

      vec3 h = cross(rayPos, rayDir);
      float h2 = dot(h, h);
      vec3 accel = -1.5 * rs * h2 * rayPos / pow(r, 5.0);

      prevPos = rayPos;
      rayDir = normalize(rayDir + accel * stepSize);
      rayPos += rayDir * stepSize;

      // Plane crossing (y = 0)
      if ((prevPos.y > 0.0 && rayPos.y <= 0.0) || (prevPos.y < 0.0 && rayPos.y >= 0.0)) {
        float t = abs(prevPos.y) / (abs(prevPos.y) + abs(rayPos.y) + 1e-6);
        vec3 hit = mix(prevPos, rayPos, t);
        totalLight += diskSample(hit, rayDir, diskInner, diskOuter) * 1.35;
      }
    }

    // Razor-sharp 1px photon ring at r = 1.5 * rs for escaping rays
    float photonRing = 0.0;
    if (!hitHorizon) {
      photonRing = exp(-pow((minR - 1.505 * rs) / 0.016, 2.0)) * 0.95;
    } else {
      // Subtle inner grazing rim
      photonRing = exp(-pow((minR - 1.505 * rs) / 0.012, 2.0)) * 0.35;
    }

    float brightness = totalLight + photonRing;

    if (!hitHorizon) {
      brightness += stars(rayDir) * 0.7;
    }

    // Crisp monochrome tone curve
    brightness = 1.0 - exp(-brightness * 1.45);
    brightness = pow(clamp(brightness, 0.0, 1.0), 0.95);

    gl_FragColor = vec4(vec3(brightness), 1.0);
  }
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function createRenderer({ canvas }: RendererOptions): BlackHoleRenderer {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    powerPreference: "high-performance",
  });

  let animationId = 0;
  let disposed = false;
  const targetPointer = { x: 0, y: 0 };
  const currentPointer = { x: 0, y: 0 };

  const onPointerMove = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    targetPointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    targetPointer.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
  };

  window.addEventListener("pointermove", onPointerMove, { passive: true });

  const resize = () => {
    const parent = canvas.parentElement;
    if (!parent) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.max(1, Math.floor(parent.clientWidth * dpr));
    const height = Math.max(1, Math.floor(parent.clientHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    if (gl) {
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
  };

  resize();
  window.addEventListener("resize", resize);

  if (!gl) {
    return {
      ready: Promise.resolve(),
      dispose: () => {
        disposed = true;
        window.removeEventListener("resize", resize);
        window.removeEventListener("pointermove", onPointerMove);
      },
    };
  }

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();

  if (!vs || !fs || !program) {
    return {
      ready: Promise.resolve(),
      dispose: () => {
        disposed = true;
        window.removeEventListener("resize", resize);
        window.removeEventListener("pointermove", onPointerMove);
      },
    };
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );

  const positionLoc = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(positionLoc);
  gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0);

  const resolutionLoc = gl.getUniformLocation(program, "u_resolution");
  const timeLoc = gl.getUniformLocation(program, "u_time");
  const pointerLoc = gl.getUniformLocation(program, "u_pointer");

  const startTime = performance.now();

  const render = (now: number) => {
    if (disposed) return;

    currentPointer.x += (targetPointer.x - currentPointer.x) * 0.05;
    currentPointer.y += (targetPointer.y - currentPointer.y) * 0.05;

    gl.uniform2f(resolutionLoc, canvas.width, canvas.height);
    gl.uniform1f(timeLoc, (now - startTime) * 0.001);
    gl.uniform2f(pointerLoc, currentPointer.x, currentPointer.y);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    animationId = requestAnimationFrame(render);
  };

  animationId = requestAnimationFrame(render);

  return {
    ready: Promise.resolve(),
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(animationId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    },
  };
}
