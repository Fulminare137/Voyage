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

// Relativistic Schwarzschild black hole raymarcher in monochrome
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
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.05;
      a *= 0.5;
    }
    return v;
  }

  // Subtle background starfield
  float stars(vec3 dir) {
    vec2 uv = vec2(atan(dir.z, dir.x) / (2.0 * PI) + 0.5, acos(clamp(dir.y, -1.0, 1.0)) / PI);
    float s = 0.0;

    vec2 g1 = uv * vec2(180.0, 90.0);
    vec2 id1 = floor(g1);
    vec2 f1 = fract(g1) - 0.5;
    float r1 = hash(id1);
    if (r1 > 0.965) {
      float d = length(f1 - (vec2(hash(id1 + 1.1), hash(id1 + 2.3)) - 0.5) * 0.6);
      float twinkle = 0.75 + 0.25 * sin(u_time * 1.5 + r1 * 100.0);
      s += smoothstep(0.14, 0.0, d) * (r1 - 0.965) * 28.0 * twinkle;
    }

    vec2 g2 = uv * vec2(320.0, 160.0);
    vec2 id2 = floor(g2);
    vec2 f2 = fract(g2) - 0.5;
    float r2 = hash(id2 + 7.7);
    if (r2 > 0.978) {
      float d = length(f2);
      s += smoothstep(0.12, 0.0, d) * 0.45;
    }

    return s;
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);

    // Offset black hole to the right on wider viewports so it frames hero text
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 offset = aspect > 1.15 ? vec2(0.32, 0.02) : vec2(0.0, -0.05);
    uv -= offset;

    // Camera setup with subtle pointer parallax
    float camDist = 9.5;
    float yaw = -0.35 + u_pointer.x * 0.18;
    float pitch = 0.24 + u_pointer.y * 0.12;

    vec3 camPos = vec3(
      camDist * cos(pitch) * sin(yaw),
      camDist * sin(pitch),
      camDist * cos(pitch) * cos(yaw)
    );

    vec3 forward = normalize(-camPos);
    vec3 worldUp = normalize(vec3(-0.14, 1.0, 0.0)); // slight Gargantua-style disk tilt
    vec3 right = normalize(cross(forward, worldUp));
    vec3 up = cross(right, forward);

    vec3 rayPos = camPos;
    vec3 rayDir = normalize(forward * 1.65 + uv.x * right + uv.y * up);

    // Schwarzschild metric parameters
    float rs = 1.0;        // Event horizon radius
    float diskInner = 1.55;
    float diskOuter = 5.4;

    float totalLight = 0.0;
    float photonGlow = 0.0;
    bool hitHorizon = false;

    vec3 prevPos = rayPos;

    // Geodesic integration
    for (int i = 0; i < 110; i++) {
      float r = length(rayPos);

      if (r < rs * 1.01) {
        hitHorizon = true;
        break;
      }
      if (r > 18.0) {
        break;
      }

      // Photon sphere glow near r = 1.5 * rs
      float photonDist = abs(r - 1.52 * rs);
      photonGlow += exp(-photonDist * 14.0) * 0.014;

      // Adaptive step size
      float stepSize = clamp(r * 0.085, 0.035, 0.45);
      if (abs(rayPos.y) < 0.35 && r < diskOuter + 1.0) {
        stepSize = min(stepSize, 0.065);
      }

      // Gravitational deflection: a = -1.5 * rs * h^2 / r^5 * pos
      vec3 h = cross(rayPos, rayDir);
      float h2 = dot(h, h);
      vec3 accel = -1.5 * rs * h2 * rayPos / pow(r, 5.0);

      prevPos = rayPos;
      rayDir = normalize(rayDir + accel * stepSize);
      rayPos += rayDir * stepSize;

      // Check accretion disk plane crossing (y = 0)
      if ((prevPos.y > 0.0 && rayPos.y <= 0.0) || (prevPos.y < 0.0 && rayPos.y >= 0.0)) {
        float t = abs(prevPos.y) / (abs(prevPos.y) + abs(rayPos.y) + 1e-6);
        vec3 hit = mix(prevPos, rayPos, t);
        float hr = length(hit.xz);

        if (hr > diskInner && hr < diskOuter) {
          float angle = atan(hit.z, hit.x);
          float radial = (hr - diskInner) / (diskOuter - diskInner);

          // Differential Keplerian rotation speed
          float omega = 1.6 / pow(hr, 1.15);
          float rotAngle = angle + u_time * 0.38 * omega;

          // Swirling turbulent streaks
          vec2 polarUV = vec2(hr * 2.8, rotAngle * 2.2);
          float n1 = fbm(polarUV + vec2(0.0, u_time * 0.12));
          float n2 = fbm(polarUV * 2.3 - vec2(u_time * 0.08, 0.0));
          float rings = 0.55 + 0.45 * sin(hr * 9.0 + n1 * 4.5);

          float density = smoothstep(0.0, 0.09, radial) * pow(1.0 - radial, 1.35);
          float textureVal = (0.35 + 0.65 * n1) * (0.5 + 0.5 * n2) * rings;

          // Relativistic Doppler beaming (approaching side brighter)
          vec3 tangent = normalize(vec3(-hit.z, 0.0, hit.x));
          float doppler = clamp(1.0 + 0.48 * dot(tangent, -rayDir), 0.35, 1.65);

          totalLight += density * textureVal * doppler * 1.45;
        }
      }
    }

    float brightness = totalLight + photonGlow;

    if (!hitHorizon) {
      brightness += stars(rayDir) * 0.65;
    }

    // Filmic tone-mapping for crisp monochrome highlights
    brightness = 1.0 - exp(-brightness * 1.35);
    brightness = pow(clamp(brightness, 0.0, 1.0), 0.92);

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
  let targetPointer = { x: 0, y: 0 };
  let currentPointer = { x: 0, y: 0 };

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
    // Cap DPR at 1.5 for smooth 60/120fps raymarching performance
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
