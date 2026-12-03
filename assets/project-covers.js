/* Research card covers: one drawing per study, all in the same ink.
   Moving across a cover changes one quantity in the figure; on touch screens it plays slowly by itself.
   Every cover is an illustration of the setup, never data. */
(() => {
    const NS = 'http://www.w3.org/2000/svg';
    const W = 480, H = 230;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hover = matchMedia('(hover: hover) and (pointer: fine)').matches;

    function el(parent, tag, attrs = {}, text) {
        const n = document.createElementNS(NS, tag);
        for (const k in attrs) n.setAttribute(k, attrs[k]);
        if (text != null) n.textContent = text;
        parent.appendChild(n);
        return n;
    }
    const set = (n, attrs) => { for (const k in attrs) n.setAttribute(k, attrs[k]); };
    const lerp = (a, b, t) => a + (b - a) * t;
    const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
    const mix = (c1, c2, t) => {
        const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
        const a = p(c1), b = p(c2);
        return '#' + a.map((v, i) => Math.round(lerp(v, b[i], t)).toString(16).padStart(2, '0')).join('');
    };
    const label = (g, x, y, t, extra = {}) => el(g, 'text', { x, y, class: 'cv-label', ...extra }, t);
    const GREEN = '#2f6a47', BROWN = '#a5704a', INK = '#4a3a2a';

    const COVERS = {
        // Gap crossing: a wider gap should turn a jump into a stop.
        salk(svg) {
            label(svg, 0, 22, 'GAP WIDTH');
            const state = label(svg, W, 22, '', { 'text-anchor': 'end', class: 'cv-label cv-strong' });
            const left = el(svg, 'rect', { x: 20, y: 150, width: 170, height: 12, rx: 2, class: 'cv-solid' });
            const right = el(svg, 'rect', { y: 150, height: 12, rx: 2, class: 'cv-solid' });
            const gapLine = el(svg, 'path', { class: 'cv-hair' });
            const arc = el(svg, 'path', { class: 'cv-arc' });
            const land = el(svg, 'circle', { r: 4.5, class: 'cv-accent' });
            const stop = el(svg, 'path', { class: 'cv-stop', d: 'M200 120l10 10m0 -10l-10 10' });
            const rat = el(svg, 'g', { class: 'cv-green' });
            el(rat, 'ellipse', { cx: 150, cy: 139, rx: 24, ry: 11 });
            el(rat, 'circle', { cx: 175, cy: 133, r: 8 });
            el(rat, 'path', { d: 'M128 141Q110 151 92 144', fill: 'none', stroke: GREEN, 'stroke-width': 2.5, 'stroke-linecap': 'round' });
            label(svg, 0, 222, 'NARROW');
            label(svg, W, 222, 'WIDE', { 'text-anchor': 'end' });
            const tick = el(svg, 'path', { class: 'cv-hair' });
            el(svg, 'path', { class: 'cv-axis', d: 'M60 218H420' });
            return u => {
                const gap = lerp(30, 200, u), rx = 190 + gap;
                set(right, { x: rx, width: Math.max(0, 460 - rx) });
                set(gapLine, { d: `M190 166V200M${rx} 166V200` });
                const ok = gap < 125;
                const lx = rx + 26, h = 40 + gap * 0.45;
                set(arc, { d: `M182 136Q${(182 + lx) / 2} ${136 - h} ${lx} 145`, opacity: ok ? 1 : 0.18 });
                set(land, { cx: lx, cy: 145, opacity: ok ? 1 : 0 });
                set(stop, { opacity: ok ? 0 : 1 });
                set(tick, { d: `M${lerp(60, 420, u)} 212V224` });
                state.textContent = ok ? 'JUMP' : 'STAY';
            };
        },

        // Two rhythms and a moving analysis window: where they line up, the coupling shows.
        'vta-pfc'(svg) {
            label(svg, 0, 22, 'ANALYSIS WINDOW');
            const read = label(svg, W, 22, '', { 'text-anchor': 'end', class: 'cv-label cv-strong' });
            label(svg, 0, 74, 'VTA');
            label(svg, 0, 160, 'PFC');
            const f = x => 0.21 * x;
            const drift = x => 1.6 * Math.sin(x / 70);
            const trace = (y0, amp, phase) => {
                let d = '';
                for (let x = 40; x <= 470; x += 3) d += `${x === 40 ? 'M' : 'L'}${x} ${(y0 + amp * Math.sin(f(x) + phase(x))).toFixed(1)}`;
                return d;
            };
            const win = el(svg, 'rect', { y: 36, width: 86, height: 152, class: 'cv-window' });
            el(svg, 'path', { d: trace(70, 22, () => 0), class: 'cv-line cv-line--green' });
            el(svg, 'path', { d: trace(156, 18, x => drift(x) + 0.9), class: 'cv-line cv-line--brown' });
            const links = el(svg, 'g', { class: 'cv-links' });
            el(svg, 'path', { class: 'cv-axis', d: 'M40 206H470' });
            label(svg, 40, 222, 'TIME →');
            return u => {
                const x0 = lerp(40, 384, u);
                set(win, { x: x0 });
                links.replaceChildren();
                let lagSum = 0, n = 0;
                for (let x = x0 + 4; x < x0 + 84; x += 3) {
                    const peak = Math.cos(f(x)) > 0.985;
                    if (!peak) continue;
                    el(links, 'path', { d: `M${x} 50V176`, class: 'cv-link' });
                    lagSum += Math.abs(Math.sin((drift(x) + 0.9) / 2)); n++;
                }
                const c = n ? 1 - lagSum / n : 0;
                read.textContent = `ALIGNMENT ${c > 0.66 ? 'HIGH' : c > 0.4 ? 'MEDIUM' : 'LOW'}`;
            };
        },

        // One sentence, token by token: how much each word pushes the score (illustrative values).
        creativity(svg) {
            const words = ['Use', 'a', 'brick', 'as', 'a', 'tiny', 'garden', 'bed'];
            const vals = [0.01, -0.01, 0.06, 0, -0.02, 0.12, 0.21, 0.16];
            label(svg, 0, 22, 'RESPONSE TOKENS');
            const read = label(svg, W, 22, '', { 'text-anchor': 'end', class: 'cv-label cv-strong' });
            const widths = words.map(w => 18 + w.length * 8.5);
            const total = widths.reduce((a, b) => a + b, 0) + 7 * 8;
            let x = (W - total) / 2;
            const items = words.map((w, i) => {
                const g = el(svg, 'g');
                const box = el(g, 'rect', { x, y: 46, width: widths[i], height: 30, rx: 3, class: 'cv-token' });
                el(g, 'text', { x: x + widths[i] / 2, y: 66, 'text-anchor': 'middle', class: 'cv-word' }, w);
                const v = vals[i], bh = Math.abs(v) * 380;
                const bar = el(g, 'rect', { x: x + 4, width: widths[i] - 8, y: v >= 0 ? 160 - bh : 160, height: Math.max(bh, 1.5), class: v >= 0 ? 'cv-bar cv-bar--pos' : 'cv-bar cv-bar--neg' });
                const link = el(g, 'path', { d: `M${x + widths[i] / 2} 80V${v >= 0 ? 156 - bh : 156}`, class: 'cv-link' });
                const cx = x;
                x += widths[i] + 8;
                return { box, bar, link, cx, w: widths[i], v };
            });
            el(svg, 'path', { class: 'cv-axis', d: 'M20 160H460' });
            label(svg, 0, 222, 'ATTRIBUTION, ILLUSTRATIVE');
            return u => {
                const k = Math.min(items.length - 1, Math.floor(u * items.length));
                items.forEach((it, i) => {
                    it.box.classList.toggle('is-on', i === k);
                    it.bar.style.opacity = i === k ? 1 : 0.35;
                    it.link.style.opacity = i === k ? 0.9 : 0;
                });
                const v = items[k].v;
                read.textContent = `“${words[k]}” ${v > 0 ? '+' : ''}${v.toFixed(2)}`;
            };
        },

        // A cough, cut into frames: the playhead turns sound into features.
        covid(svg) {
            label(svg, 0, 22, 'COUGH AUDIO');
            const read = label(svg, W, 22, '', { 'text-anchor': 'end', class: 'cv-label cv-strong' });
            const bursts = [[1, .18, .05], [.75, .3, .06], [.9, .62, .05], [.55, .74, .07]];
            const env = t => bursts.reduce((s, [a, c, w]) => s + a * Math.exp(-(((t - c) / w) ** 2)), 0);
            let d = '';
            for (let i = 0; i <= 440; i += 2) {
                const t = i / 440;
                d += `${i ? 'L' : 'M'}${20 + i} ${(70 + env(t) * 32 * Math.sin(i * 0.9) * (0.6 + 0.4 * Math.sin(i * 0.23))).toFixed(1)}`;
            }
            el(svg, 'path', { d, class: 'cv-line cv-line--brown cv-thin' });
            const cols = [];
            let seed = 7;
            const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
            for (let c = 0; c < 22; c++) {
                const e = env(c / 21), col = [];
                for (let r = 0; r < 5; r++) col.push(el(svg, 'rect', { x: 20 + c * 20, y: 120 + r * 15, width: 18, height: 13, class: 'cv-cell', 'data-o': clamp(e * (1 - r * 0.15) * (0.6 + 0.5 * rnd()), 0.06, 0.95) }));
                cols.push(col);
            }
            const head = el(svg, 'path', { class: 'cv-playhead' });
            label(svg, 0, 222, 'SPECTRAL FEATURES BY FRAME');
            return u => {
                const x = lerp(20, 460, u), k = Math.min(21, Math.floor(u * 22));
                set(head, { d: `M${x} 36V196` });
                cols.forEach((col, c) => col.forEach(r => {
                    const o = +r.getAttribute('data-o');
                    r.style.opacity = c < k ? o : c === k ? Math.min(1, o + 0.35) : o * 0.18;
                }));
                read.textContent = `FRAME ${String(k + 1).padStart(2, '0')} / 22`;
            };
        },

        // The protocol in time: three groups through stress and treatment (direction as reported).
        capsaicin(svg) {
            label(svg, 0, 22, 'PROTOCOL');
            const read = label(svg, W, 22, '', { 'text-anchor': 'end', class: 'cv-label cv-strong' });
            const groups = [['CONTROL', 40], ['STRESS', 190], ['STRESS + CAPSAICIN', 340]];
            const mice = groups.map(([name, x0]) => {
                label(svg, x0 - 6, 128, name);
                return Array.from({ length: 6 }, (_, i) => el(svg, 'circle', { cx: x0 + (i % 3) * 30, cy: 58 + Math.floor(i / 3) * 30, r: 10 }));
            });
            const phases = [['BASELINE', 0, .18], ['CHRONIC STRESS', .18, .6], ['TREATMENT', .6, .85], ['TESTS', .85, 1]];
            phases.forEach(([n, a, b], i) => {
                el(svg, 'rect', { x: 20 + a * 440, y: 160, width: (b - a) * 440 - 3, height: 8, class: i % 2 ? 'cv-phase cv-phase--alt' : 'cv-phase' });
                label(svg, 20 + a * 440, 186, n);
            });
            const head = el(svg, 'path', { class: 'cv-playhead' });
            label(svg, 0, 222, 'GREEN CALM · BROWN ANXIETY-LIKE, SCHEMATIC');
            return u => {
                set(head, { d: `M${20 + u * 440} 152V174` });
                const stress = clamp((u - 0.18) / 0.42);
                const relief = clamp((u - 0.6) / 0.25) * 0.5;
                const level = [0, stress, stress - relief];
                mice.forEach((g, i) => g.forEach(c => c.setAttribute('fill', mix('#7e9c80', '#a5704a', clamp(level[i])))));
                read.textContent = phases.find(([, a, b]) => u >= a && u <= b)[0];
            };
        },

        // One residue at a time: substitutions cost more where the site is buried (illustrative profile).
        p53(svg) {
            label(svg, 0, 22, 'SUBSTITUTED SITE');
            const read = label(svg, W, 22, '', { 'text-anchor': 'end', class: 'cv-label cv-strong' });
            const n = 15, xs = Array.from({ length: n }, (_, i) => 28 + i * (424 / (n - 1)));
            const burial = [0.2, 0.35, 0.8, 0.95, 0.6, 0.25, 0.15, 0.5, 0.9, 1, 0.7, 0.3, 0.2, 0.55, 0.4];
            const bars = xs.map((x, i) => el(svg, 'rect', { x: x - 7, width: 14, y: 110 - burial[i] * 66, height: burial[i] * 66, class: 'cv-bar cv-bar--pos' }));
            el(svg, 'path', { class: 'cv-axis', d: 'M18 110H462' });
            el(svg, 'path', { class: 'cv-hair', d: `M${xs[0]} 150H${xs[n - 1]}` });
            const dots = xs.map(x => el(svg, 'circle', { cx: x, cy: 150, r: 8, class: 'cv-residue' }));
            const ring = el(svg, 'circle', { cy: 150, r: 15, class: 'cv-ring' });
            label(svg, 0, 186, 'STABILITY COST, ILLUSTRATIVE ↑');
            label(svg, 0, 222, 'RESIDUE CHAIN, NOT THE P53 SEQUENCE');
            return u => {
                const k = Math.min(n - 1, Math.floor(u * n));
                dots.forEach((d, i) => d.classList.toggle('is-on', i === k));
                bars.forEach((b, i) => { b.style.opacity = i === k ? 1 : 0.25; });
                set(ring, { cx: xs[k] });
                read.textContent = burial[k] > 0.7 ? 'BURIED · HIGH COST' : burial[k] > 0.4 ? 'PARTLY BURIED' : 'EXPOSED · LOW COST';
            };
        },

        // A three-node copy cycle stepping through time; the row below is the attractor it settles into.
        boolean(svg) {
            label(svg, 0, 22, 'NETWORK STATE');
            const read = label(svg, W, 22, '', { 'text-anchor': 'end', class: 'cv-label cv-strong' });
            const P = [[240, 56], [330, 140], [150, 140]];
            el(svg, 'path', { class: 'cv-line cv-thin cv-arrow', d: 'M262 62Q322 74 326 116M308 152Q240 182 172 152M154 116Q158 70 218 60' });
            const nodes = P.map(([x, y], i) => {
                const c = el(svg, 'circle', { cx: x, cy: y, r: 20, class: 'cv-node' });
                const t = el(svg, 'text', { x, y: y + 5, 'text-anchor': 'middle', class: 'cv-bit' }, '0');
                label(svg, x + 26, y - 14, ['A', 'B', 'C'][i]);
                return { c, t };
            });
            const steps = 8;
            const row = Array.from({ length: steps }, (_, s) => el(svg, 'rect', { x: 100 + s * 36, y: 196, width: 28, height: 12, rx: 2, class: 'cv-phase' }));
            label(svg, 0, 206, 'TIME');
            return u => {
                const s = Math.min(steps - 1, Math.floor(u * steps));
                nodes.forEach((nd, i) => {
                    const on = s % 3 === i;
                    nd.c.classList.toggle('is-on', on);
                    nd.t.textContent = on ? '1' : '0';
                    nd.t.classList.toggle('is-on', on);
                });
                row.forEach((r, i) => r.classList.toggle('is-on', i === s));
                read.textContent = `t = ${s} · ${['100', '010', '001'][s % 3]}`;
            };
        },

        // Spikes around a movement; the decoder reads a sliding window and leans left or right.
        motor(svg) {
            label(svg, 0, 22, 'DECODER WINDOW');
            const read = label(svg, W, 22, '', { 'text-anchor': 'end', class: 'cv-label cv-strong' });
            let seed = 9, d = '';
            const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
            for (let r = 0; r < 7; r++) {
                let x = 24;
                for (;;) {
                    x += -Math.log(1 - rnd()) / (x < 190 ? 0.07 : 0.17);
                    if (x > 330) break;
                    d += `M${x.toFixed(1)} ${40 + r * 18}v12`;
                }
            }
            el(svg, 'path', { d, class: 'cv-raster' });
            el(svg, 'path', { d: 'M190 34V170', class: 'cv-event' });
            label(svg, 194, 184, 'MOVEMENT');
            const win = el(svg, 'rect', { y: 34, width: 60, height: 136, class: 'cv-window' });
            const barL = el(svg, 'rect', { x: 372, width: 34, class: 'cv-bar cv-bar--neg' });
            const barR = el(svg, 'rect', { x: 420, width: 34, class: 'cv-bar cv-bar--pos' });
            el(svg, 'path', { class: 'cv-axis', d: 'M364 170H462' });
            label(svg, 383, 186, 'LEFT');
            label(svg, 425, 186, 'RIGHT');
            label(svg, 0, 222, 'SPIKE RASTER, ILLUSTRATIVE');
            return u => {
                const x0 = lerp(24, 270, u), c = x0 + 30;
                set(win, { x: x0 });
                const pR = 1 / (1 + Math.exp(-(c - 200) / 18)) * 0.42 + 0.5;
                set(barR, { y: 170 - pR * 120, height: pR * 120 });
                set(barL, { y: 170 - (1 - pR) * 120, height: (1 - pR) * 120 });
                read.textContent = `P(RIGHT) ${pR.toFixed(2)}`;
            };
        },
    };

    const DEFAULT = { salk: 0.3, 'vta-pfc': 0.35, creativity: 0.8, covid: 0.3, capsaicin: 0.7, p53: 0.6, boolean: 0.1, motor: 0.75 };
    const live = [];
    document.querySelectorAll('svg.cover[data-cover]').forEach(svg => {
        const key = svg.dataset.cover;
        if (!COVERS[key]) return;
        svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
        const draw = COVERS[key](svg);
        const card = svg.closest('.project-card') || svg;
        const st = { u: DEFAULT[key], target: DEFAULT[key], draw, raf: 0, svg, card, seen: false, t0: Math.random() * 10 };
        draw(st.u);
        live.push(st);
        if (reduce) return;
        const step = () => {
            st.raf = 0;
            st.u += (st.target - st.u) * 0.18;
            if (Math.abs(st.target - st.u) < 0.002) st.u = st.target;
            draw(st.u);
            if (st.u !== st.target) st.raf = requestAnimationFrame(step);
        };
        st.go = v => { st.target = clamp(v); if (!st.raf) st.raf = requestAnimationFrame(step); };
        if (hover) {
            card.addEventListener('pointermove', e => {
                const r = svg.getBoundingClientRect();
                st.go((e.clientX - r.left) / r.width);
            });
            card.addEventListener('pointerleave', () => st.go(DEFAULT[key]));
            card.addEventListener('focus', () => st.go(0.95));
            card.addEventListener('blur', () => st.go(DEFAULT[key]));
        }
    });

    // Touch screens: each cover on screen plays slowly back and forth.
    if (!reduce && !hover && live.length && 'IntersectionObserver' in window) {
        const io = new IntersectionObserver(es => es.forEach(e => {
            const st = live.find(s => s.svg === e.target);
            if (st) st.seen = e.isIntersecting;
        }), { threshold: 0.4 });
        live.forEach(st => io.observe(st.svg));
        let last = 0;
        const loop = t => {
            if (t - last > 33) {
                last = t;
                live.forEach(st => { if (st.seen) { st.u = 0.5 - 0.5 * Math.cos((t / 1000 + st.t0) * 0.55); st.draw(st.u); } });
            }
            requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
    }
})();
