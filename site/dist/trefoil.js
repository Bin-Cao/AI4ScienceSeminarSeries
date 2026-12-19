(() => {
  "use strict";
  const { t } = window.I18N;
  const canvas = document.querySelector("#science-canvas");
  const TAU = 2 * Math.PI;
  const { sin, cos } = Math;
  const unit = (a) => {
    const length = Math.hypot(...a);
    return a.map((n) => n / length);
  };
  const sub = (a, b) => a.map((x, i) => x - b[i]);
  const cross = ([x,y,z],[a,b,c]) => [y*c-z*b, z*a-x*c, x*b-y*a];
  const curve = (t) => [
    1.26 * sin(t) + 1.96 * sin(2*t),
    1.26 * cos(t) - 1.96 * cos(2*t),
    -1.03 * sin(3*t)
  ];

  // Frame for a twisted ribbon of filaments, parallel to the (2,3) torus knot.
  function frame(t) {
    const o = curve(t);
    const axis = unit(sub(curve(t+.0001), curve(t-.0001)));
    const a = unit(cross(axis, [0, 0, 1]));
    const b = cross(axis, a);
    const radius = .58 + .096 * cos(3*t+.6);
    const twist = .8 * sin(3*t+.4) + t;
    const u = a.map((x,i) => 1.15 * radius * (x*cos(twist) + b[i]*sin(twist)));
    const v = b.map((x,i) => .82 * radius * (x*cos(twist) - a[i]*sin(twist)));
    return { t, o, u, v };
  }

  function mesh() {
    // Keep the thread detail in the shader, and scale the underlying mesh to the display.
    const compact = canvas.clientWidth < 480;
    const slices = compact ? 216 : 288, sides = compact ? 48 : 64, filaments = 66;
    const ring = sides + 1;
    const surface = slices * sides * 6;
    // A shared vertex layout keeps both passes in one pair of buffers.
    const vertices = new Float32Array(((slices + 1) * ring + slices * filaments) * 9);
    const indices = new Uint16Array(surface + slices * filaments * 2);
    const frames = Array.from({ length: slices + 1 }, (_, i) => frame(TAU*i/slices));
    let vertex = 0, index = 0;

    function addPoint({ o, u, v, t }, phi, fiber = 0, lift = 1, shift = 0) {
      const a = lift * cos(phi + shift);
      const b = lift * sin(phi + shift);
      for (let axis = 0; axis < 3; axis++) {
        const delta = a * u[axis] + b * v[axis];
        vertices[vertex + axis] = o[axis] + delta;
        vertices[vertex + axis + 3] = delta;
      }
      vertices[vertex + 6] = t;
      vertices[vertex + 7] = phi;
      vertices[vertex + 8] = fiber;
      vertex += 9;
    }

    for (const f of frames) {
      for (let j = 0; j <= sides; j++) addPoint(f, TAU*j/sides);
    }
    // Take centered differences on the sampled surface instead of rebuilding
    // four neighboring points for every normal. The seam shares its normals.
    // Write the normalized cross product directly into the shared buffer.
    // Allocating several temporary vectors per vertex stalled the first frame.
    function normal(out, right, left, next, prev) {
      const ax = vertices[right] - vertices[left];
      const ay = vertices[right+1] - vertices[left+1];
      const az = vertices[right+2] - vertices[left+2];
      const bx = vertices[next] - vertices[prev];
      const by = vertices[next+1] - vertices[prev+1];
      const bz = vertices[next+2] - vertices[prev+2];
      const x = ay*bz - az*by, y = az*bx - ax*bz, z = ax*by - ay*bx;
      const scale = 1 / Math.sqrt(x*x + y*y + z*z);
      vertices[out] = x * scale;
      vertices[out+1] = y * scale;
      vertices[out+2] = z * scale;
    }
    for (let i = 0; i <= slices; i++) {
      const prev = ((i + slices - 1) % slices) * ring;
      const next = ((i + 1) % slices) * ring;
      for (let j = 0; j <= sides; j++) {
        const k = i*ring + j;
        normal(k*9+3, (i*ring + (j+1)%sides)*9, (i*ring + (j+sides-1)%sides)*9, (next+j)*9, (prev+j)*9);
        if (i < slices && j < sides) {
          indices[index++] = k;
          indices[index++] = k+1;
          indices[index++] = k+ring;
          indices[index++] = k+1;
          indices[index++] = k+ring+1;
          indices[index++] = k+ring;
        }
      }
    }
    for (let i = 0; i < filaments; i++) {
      const phi = TAU*i/filaments;
      const start = vertex/9;
      for (let j = 0; j < slices; j++) {
        const f = frames[j];
        const lift = 1.02 + .48 * (.5+.5*cos(4*f.t+.75*i)) * (.35+.65*cos(2.5*i)**2);
        addPoint(f, phi, i+1, lift, .4*sin(3*f.t+i));
        indices[index++] = start+j;
        indices[index++] = start+(j+1)%slices;
      }
    }
    return { vertices, indices, surface };
  }

  const vertexShader = `
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec3 coord;
    uniform vec2 scale;
    uniform vec2 center;
    uniform vec3 view;
    varying vec3 vNormal, vUv, vPos;
    mat2 rotate(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c,s,-s,c);
    }
    vec3 orient(vec3 p) {
      p.xy = rotate(view.x) * p.xy;
      p.yz = rotate(view.y) * p.yz;
      p.xy = rotate(view.z) * p.xy;
      return p;
    }
    void main(){
      vNormal = orient(normal);
      vUv = coord;
      vPos = orient(position);
      float depth = 1. - vPos.z/15.;
      gl_Position = vec4((vPos.xy - center) * scale, -.10*vPos.z, depth);
    }`;
  const fragmentShader = `
    #extension GL_OES_standard_derivatives : enable
    precision highp float;
    varying vec3 vNormal, vUv, vPos;
    float wave(float phase) {
      return .5+.5*cos(phase)*(1.-smoothstep(1.5,5.4,fwidth(phase)));
    }
    void main(){
      vec3 n = normalize(vNormal);
      float t = vUv.x;
      float p = vUv.y + .17*sin(5.*t+vUv.y) + .15*sin(2.*t-vUv.y) - .13*cos(4.*t+2.*vUv.y);
      vec3 view = normalize(vec3(0.,0.,15.)-vPos);
      float depth = smoothstep(-2.6,2.4,vPos.z);
      float rim = pow(1.-clamp(dot(n,view),0.,1.), 2.);
      float key = max(dot(n,normalize(vec3(-.55, .74,.46))),0.);
      float back = max(dot(n,normalize(vec3(.6,-.67,.34))),0.);
      float lines = wave(173.*p + 1.2*cos(p*7.));
      float hairs = wave(108.*p+.26*sin(t*8.+p));
      float dots = wave(608.*t+3.*sin(13.*p));
      float crosslight = .6+.4*cos(8.*p+3.*t);
      float fiber = .19+.84*lines*lines+.22*hairs*hairs+.11*crosslight;
      float pearl = dots*dots*lines*lines;
      vec3 mint = vec3(.4,.66,.58);
      vec3 ivory = vec3(.985,.975,.89);
      vec3 green = vec3(.009,.145,.135);
      vec3 gold = vec3(.89,.63,.31);
      float band = .5+.5*sin(3.*p+2.*t+.6*cos(t*3.));
      float thread = pow(band,26.);
      float silk = .09+.54*key+.3*rim+.33*back;
      vec3 color = mix(green, mint, silk * fiber);
      color += .27*mint * (crosslight + hairs*.25) * silk;
      color += vec3(.78,.82,.69)*pow(key,5.)*.6;
      color += gold*pow(back,6.)*(.23+.42*fiber);
      color += .19*pearl*mint;
      color = mix(color, ivory, (.16+.64*lines)*rim);
      color = mix(color, gold, thread*(.11 + .5*pow(band,40.)+.36*lines));
      color = mix(color, ivory, pow(band,290.)*.60);
      color *= .51+.53*depth;
      color += .07*(1.-depth)*mint;
      float alpha = 1.;
      if(vUv.z>.5) {
        color = mod(vUv.z, 3.) < .5 ? vec3(.62,.4,.16) : vec3(.10,.3,.29);
        alpha = (.15+.48*depth)*(.57+.43*cos(6.*t+vUv.z));
      }
      gl_FragColor = vec4(color*alpha,alpha);
    }`;
  function renderer() {
    const gl = canvas.getContext("webgl", { alpha: true, antialias: true, powerPreference: "low-power" });
    if (!gl || !gl.getExtension("OES_standard_derivatives")) return;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER,vertexShader],[gl.FRAGMENT_SHADER,fragmentShader]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    // Build geometry while the driver compiles and links both shaders.
    const { vertices, indices, surface } = mesh();
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    ["position", "normal", "coord"].forEach((name,i) => {
      const a = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 36, 12*i);
    });
    const view = gl.getUniformLocation(program, "view");
    const scale = gl.getUniformLocation(program, "scale");
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const center = gl.getUniformLocation(program, "center");
    return (x, y, z, framing) => {
      const {width,height} = canvas;
      const size = Math.min(width, height) / (4.05 + .4 * (1 - framing));
      gl.viewport(0,0,width,height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(view,x,y,z);
      gl.uniform2f(center, -.33 * framing, .44 * framing);
      gl.uniform2f(scale,size/width,size/height);
      gl.drawElements(gl.TRIANGLES, surface, gl.UNSIGNED_SHORT, 0);
      gl.drawElements(gl.LINES, indices.length - surface, gl.UNSIGNED_SHORT, surface*2);
    };
  }

  // The first frame is also served as a still for print, low-power and WebGL-free browsers.
  const toggle = document.querySelector("[data-figure-toggle]");
  const reset = document.querySelector("[data-figure-reset]");
  const stage = canvas.parentElement;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const initial = { angle: -.32, tilt: .40, roll: .92 };
  let { angle, tilt, roll } = initial;
  let playing = !motion.matches && !navigator.connection?.saveData;
  let draw;
  let visible = false;
  let lastFrame = 0;
  let animation = 0;
  let elapsed = 0;
  let framing = 1;
  let drag;
  const automatic = () => [
    angle + .12 * sin(elapsed * .24),
    tilt + .11 * sin(elapsed * .34),
    roll + .08 * sin(elapsed * .27)
  ];

  function render() {
    if (!draw) return;
    const [x, y, z] = automatic();
    draw(x, y, z, framing);
    stage.classList.add("is-rendered");
  }
  function resize(force = false) {
    if (!draw) return;
    const width = Math.min(1200, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)));
    const height = Math.round(width * .8);
    if (width && (force || canvas.width !== width || canvas.height !== height)) {
      canvas.width = width;
      canvas.height = height;
      render();
    }
  }
  function tick(now) {
    if (now - lastFrame >= 1000 / 30 - 1) {
      if (lastFrame) elapsed += Math.min(.1, (now - lastFrame) / 1000);
      render();
      lastFrame = now;
    }
    animation = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(animation);
    lastFrame = 0;
    const label = playing ? "hero.pause" : "hero.play";
    toggle.setAttribute("aria-label", t(label + ".aria"));
    toggle.querySelector("use").setAttribute("href", playing ? "#i-pause" : "#i-play");
    if (playing && visible && draw && !document.hidden && !document.querySelector("dialog[open]")) {
      animation = requestAnimationFrame(tick);
    }
  }
  function showControls(show) {
    // Without WebGL, replace the tiny startup preview with the responsive still.
    if (!show) stage.querySelector("picture source")?.remove();
    toggle.hidden = reset.hidden = !show;
    canvas.classList.toggle("is-interactive", show);
    canvas.tabIndex = show ? 0 : -1;
    if (show) canvas.setAttribute("aria-description", t("hero.figure.keyboard"));
    else canvas.removeAttribute("aria-description");
  }
  function initialize() {
    if (draw) return true;
    try { draw = renderer(); } catch { draw = null; }
    if (!draw) {
      showControls(false);
      return false;
    }
    resize(true);
    return true;
  }
  function move(horizontal, vertical) {
    if (!initialize()) return;
    if (playing || elapsed) {
      [angle, tilt, roll] = automatic();
      elapsed = 0;
      playing = false;
      sync();
    }
    // Widen the view smoothly as the sculpture is turned by hand.
    framing = Math.max(0, framing - Math.hypot(horizontal, vertical) * 2.4);
    angle = (angle + horizontal) % TAU;
    tilt = Math.min(1.5, Math.max(-1.5, tilt + vertical));
    render();
  }
  toggle.addEventListener("click", () => {
    if (!initialize()) return;
    playing = !playing;
    sync();
  });
  reset.addEventListener("click", () => {
    ({ angle, tilt, roll } = initial);
    framing = 1;
    playing = false;
    elapsed = 0;
    render();
    sync();
  });
  canvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { x: event.clientX, y: event.clientY, id: event.pointerId };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!dx && !dy) return;
    canvas.classList.add("is-dragging");
    drag.x = event.clientX;
    drag.y = event.clientY;
    move(dx * .008, dy * .008);
  });
  canvas.addEventListener("lostpointercapture", () => {
    drag = undefined;
    canvas.classList.remove("is-dragging");
  });
  canvas.addEventListener("keydown", (event) => {
    const directions = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] };
    if (!Object.hasOwn(directions, event.key)) return;
    event.preventDefault();
    move(...directions[event.key]);
  });
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    draw = null;
    stage.classList.remove("is-rendered");
    showControls(false);
    sync();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    showControls(initialize());
    sync();
  });
  motion.addEventListener("change", () => { if (motion.matches) { playing = false; sync(); } });
  document.addEventListener("visibilitychange", sync);
  const dialogObserver = new MutationObserver(sync);
  document.querySelectorAll("dialog").forEach((panel) => dialogObserver.observe(panel, { attributeFilter: ["open"] }));
  new ResizeObserver(() => resize()).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && playing) initialize();
    sync();
  }).observe(canvas);
  showControls(Boolean(window.WebGLRenderingContext));
  sync();
})();
