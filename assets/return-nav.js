/* Back links return you to where you left: the same map stop, card, lab row or note. */
(() => {
    const KEY = 'kl:return', FLAG = 'kl:restore', FRESH = 3 * 3600e3;
    const store = {
        get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
        set(k, v) { try { sessionStorage.setItem(k, v); } catch {} },
        del(k) { try { sessionStorage.removeItem(k); } catch {} },
    };
    let saved = null;
    try { saved = JSON.parse(store.get(KEY) || 'null'); } catch {}
    if (saved && Date.now() - saved.t > FRESH) saved = null;
    const page = () => location.hash.slice(1) || 'home';

    if (document.querySelector('.page-section')) {
        // The main site: remember the spot when a project or note is opened...
        const ORIGINS = [
            ['#specimen-plate', 'Back to the map'],
            ['.project-card', 'Back to all research'],
            ['#academic-labs', 'Back to labs & training'],
            ['#reflections', 'Back to Field Notes'],
            ['#home', 'Back to home'],
        ];
        document.addEventListener('click', e => {
            const a = e.target.closest('a[href]');
            if (!a || !/^(research|notes)\//.test(a.getAttribute('href'))) return;
            for (const [sel, label] of ORIGINS) {
                const el = a.closest(sel);
                if (!el) continue;
                const anchor = sel === '.project-card' ? `.project-card[data-project="${el.dataset.project}"]` : sel;
                const top = el.getBoundingClientRect().top + scrollY;
                store.set(KEY, JSON.stringify({ to: a.href.split('#')[0], page: page(), anchor, offset: scrollY - top, label, t: Date.now() }));
                return;
            }
        }, true);
        // ...and put the reader back there when they come back.
        const nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
        const asked = store.get(FLAG);
        store.del(FLAG);
        if (saved && saved.page === page() && (asked || (nav && nav.type === 'back_forward'))) {
            if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
            const go = () => {
                const el = document.querySelector(saved.anchor);
                if (el) scrollTo(0, el.getBoundingClientRect().top + scrollY + saved.offset);
            };
            addEventListener('DOMContentLoaded', () => requestAnimationFrame(go));
            addEventListener('load', go);
        }
        return;
    }

    // A project or note page: the back link names where it will take you.
    if (!saved || saved.to !== location.href.split('#')[0]) return;
    const backs = [...document.querySelectorAll('a[href*="#"]')].filter(a =>
        a.matches('.project-back, .note-back') || (!a.closest('nav, header, footer') && a.hash === '#' + saved.page));
    backs.forEach(a => {
        a.href = a.getAttribute('href').replace(/#.*$/, '#' + saved.page);
        if (a.matches('.project-back, .note-back')) a.textContent = '← ' + saved.label;
        a.addEventListener('click', () => store.set(FLAG, '1'));
    });
})();
