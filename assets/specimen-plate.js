/* Plate I: link labels, body regions and the field note; draw the plate on first view. */
(() => {
    const plate = document.getElementById('specimen-plate');
    if (!plate) return;
    const labels = [...plate.querySelectorAll('.sp-label')];
    const legend = Object.fromEntries([...plate.querySelectorAll('.sp-legend li')].map(li => [li.dataset.slug, li]));
    const num = plate.querySelector('.sp-note-num');
    const q = plate.querySelector('.sp-note-q');
    const r = plate.querySelector('.sp-note-r');
    const link = plate.querySelector('.sp-note-link');
    const defaults = { num: num.textContent, q: q.textContent };
    let timer;

    function activate(slug) {
        clearTimeout(timer);
        plate.classList.add('has-active');
        plate.querySelectorAll('[data-slug]').forEach(el => {
            if (el.closest('.sp-legend')) return;
            el.classList.toggle('is-active', el.dataset.slug === slug);
        });
        const li = legend[slug];
        const label = labels.find(l => l.dataset.slug === slug);
        if (!li || !label) return;
        num.textContent = label.querySelector('.sp-badge text').textContent;
        q.textContent = li.dataset.q;
        r.textContent = li.dataset.r;
        link.href = label.getAttribute('href');
        link.hidden = false;
    }
    function clear() {
        timer = setTimeout(() => {
            plate.classList.remove('has-active');
            plate.querySelectorAll('.is-active').forEach(el => el.classList.remove('is-active'));
        }, 120);
    }

    labels.forEach((label, i) => {
        label.style.setProperty('--i', i);
        label.addEventListener('mouseenter', () => activate(label.dataset.slug));
        label.addEventListener('focus', () => activate(label.dataset.slug));
        label.addEventListener('mouseleave', clear);
        label.addEventListener('blur', clear);
    });
    plate.querySelectorAll('.sp-region[data-slug], .sp-region-group[data-slug]').forEach(el => {
        el.style.cursor = 'pointer';
        el.addEventListener('mouseenter', () => activate(el.dataset.slug));
        el.addEventListener('mouseleave', clear);
        el.addEventListener('click', () => { location.href = `research/${el.dataset.slug}/`; });
    });
    link.addEventListener('mouseenter', () => clearTimeout(timer));
    plate.querySelector('.sp-note').addEventListener('mouseenter', () => clearTimeout(timer));
    plate.querySelector('.sp-note').addEventListener('mouseleave', clear);
    void defaults;

    // Draw-on: give every stroke a unit length, then reveal when the plate scrolls into view.
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    plate.querySelectorAll('.sp-draw').forEach(el => el.setAttribute('pathLength', '1'));
    plate.classList.add('sp-anim');
    const io = new IntersectionObserver(entries => {
        if (entries.some(e => e.isIntersecting)) {
            requestAnimationFrame(() => plate.classList.add('is-drawn'));
            io.disconnect();
        }
    }, { threshold: 0.25 });
    io.observe(plate);
})();
