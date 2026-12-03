/* Plate I: a pinned panorama whose camera walks the projects in time order as the page scrolls. */
(() => {
    const root = document.getElementById('specimen-plate');
    if (!root) return;
    const svg = root.querySelector('.sp-canvas');
    const stage = root.querySelector('.sp-stage');
    const card = root.querySelector('.sp-card');
    const timeline = root.querySelector('.sp-timeline');
    const dots = [...timeline.querySelectorAll('button[data-stop]')];
    const labels = Object.fromEntries([...root.querySelectorAll('.sp-label')].map(l => [l.dataset.slug, l]));
    const notes = Object.fromEntries([...root.querySelectorAll('.sp-legend li')].map(li => [li.dataset.slug, li]));
    const W = 2134, H = 1024;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Tour stops in time order. (cx, cy) is the point of interest in canvas units; s is its size.
    const STOPS = [
        { slug: 'capsaicin', cx: 768, cy: 450, s: 430 },
        { slug: 'vta-pfc', cx: 262, cy: 250, s: 400 },
        { slug: 'neural-decoding', cx: 262, cy: 215, s: 380 },
        { slug: 'boolean-networks', cx: 1150, cy: 806, s: 290 },
        { slug: 'creativity', cx: 1748, cy: 200, s: 300 },
        { slug: 'covid-cough', cx: 1748, cy: 680, s: 420 },
        { slug: 'salk', cx: 806, cy: 160, s: 260 },
        { slug: 'p53', cx: 1158, cy: 795, s: 190 },
    ];

    // ---------- shared: highlight one project and fill the card ----------
    let tourSlug = null;
    let hoverSlug = null;
    function show(slug, stepIndex) {
        root.classList.toggle('has-active', !!slug);
        root.querySelectorAll('.sp-canvas [data-slug]').forEach(el => el.classList.toggle('is-active', el.dataset.slug === slug));
        if (!slug) { card.classList.remove('is-shown'); return; }
        const label = labels[slug], li = notes[slug];
        card.querySelector('.sp-card-key').textContent = label.querySelector('.sp-key').textContent;
        card.querySelector('.sp-card-year').textContent = label.querySelector('.sp-year').textContent;
        card.querySelector('.sp-card-step').textContent = stepIndex >= 0 ? `${stepIndex + 1} / ${STOPS.length}` : '';
        card.querySelector('.sp-card-name').textContent = [...label.querySelectorAll('.sp-name')].map(t => t.textContent).join(' ');
        card.querySelector('.sp-card-q').textContent = li.dataset.q;
        card.querySelector('.sp-card-r').textContent = li.dataset.r;
        card.querySelector('.sp-card-link').href = label.getAttribute('href');
        card.classList.add('is-shown');
    }
    function refresh() {
        const slug = hoverSlug || tourSlug;
        show(slug, slug ? STOPS.findIndex(s => s.slug === slug) : -1);
    }
    Object.values(labels).forEach((label, i) => {
        label.style.setProperty('--i', i);
        label.addEventListener('mouseenter', () => { hoverSlug = label.dataset.slug; refresh(); });
        label.addEventListener('focus', () => { hoverSlug = label.dataset.slug; refresh(); });
        label.addEventListener('mouseleave', () => { hoverSlug = null; refresh(); });
        label.addEventListener('blur', () => { hoverSlug = null; refresh(); });
    });

    // ---------- the tour ----------
    if (reduce) return;
    root.classList.add('sp-tour-on');
    card.hidden = false;
    timeline.hidden = false;
    const INK = 1.3;                         // the opening: ink spreads over the first 1.0, then a short hold
    const UNITS = INK + STOPS.length + 1;    // opening + 8 stops + return to the panorama
    const STEP_VH = 1.0;                     // scroll length per stop, in viewport heights
    const MOVE = 0.78;                       // tour units: share of each step spent travelling
    const TRAVEL = 0.75;                     // mean scroll per move, in viewport heights
    const HOLD = 0.7;                        // scroll spent paused at each stop, in viewport heights

    function size() {
        root.style.height = `calc(${(scrollUnits() * STEP_VH * 100).toFixed(1)}vh + 100vh)`;
    }
    // The visible window is the stage below the nav; the svg itself is drawn larger (OVER) so the
    // camera can move with a cheap CSS transform and only redraw (commit a new viewBox) now and then.
    const NAV = 73, OVER = 1.5, SMAX = 1.6, SMIN = 0.8;
    function view() { return { w: stage.clientWidth, h: Math.max(stage.clientHeight - NAV, 1) }; }
    function aspect() { const v = view(); return v.w / v.h; }
    const isNarrow = () => aspect() < 1;
    function overview(a) {
        // Phones: a tighter opening frame (mouse and human), the paper's edges feather away.
        if (a < 1) return { cx: W * 0.52, cy: H / 2, w: W * 0.66 };
        const w = Math.max(W * 1.04, H * 1.06 * a);
        return { cx: W / 2, cy: H / 2, w };
    }
    function frame(stop, a) {
        // Fit the subject, then nudge it away from the card.
        const fitW = Math.max(stop.s / (a < 1 ? 0.62 : 0.42), stop.s * a / (a < 1 ? 0.5 : 0.62));
        const h = fitW / a;
        let cx = a < 1 ? stop.cx : stop.cx + fitW * 0.17;
        let cy = a < 1 ? stop.cy + h * 0.17 : stop.cy;
        // Never look past the edge of the paper.
        // The canvas edges are feathered, so allow a little overrun.
        const mx = fitW * 0.22, my = h * (a < 1 ? 0.34 : 0.1);
        if (fitW < W) cx = Math.min(Math.max(cx, fitW / 2 - mx), W - fitW / 2 + mx);
        if (h < H) cy = Math.min(Math.max(cy, h / 2 - my), H - h / 2 + my);
        return { cx, cy, w: fitW };
    }
    const ease = t => 0.5 - 0.5 * Math.cos(Math.PI * t);   // gentle in and out, peak speed only 1.57x the mean
    const lerp = (a, b, t) => a + (b - a) * t;

    // Each leg gets scroll length in proportion to how far the camera travels on screen,
    // so long jumps are not rushed and short hops do not crawl, then a fixed pause at the stop.
    let legs = null, legsA = 0;
    function legLengths(a) {
        if (!(a > 0)) a = innerWidth / Math.max(innerHeight - NAV, 1);   // stage not laid out yet
        if (legs && legsA === a) return legs;
        const keys = [overview(a), ...STOPS.map(s => frame(s, a)), overview(a)];
        const cost = [];
        for (let i = 0; i < keys.length - 1; i++) {
            const A = keys[i], B = keys[i + 1];
            cost.push(Math.hypot(B.cx - A.cx, B.cy - A.cy) / Math.sqrt(A.w * B.w) + Math.abs(Math.log(A.w / B.w)) / 2);
        }
        const mean = cost.reduce((x, y) => x + y, 0) / cost.length;
        const raw = cost.map(c => Math.min(Math.max(c / mean, 0.6), 1.6));
        const sum = raw.reduce((x, y) => x + y, 0);
        // travel scales with distance; every stop then gets the same fixed pause
        legs = raw.map((r, i) => ({ go: TRAVEL * r * cost.length / sum, hold: i < cost.length - 1 ? HOLD : 0.15 }));
        legsA = a;
        return legs;
    }
    // scroll units <-> tour units (integer = arriving at the next key)
    function toTour(u) {
        if (u <= INK) return u;
        const L = legLengths(aspect());
        let q = u - INK;
        for (let i = 0; i < L.length; i++) {
            const { go, hold } = L[i];
            if (q < go) return INK + i + MOVE * q / go;
            if (q < go + hold || i === L.length - 1) return INK + i + MOVE + (1 - MOVE) * Math.min((q - go) / hold, 1);
            q -= go + hold;
        }
        return INK + L.length;
    }
    function toScroll(t) {
        if (t <= INK) return t;
        const L = legLengths(aspect()), q = t - INK, i = Math.min(Math.floor(q), L.length - 1), f = q - i;
        const before = L.slice(0, i).reduce((x, l) => x + l.go + l.hold, 0);
        return INK + before + (f < MOVE ? f / MOVE * L[i].go : L[i].go + (f - MOVE) / (1 - MOVE) * L[i].hold);
    }
    function scrollUnits() {
        return INK + legLengths(aspect()).reduce((x, l) => x + l.go + l.hold, 0);
    }
    function progress() {
        const top = root.getBoundingClientRect().top;
        const run = root.offsetHeight - innerHeight;
        return toTour(Math.min(Math.max(-top / Math.max(run, 1), 0), 1) * scrollUnits());
    }
    function target() {
        const a = aspect();
        const p = progress();
        const keys = [overview(a), ...STOPS.map(s => frame(s, a)), overview(a)];
        if (peek) return { cam: keys[0], stop: -1, p };
        const q = p - INK;
        if (q <= 0) return { cam: keys[0], stop: -1, p };
        const i = Math.min(Math.floor(q), keys.length - 2);
        const t = ease(Math.min((q - i) / MOVE, 1));
        const A = keys[i], B = keys[i + 1];
        // Far-apart stops: rise a little mid-flight so the pan reads as a glide, not a whip.
        const dist = Math.hypot(B.cx - A.cx, B.cy - A.cy);
        const peak = Math.min(Math.max(A.w, B.w, dist * 1.2), keys[0].w);
        const lift = Math.max(0, Math.log(peak / Math.max(A.w, B.w))) * Math.sin(Math.PI * t);
        const cam = { cx: lerp(A.cx, B.cx, t), cy: lerp(A.cy, B.cy, t), w: Math.exp(lerp(Math.log(A.w), Math.log(B.w), t) + lift) };
        const stop = t > 0.55 ? i : i - 1;   // index into STOPS of the stop we are at
        return { cam, stop: stop < STOPS.length ? stop : -1, p };
    }


    // ---------- the opening: ink soaks into a blank sheet ----------
    // Two drops (mouse, human) spread and merge; a darker tide line rides each wet edge.
    // Only mask and background layers change, so the drawing itself is never redrawn.
    const inkLayer = document.createElement('div');
    inkLayer.className = 'sp-ink';
    svg.before(inkLayer);
    inkLayer.append(svg);
    const rim = document.createElement('div');
    rim.className = 'sp-rim';
    rim.setAttribute('aria-hidden', 'true');
    inkLayer.after(rim);
    const cover = root.querySelector('.sp-cover');
    const DROPS = [
        { x: 768, y: 470, t0: 0, t1: 0.9 },
        { x: 1748, y: 560, t0: 0.2, t1: 1 },
    ];
    const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
    const inkTarget = p => Math.min(Math.max(p / 1.0, 0), 1);
    let inkCur = 0, inkShown = -1;
    function setInk(t) {
        if (Math.abs(t - inkShown) < 1e-4) return;
        inkShown = t;
        root.classList.toggle('is-inked', t > 0.85);
        if (cover) {
            cover.style.opacity = (1 - smooth(0.03, 0.22, t)).toFixed(3);
            cover.style.transform = `translate(-50%, -50%) scale(${(1 + 0.05 * t).toFixed(4)})`;
        }
        if (t >= 1) {
            inkLayer.classList.remove('is-inking');
            rim.style.opacity = '0';
            return;
        }
        const a = aspect(), v = view(), cam = overview(a);
        const u = v.w / cam.w, x0 = cam.cx - cam.w / 2, y0 = cam.cy - cam.w / a / 2;
        const pos = [], sz = [];
        for (const d of DROPS) {
            const sx = (d.x - x0) * u, sy = NAV + (d.y - y0) * u;
            const far = Math.max(Math.hypot(sx, sy), Math.hypot(v.w - sx, sy), Math.hypot(sx, v.h + NAV - sy), Math.hypot(v.w - sx, v.h + NAV - sy));
            const k = Math.min(Math.max((t - d.t0) / (d.t1 - d.t0), 0), 1);
            const D = (far / 0.22) * Math.pow(k, 1.5);
            pos.push(`${(sx - D / 2).toFixed(1)}px ${(sy - D / 2).toFixed(1)}px`);
            sz.push(`${D.toFixed(1)}px ${D.toFixed(1)}px`);
        }
        inkLayer.classList.add('is-inking');
        inkLayer.classList.toggle('is-washing', t > 0.8);
        if (t > 0.8) { pos.push('0 0'); sz.push('100% 100%'); }
        inkLayer.style.setProperty('--wash', smooth(0.8, 1, t).toFixed(3));
        const P = pos.join(', '), S = sz.join(', ');
        inkLayer.style.webkitMaskPosition = P; inkLayer.style.maskPosition = P;
        inkLayer.style.webkitMaskSize = S; inkLayer.style.maskSize = S;
        rim.style.backgroundPosition = pos.slice(0, 2).join(', ');
        rim.style.backgroundSize = sz.slice(0, 2).join(', ');
        rim.style.opacity = (0.7 * (1 - smooth(0.3, 0.62, t))).toFixed(3);
    }

    let cur = null;
    let raf = 0;
    let lastStop = -2;
    let com = null;                          // camera the svg was last drawn for
    function commit(cam) {
        const a = aspect(), w = cam.w * OVER, h = w / a;
        com = { ...cam };
        svg.setAttribute('viewBox', `${(cam.cx - w / 2).toFixed(1)} ${(cam.cy - h / 2).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);
    }
    function apply(cam, settle) {
        const a = aspect();
        if (!com) commit(cam);
        let s = com.w / cam.w;
        const hw = com.w * OVER / 2, hh = hw / a;
        const out = Math.abs(cam.cx - com.cx) + cam.w / 2 > hw || Math.abs(cam.cy - com.cy) + cam.w / a / 2 > hh;
        const moved = Math.abs(s - 1) > 1e-3 || Math.abs(cam.cx - com.cx) + Math.abs(cam.cy - com.cy) > 0.05;
        if (out || s > SMAX || s < SMIN || (settle && moved)) { commit(cam); s = 1; }
        const u = view().w / com.w;          // px per canvas unit at the committed camera
        const tx = -s * (cam.cx - com.cx) * u, ty = -s * (cam.cy - com.cy) * u;
        const t = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
        if (t !== svg.style.transform) svg.style.transform = t;
    }
    function tick() {
        raf = 0;
        const { cam, stop, p } = target();
        if (!cur) { cur = { ...cam }; inkCur = inkTarget(p); }   // arriving mid-tour (e.g. coming back): no replay
        const k = 0.16;
        cur.cx += (cam.cx - cur.cx) * k;
        cur.cy += (cam.cy - cur.cy) * k;
        cur.w += (cam.w - cur.w) * k;
        const settled = Math.abs(cam.cx - cur.cx) + Math.abs(cam.cy - cur.cy) + Math.abs(cam.w - cur.w) <= 0.5
            && inkCur === inkTarget(p);
        apply(cur, settled);
        root.classList.toggle('is-touring', p > 0.35);
        root.classList.toggle('is-zoomed', !peek && p > INK + 0.25 && p < UNITS - 0.45);
        inkCur += (inkTarget(p) - inkCur) * k;
        if (Math.abs(inkTarget(p) - inkCur) < 0.002) inkCur = inkTarget(p);
        setInk(inkCur);
        if (stop !== lastStop) {
            lastStop = stop;
            tourSlug = stop >= 0 ? STOPS[stop].slug : null;
            dots.forEach((d, j) => d.classList.toggle('is-current', j === stop));
            refresh();
        }
        if (!settled) raf = requestAnimationFrame(tick);
    }
    // Only work while the plate is on screen.
    let near = false;
    new IntersectionObserver(e => { near = e[0].isIntersecting; if (near) kick(); }, { rootMargin: '200px 0px' }).observe(root);
    function kick() { if (near && !raf) raf = requestAnimationFrame(tick); }

    function scrollToUnit(u) {
        const run = root.offsetHeight - innerHeight;
        const y = root.getBoundingClientRect().top + scrollY + (toScroll(u) / scrollUnits()) * run;
        scrollTo({ top: y, behavior: 'smooth' });
    }
    // "Whole plate": step back to the full view from any stop; scrolling or picking a stop resumes the tour.
    let peek = false, peekY = 0;
    const whole = root.querySelector('.sp-whole');
    function setPeek(on) {
        peek = on;
        peekY = scrollY;
        whole.setAttribute('aria-pressed', String(on));
        root.classList.toggle('is-peek', on);
        lastStop = -2;
        kick();
    }
    whole.addEventListener('click', () => setPeek(!peek));
    addEventListener('keydown', e => { if (e.key === 'Escape' && peek) setPeek(false); });
    addEventListener('scroll', () => { if (peek && Math.abs(scrollY - peekY) > 60) setPeek(false); }, { passive: true });
    dots.forEach(d => d.addEventListener('click', () => { if (peek) setPeek(false); scrollToUnit(INK + Number(d.dataset.stop) + (1 + MOVE) / 2); }));
    root.querySelector('.sp-skip').addEventListener('click', () => {
        const next = root.nextElementSibling;
        const y = (next ? next.getBoundingClientRect().top : root.getBoundingClientRect().bottom) + scrollY - 90;
        scrollTo({ top: y, behavior: 'smooth' });
    });

    size();
    addEventListener('scroll', kick, { passive: true });
    let lastW = innerWidth;
    addEventListener('resize', () => {
        if (innerWidth === lastW) return;   // height-only: the phone's address bar moved
        lastW = innerWidth;
        legs = null; size(); cur = null; com = null; inkShown = -1; kick();
    });
    addEventListener('hashchange', () => { cur = null; com = null; kick(); });
    kick();
})();
