/* Behaviour for standalone project pages under /research/. */
(() => {
    // Click-to-expand project media (images & videos)
    document.querySelectorAll('.project-media').forEach(media => {
        media.addEventListener('click', () => media.classList.toggle('expanded'));
    });

    // Interactive SHAP sentence example (illustrative values only)
    const baseline = 0.43;
    const tokens = document.querySelectorAll('#shap-sentence-example .shap-token');
    const valueEl = document.getElementById('shap-current-value');
    const totalEl = document.getElementById('shap-current-total');
    const barEl = document.getElementById('shap-bar-fill');
    const baselineEl = document.getElementById('shap-baseline');
    const baselineMarker = document.getElementById('shap-baseline-marker');
    if (!tokens.length || !valueEl || !totalEl || !barEl || !baselineEl || !baselineMarker) return;

    baselineEl.textContent = baseline.toFixed(2);
    const maxPred = baseline + 0.6;
    const baselinePct = Math.max(0, Math.min(baseline / maxPred, 1)) * 100;
    baselineMarker.style.left = `calc(${baselinePct}% - 1px)`;

    function selectToken(token) {
        tokens.forEach(t => t.classList.remove('active'));
        token.classList.add('active');
        const raw = parseFloat(token.dataset.shap || '0');
        const total = baseline + raw;
        valueEl.textContent = `${raw > 0 ? '+' : ''}${raw.toFixed(2)}`;
        totalEl.textContent = total.toFixed(2);
        barEl.classList.toggle('positive', raw >= 0);
        barEl.classList.toggle('negative', raw < 0);
        barEl.style.width = `${Math.max(0, Math.min(total / maxPred, 1)) * 100}%`;
    }

    tokens.forEach(token => {
        token.setAttribute('tabindex', '0');
        token.addEventListener('mouseenter', () => selectToken(token));
        token.addEventListener('focus', () => selectToken(token));
    });
})();
