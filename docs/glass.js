// Turns the page title into smoky purple frosted glass.
// The real <h1> text stays in place; if WebGL is missing it simply shows as flat type.
(function () {
    const title = document.querySelector('h1'), word = title.firstChild;
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true });
    if (!gl) return;

    const vs = `#version 300 es
        in vec2 p; out vec2 uv; void main() { uv = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0, 1); }`;
    const fs = `#version 300 es
        precision highp float;
        uniform sampler2D shape; uniform vec2 size, look; uniform float em, t, lite; in vec2 uv; out vec4 o;
        float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
        float fbm(vec2 p) { return n(p) * 0.52 + n(p * 2.1 + 3.7) * 0.28 + n(p * 4.3 + 8.1) * 0.20; }
        void main() {
            vec2 s = texture(shape, uv).rg; float a = s.g; if (a < 0.004) { o = vec4(0); return; }
            vec2 d = 1.2 / size;
            vec2 g = vec2(texture(shape, uv + vec2(d.x, 0)).r - texture(shape, uv - vec2(d.x, 0)).r, texture(shape, uv + vec2(0, d.y)).r - texture(shape, uv - vec2(0, d.y)).r) / 2.4;
            vec2 q = uv * size / em, m = look * 0.06;                            // letter units
            vec2 w = vec2(fbm(q * 1.5 + vec2(t * 0.030, -t * 0.018) + m), fbm(q * 1.5 + vec2(7.3 - t * 0.022, 2.1 + t * 0.026) - m));
            float smoke = smoothstep(0.24, 0.74, fbm(q * vec2(2.0, 1.5) + w * 2.2));    // slow clouds inside the glass
            float haze = smoothstep(0.35, 0.80, fbm(q * 0.9 - w + 11.0));
            float grain = n(q * 150.0) * 0.6 + n(q * 62.0) * 0.4;                  // frosted surface
            float sheen = exp(-pow((q.x - q.y * 0.45 - mod(t * 0.42, 11.0) + 2.0 - look.x * 0.3) * 1.5, 2.0));
            vec3 deep = mix(vec3(0.235, 0.125, 0.365), vec3(0.245, 0.105, 0.420), lite), mid = mix(vec3(0.560, 0.405, 0.750), vec3(0.430, 0.235, 0.660), lite), pale = mix(vec3(0.830, 0.725, 0.945), vec3(0.650, 0.470, 0.850), lite);
            vec3 c = mix(deep, mid, smoothstep(0.0, 0.55, smoke)); c = mix(c, pale, smoothstep(0.50, 1.0, smoke) * 0.55 + haze * 0.18);
            c *= 0.93 + 0.14 * grain; c += sheen * vec3(0.17, 0.13, 0.20) * (1.0 - 0.45 * lite);
            vec2 L = normalize(vec2(-0.55 + look.x * 0.4, -0.75 + look.y * 0.3));
            float edge = clamp(length(g), 0.0, 1.0), lit = clamp(dot(g, -L), 0.0, 1.0), dim = clamp(dot(g, L), 0.0, 1.0);    // thin polished bevel
            c += lit * edge * vec3(0.36, 0.30, 0.42) * (1.0 - 0.35 * lite); c *= 1.0 - 0.30 * dim;
            float body = mix(0.66, 0.84, lite) + 0.20 * smoke + 0.25 * edge + 0.12 * sheen;
            body -= 0.16 * smoothstep(0.62, 0.80, n(q * vec2(21.0, 17.0)) * 0.6 + grain * 0.4) * (1.0 - edge);     // faint wear
            float al = a * clamp(body, 0.0, 1.0);
            o = vec4(clamp(c, 0.0, 1.0) * al, al);
        }`;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return; }
        gl.attachShader(prog, s);
    }
    gl.linkProgram(prog); gl.useProgram(prog);
    const at = n => gl.getUniformLocation(prog, n), u = { size: at('size'), look: at('look'), em: at('em'), t: at('t'), lite: at('lite') };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);

    // Squared distance to the nearest zero along one row or column (Felzenszwalb & Huttenlocher)
    function sweep(f, off, step, n, v, z, tmp) {
        for (let i = 0; i < n; i++) tmp[i] = f[off + i * step];
        let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
        for (let q = 1; q < n; q++) {
            let s;
            do { const p = v[k]; s = (tmp[q] + q * q - tmp[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k > -1);
            k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
        }
        for (let q = 0, j = 0; q < n; q++) { while (z[j + 1] < q) j++; const p = v[j]; f[off + q * step] = (q - p) * (q - p) + tmp[p]; }
    }
    function blur(a, w, h, r) {                           // box blur, both ways
        const b = new Float32Array(Math.max(w, h)), k = 2 * r + 1;
        const line = (off, step, n) => {
            let sum = 0; for (let i = -r; i <= r; i++) sum += a[off + Math.min(n - 1, Math.max(0, i)) * step];
            for (let i = 0; i < n; i++) { b[i] = sum / k; sum += a[off + Math.min(n - 1, i + r + 1) * step] - a[off + Math.max(0, i - r) * step]; }
            for (let i = 0; i < n; i++) a[off + i * step] = b[i];
        };
        for (let y = 0; y < h; y++) line(y * w, 1, w);
        for (let x = 0; x < w; x++) line(x, w, h);
    }

    let ready = false, em = 1;
    function build(dpr) {
        const css = getComputedStyle(title), fs = parseFloat(css.fontSize), tall = new DOMMatrix(css.transform).d || 1;
        const box = title.getBoundingClientRect(), mark = document.createElement('span');
        mark.style.cssText = 'display:inline-block;width:0;height:0'; title.insertBefore(mark, word.nextSibling);
        const base = (mark.getBoundingClientRect().bottom - box.top) / tall; mark.remove();
        const top = base - fs * 0.92, high = fs * 1.12, w = Math.round(box.width * dpr), h = Math.round(high * tall * dpr);
        canvas.width = w; canvas.height = h;
        canvas.style.cssText = `position:absolute;left:0;top:${top}px;width:100%;height:${high}px;pointer-events:none`;

        // Letters go exactly where the browser set them. Drawing at 18px and scaling up keeps the sturdier small-size cut of the font.
        const ink = document.createElement('canvas'); ink.width = w; ink.height = h;
        const c = ink.getContext('2d', { willReadFrequently: true }), range = document.createRange(), k = fs / 18;
        c.font = "700 18px 'Bodoni Moda', Didot, 'Bodoni 72', serif"; c.lineWidth = 0.11; c.lineJoin = 'round';
        for (let i = 0; i < word.length; i++) {
            const ch = word.data[i]; if (!ch.trim()) continue;
            range.setStart(word, i); range.setEnd(word, i + 1);
            c.setTransform(k * dpr, 0, 0, k * tall * dpr, (range.getBoundingClientRect().left - box.left) * dpr, (base - top) * tall * dpr);
            const show = css.textTransform === 'uppercase' ? ch.toUpperCase() : ch; c.fillText(show, 0, 0); c.strokeText(show, 0, 0);
        }
        const px = c.getImageData(0, 0, w, h).data, N = w * h, f = new Float32Array(N), n = Math.max(w, h);
        for (let i = 0; i < N; i++) f[i] = px[i * 4 + 3] > 127 ? 1e12 : 0;
        const v = new Int32Array(n), z = new Float64Array(n + 1), tmp = new Float64Array(n);
        for (let x = 0; x < w; x++) sweep(f, x, w, h, v, z, tmp);
        for (let y = 0; y < h; y++) sweep(f, y * w, 1, w, v, z, tmp);
        let R = 1; for (let i = 0; i < N; i++) { f[i] = Math.sqrt(f[i]); if (f[i] < 1e5 && f[i] > R) R = f[i]; }
        R = Math.max(1.5, Math.min(R * 0.9, fs * dpr * 0.022)); for (let i = 0; i < N; i++) { const e = 1 - Math.min(1, f[i] / R); f[i] = R * Math.sqrt(1 - e * e); }     // flat glass with a narrow rounded edge
        const soft = Math.max(1, Math.round(R * 0.2)); blur(f, w, h, soft); blur(f, w, h, soft);
        const out = new Float32Array(N * 2); for (let i = 0; i < N; i++) { out[i * 2] = f[i]; out[i * 2 + 1] = px[i * 4 + 3] / 255; }
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, w, h, 0, gl.RG, gl.FLOAT, out);
        em = fs * dpr; gl.viewport(0, 0, w, h);
        ready = true; title.classList.add('glass');
    }

    let ratio = 1, timer;
    window.Glass = {
        resize(dpr) { ratio = dpr; if (ready) { clearTimeout(timer); timer = setTimeout(() => { build(ratio); dispatchEvent(new Event('glass-ready')); }, 120); } },
        draw(t, x, y, light) {
            if (!ready) return;
            gl.uniform2f(u.size, canvas.width, canvas.height); gl.uniform2f(u.look, x, y); gl.uniform1f(u.em, em); gl.uniform1f(u.t, t); gl.uniform1f(u.lite, light ? 1 : 0);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
    };
    document.fonts.load("700 18px 'Bodoni Moda'", 'AMYWANG').catch(() => {}).then(() => document.fonts.ready).then(() => {
        title.append(canvas); build(ratio); dispatchEvent(new Event('glass-ready'));
    }).catch(err => { console.error(err); canvas.remove(); title.classList.remove('glass'); });
})();
