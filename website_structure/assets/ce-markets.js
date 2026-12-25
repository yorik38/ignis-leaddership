(() => {
  const regions = document.querySelectorAll('#ce-demo-markets a');
  function select(region) {
    for (const other of regions) other.removeAttribute('aria-current');
    region.setAttribute('aria-current', 'true');
    const data = region.dataset;
    document.getElementById('ce-demo-country').textContent = data.name;
    document.getElementById('ce-demo-output').textContent = data.total + ' TWh';
    document.getElementById('ce-demo-share').textContent = data.share + '% ' + data.fuel.toLowerCase();
    document.getElementById('ce-demo-bar').style.width = data.share + '%';
    document.getElementById('ce-demo-go').href = region.getAttribute('href');
  }
  for (const region of regions) {
    region.addEventListener('mouseenter', () => select(region));
    region.addEventListener('focus', () => select(region));
    region.addEventListener('click', event => {
      if (event.detail && matchMedia('(hover: none)').matches) {
        event.preventDefault();
        select(region);
      }
    });
  }
  if (regions.length) select(regions[0]);
})();
