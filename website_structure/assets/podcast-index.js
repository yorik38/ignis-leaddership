(() => {
  // Keep the poster as a direct video link until the visitor chooses to play.
  let active;
  for (const poster of document.querySelectorAll('.ce-episode-image')) {
    const id = new URL(poster.href).searchParams.get('v');
    if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) continue;

    poster.addEventListener('click', (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (active) active.frame.replaceWith(active.poster);

      const frame = document.createElement('iframe');
      frame.className = 'ce-episode-player';
      frame.title = poster.getAttribute('aria-label');
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`;
      poster.replaceWith(frame);
      active = { poster, frame };
      frame.focus({ preventScroll: true });
    });
  }

  const list = document.querySelector('.ce-episode-list');
  const button = document.querySelector('[data-episode-more]');
  if (!list || !button) return;

  const items = [...list.children];
  const visibleCount = 8;
  if (items.length <= visibleCount) return;

  items.slice(visibleCount).forEach((item) => { item.hidden = true; });
  button.hidden = false;
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', () => {
    const expanded = button.getAttribute('aria-expanded') === 'true';
    items.slice(visibleCount).forEach((item) => { item.hidden = expanded; });
    button.setAttribute('aria-expanded', String(!expanded));
    button.textContent = expanded ? 'See more episodes' : 'Show fewer episodes';
  });
})();
