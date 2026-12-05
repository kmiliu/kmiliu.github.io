// Contact form: sends through Formspree without leaving the page; falls back to a normal post without JS.
(function () {
    const form = document.querySelector('.contact-form');
    if (!form) return;
    const status = form.querySelector('.cf-status');
    const button = form.querySelector('button[type="submit"]');
    const say = (text, kind) => { status.textContent = text; status.dataset.kind = kind || ''; };

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = form.name.value.trim(), email = form.email.value.trim(), message = form.message.value.trim();
        if (!name || !message) { say('Please add your name and a message.', 'error'); (name ? form.message : form.name).focus(); return; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say('Please check the email address, so I can write back.', 'error'); form.email.focus(); return; }
        if (form.action.includes('FORMSPREE_ID')) { say('The form is not connected yet. Please use the email link for now.', 'error'); return; }
        button.disabled = true;
        say('Sending…');
        try {
            const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
            if (!res.ok) throw new Error(String(res.status));
            form.reset();
            say('Thank you. Your note is on its way.', 'ok');
        } catch (err) {
            say('Something went wrong and the note was not sent. Please try again, or use the email link.', 'error');
        } finally {
            button.disabled = false;
        }
    });
})();
