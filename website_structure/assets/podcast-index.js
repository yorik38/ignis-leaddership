(() => {
  for (const teaser of document.querySelectorAll('.ce-launch-teaser')) {
    const player = teaser.querySelector('.ce-teaser-player');
    const template = player.querySelector('template');

    teaser.addEventListener('toggle', () => {
      if (teaser.open) {
        if (!player.querySelector('iframe')) player.append(template.content.cloneNode(true));
      } else {
        player.querySelector('iframe')?.remove();
      }
    });

    if (location.hash === `#${teaser.id}`) teaser.open = true;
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
