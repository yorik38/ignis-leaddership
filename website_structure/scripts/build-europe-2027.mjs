#!/usr/bin/env node
/**
 * Build website_structure/europe-2027.html from a cached app.connecting-energy.com data snapshot.
 *
 * Usage:
 *   Refresh from raw API cache:
 *     node website_structure/scripts/build-europe-2027.mjs --raw-dir /workspace/europe-2027-data
 *   Rebuild HTML from checked-in snapshot JSON:
 *     node website_structure/scripts/build-europe-2027.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_DIR = path.resolve(__dirname, '..');
const SNAPSHOT_PATH = path.join(__dirname, 'europe-2027-snapshot.json');
const OUTPUT_HTML = path.join(SITE_DIR, 'europe-2027.html');

const COUNTRY_NAMES = {
  AL: 'Albania', AT: 'Austria', BA: 'Bosnia and Herzegovina', BE: 'Belgium',
  BG: 'Bulgaria', CH: 'Switzerland', CY: 'Cyprus', CZ: 'Czechia',
  DE: 'Germany', DK: 'Denmark', EE: 'Estonia', ES: 'Spain',
  FI: 'Finland', FR: 'France', GB: 'Great Britain', GR: 'Greece',
  HR: 'Croatia', HU: 'Hungary', IE: 'Ireland', IS: 'Iceland',
  IT: 'Italy', LT: 'Lithuania', LU: 'Luxembourg', LV: 'Latvia',
  MD: 'Moldova', ME: 'Montenegro', MK: 'North Macedonia', MT: 'Malta',
  NL: 'Netherlands', NO: 'Norway', PL: 'Poland', PT: 'Portugal',
  RO: 'Romania', RS: 'Serbia', SE: 'Sweden', SI: 'Slovenia',
  SK: 'Slovakia', TR: 'Turkey', UA: 'Ukraine', XK: 'Kosovo',
};

const FEATURED_COUNTRIES = [
  { code: 'GB', img: '/assets/img/europe-2027/country-gb-building.webp', linkKey: 'country-gb', note: 'Great Britain has the deepest planning and construction register in the dataset, combining DESNZ REPD, major infrastructure pipeline records and battery storage data. Northern Ireland is not included in the British national registers.' },
  { code: 'DE', img: '/assets/img/europe-2027/country-de-building.webp', linkKey: 'country-de', note: 'Germany draws from Bundesnetzagentur MaStR. Most permitted projects sit under the Consented stage in MaStR, while only 16 large projects are separately tagged under construction.' },
  { code: 'ES', img: '/assets/img/europe-2027/country-es-building.webp', linkKey: 'country-es', note: 'Spain leads continental Europe in utility-scale solar projects moving through permitting and construction, alongside a strong onshore wind pipeline.' },
  { code: 'PL', img: '/assets/img/europe-2027/country-pl-building.webp', linkKey: 'country-pl', note: 'Poland combines major Baltic offshore wind projects under construction, including Baltica II and Baltic Power, with large gas-fired capacity and utility solar.' },
  { code: 'FR', img: '/assets/img/europe-2027/country-fr-building.webp', linkKey: 'country-fr', note: 'France combines RTE operating records with Global Energy Monitor and tender records for offshore wind, solar and onshore wind projects moving towards construction.' },
  { code: 'GR', img: '/assets/img/europe-2027/country-gr-building.webp', linkKey: 'country-gr', note: 'Greece shows one of the highest shares of solar and wind projects already under construction relative to its total tracked pipeline.' },
  { code: 'NL', img: '/assets/img/europe-2027/country-nl-building.webp', linkKey: 'country-nl', note: 'The Netherlands uses RVO onshore and offshore wind registers alongside RES project data, anchored by large North Sea wind farms such as IJmuiden Ver Alpha and Beta.' },
  { code: 'SE', img: '/assets/img/europe-2027/country-se-building.webp', linkKey: 'country-se', note: 'Sweden draws wind permitting records from Vindbrukskollen, where permitted projects are recorded under Consented rather than separately split into construction.' },
];

const FEATURED_TECHS = [
  { name: 'Solar', slug: 'solar', img: '/assets/img/europe-2027/tech-solar-building.webp', note: "Solar is the single largest technology in Europe's 2027 pipeline (under construction plus consented)." },
  { name: 'Onshore wind', slug: 'onshore-wind', img: '/assets/img/europe-2027/tech-onshore-wind-building.webp', note: 'Onshore wind accounts for the highest number of individual consented projects across Europe, heavily concentrated in Germany, Sweden, Great Britain and Spain.' },
  { name: 'Battery storage', slug: 'battery-storage', img: '/assets/img/europe-2027/tech-battery-storage-building.webp', note: "Utility-scale battery storage has become one of Europe's largest build-out categories, dominated in current public registers by Great Britain." },
  { name: 'Offshore wind', slug: 'offshore-wind', img: '/assets/img/europe-2027/tech-offshore-wind-building.webp', note: "Offshore wind delivers Europe's largest individual renewable projects, led by North Sea and Baltic build-out in Great Britain, Poland, the Netherlands and Germany." },
  { name: 'Gas and oil', slug: 'gas-and-oil', img: '/assets/img/europe-2027/tech-gas-oil-building.webp', note: 'Gas-fired power stations remain under construction in several European markets for firm capacity and backup, including Romania, Poland, Italy and Germany.' },
  { name: 'Nuclear', slug: 'nuclear', img: '/assets/img/europe-2027/tech-nuclear-building.webp', note: 'Nuclear capacity under construction is concentrated in five large projects across Great Britain (Hinkley Point C and Sizewell C), Turkey (Akkuyu) and Hungary (Paks II).' },
];

function cleanText(s) {
  return String(s ?? '').replace(/[\u2013\u2014]/g, ', ').replace(/\s+/g, ' ').trim();
}

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function fmtInt(n) { return Math.round(Number(n || 0)).toLocaleString('en-GB'); }
function fmtGw(mw) { const gw = Number(mw || 0) / 1000; return (gw >= 10 ? gw.toFixed(1) : gw.toFixed(2)) + ' GW'; }
function fmtMwOrGw(mw) { const v = Number(mw || 0); return v >= 1000 ? (v / 1000).toFixed(1) + ' GW' : Math.round(v).toLocaleString('en-GB') + ' MW'; }

function normaliseTech(raw) {
  const s = String(raw || '').trim();
  if (/wind offshore|offshore wind/i.test(s)) return 'Offshore wind';
  if (/wind onshore|onshore wind|^wind$/i.test(s)) return 'Onshore wind';
  if (/battery/i.test(s)) return 'Battery storage';
  if (/pumped storage|long-duration/i.test(s)) return 'Long-duration storage';
  if (/solar|photovoltaic/i.test(s)) return 'Solar';
  if (/nuclear/i.test(s)) return 'Nuclear';
  if (/hydrogen/i.test(s)) return 'Hydrogen';
  if (/ccgt|ocgt|gas|oil|diesel/i.test(s)) return 'Gas and oil';
  if (/hydro/i.test(s)) return 'Hydro';
  return s || 'Other';
}

function buildSnapshotFromRaw(rawDir) {
  const load = (name) => JSON.parse(fs.readFileSync(path.join(rawDir, name), 'utf8'));
  const ce = load('company-europe.json');
  const deepLinks = load('deep-links.json');

  const rows = ce.rows.map(([companyIdx, placeIdx, techIdx, stageIdx, mw, projects, again = 0]) => ({
    company: companyIdx >= 0 ? ce.companies[companyIdx] : '',
    country: ce.countries[placeIdx],
    technology: ce.technologies[techIdx],
    stage: ce.stages[stageIdx],
    mw: Number(mw || 0),
    projects: Number(projects || 0),
    again: Number(again || 0),
  }));

  const totals = { buildingMw: 0, buildingProjects: 0, consentedMw: 0, consentedProjects: 0, countriesCount: ce.countries.length };
  const countryMap = new Map();
  const techMap = new Map();
  const companyMap = new Map();

  for (const code of ce.countries) {
    countryMap.set(code, { code, name: COUNTRY_NAMES[code] || code, buildingMw: 0, buildingProjects: 0, consentedMw: 0, consentedProjects: 0, operatingMw: 0, byTech: {} });
  }

  for (const r of rows) {
    const c = countryMap.get(r.country);
    if (r.stage === 'Operating') { c.operatingMw += r.mw; continue; }
    if (r.stage !== 'Building' && r.stage !== 'Consented') continue;
    const netProj = r.projects - r.again;
    if (r.stage === 'Building') { totals.buildingMw += r.mw; totals.buildingProjects += netProj; c.buildingMw += r.mw; c.buildingProjects += netProj; }
    else { totals.consentedMw += r.mw; totals.consentedProjects += netProj; c.consentedMw += r.mw; c.consentedProjects += netProj; }
    c.byTech[r.technology] = (c.byTech[r.technology] || 0) + r.mw;

    const t = techMap.get(r.technology) || { name: r.technology, buildingMw: 0, buildingProjects: 0, consentedMw: 0, consentedProjects: 0, byCountry: {} };
    if (r.stage === 'Building') { t.buildingMw += r.mw; t.buildingProjects += netProj; }
    else { t.consentedMw += r.mw; t.consentedProjects += netProj; }
    t.byCountry[r.country] = (t.byCountry[r.country] || 0) + r.mw;
    techMap.set(r.technology, t);

    if (r.company) {
      const co = companyMap.get(r.company) || { name: r.company, buildingMw: 0, consentedMw: 0, projects: 0, countries: new Set() };
      if (r.stage === 'Building') co.buildingMw += r.mw; else co.consentedMw += r.mw;
      co.projects += r.projects;
      co.countries.add(r.country);
      companyMap.set(r.company, co);
    }
  }

  const countries = [...countryMap.values()].map((c) => {
    const topTechEntry = Object.entries(c.byTech).sort((a, b) => b[1] - a[1])[0];
    return {
      code: c.code, name: c.name, buildingMw: Math.round(c.buildingMw), buildingProjects: c.buildingProjects,
      consentedMw: Math.round(c.consentedMw), consentedProjects: c.consentedProjects,
      totalMw: Math.round(c.buildingMw + c.consentedMw), totalProjects: c.buildingProjects + c.consentedProjects,
      operatingMw: Math.round(c.operatingMw), topTech: topTechEntry ? topTechEntry[0] : 'Not in data', topTechMw: topTechEntry ? Math.round(topTechEntry[1]) : 0,
    };
  }).sort((a, b) => b.totalMw - a.totalMw);

  const technologies = [...techMap.values()].map((t) => ({
    name: t.name, buildingMw: Math.round(t.buildingMw), buildingProjects: t.buildingProjects,
    consentedMw: Math.round(t.consentedMw), consentedProjects: t.consentedProjects,
    totalMw: Math.round(t.buildingMw + t.consentedMw), totalProjects: t.buildingProjects + t.consentedProjects,
    topCountries: Object.entries(t.byCountry).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([code, mw]) => ({ code, name: COUNTRY_NAMES[code] || code, mw: Math.round(mw) })),
  })).sort((a, b) => b.totalMw - a.totalMw);

  const topOwners = [...companyMap.values()].map((co) => ({
    name: co.name, buildingMw: Math.round(co.buildingMw), consentedMw: Math.round(co.consentedMw),
    totalMw: Math.round(co.buildingMw + co.consentedMw), projects: co.projects, countries: [...co.countries].sort(),
  })).sort((a, b) => b.totalMw - a.totalMw).slice(0, 15);

  const gbRegMap = new Map();
  const seenKeys = new Set();
  const allProjects = [];
  for (const [fname, status] of [['gb-register-building.json', 'Under construction'], ['gb-register-consented.json', 'Consented']]) {
    const reg = load(fname);
    for (const p of reg.projects || []) {
      gbRegMap.set(p.ref_id, p);
      gbRegMap.set((p.site_name || '').toLowerCase(), p);
      const dk = 'GB:' + (p.site_name || '').toLowerCase();
      if (Number(p.mw || 0) >= 1000 && !seenKeys.has(dk)) {
        seenKeys.add(dk);
        allProjects.push({
          name: cleanText(p.site_name), countryCode: 'GB', country: 'Great Britain', technology: normaliseTech(p.technology),
          capacityMw: Math.round(Number(p.mw)), owner: cleanText(p.operator) || 'Not in data', status,
          expectedOpening: cleanText(p.cfd_expected_start || p.connection_date) || 'Not in data',
        });
      }
    }
  }

  const geoFiles = [
    ['eu-projects-building.json', 'Under construction'], ['eu-projects-consented.json', 'Consented'],
    ['gb-building.json', 'Under construction'], ['gb-consented.json', 'Consented'],
    ['de-consented.json', 'Consented'], ['nl-building.json', 'Under construction'],
    ['nl-consented.json', 'Consented'], ['se-consented.json', 'Consented'],
  ];
  for (const [fname, status] of geoFiles) {
    const geo = load(fname);
    for (const ft of geo.features || []) {
      const p = ft.properties || {};
      const mw = Number(p.capacity_mw || 0);
      if (mw < 800) continue;
      const cc = p.country_code || '';
      const dk = cc + ':' + String(p.name || '').toLowerCase().trim();
      if (seenKeys.has(dk)) continue;
      seenKeys.add(dk);
      let owner = p.company || p.owner || p.operator || '';
      let opened = p.commissioned_on || '';
      if (cc === 'GB') {
        const reg = gbRegMap.get(p.source_asset_id) || gbRegMap.get(String(p.name || '').toLowerCase());
        if (reg) {
          if (!owner && reg.operator) owner = reg.operator;
          if (!opened && (reg.cfd_expected_start || reg.connection_date)) opened = reg.cfd_expected_start || reg.connection_date;
        }
      }
      allProjects.push({
        name: cleanText(p.name), countryCode: cc, country: COUNTRY_NAMES[cc] || cc, technology: normaliseTech(p.technology_code),
        capacityMw: Math.round(mw), owner: cleanText(owner) || 'Not in data', status, expectedOpening: cleanText(opened) || 'Not in data',
      });
    }
  }
  allProjects.sort((a, b) => b.capacityMw - a.capacityMw);
  const largestProjects = allProjects.slice(0, 20);
  const largestByCountry = {};
  for (const p of allProjects) { if (!largestByCountry[p.countryCode]) largestByCountry[p.countryCode] = p; }

  return {
    snapshotDate: '2 January 2027', snapshotDateIso: '2027-01-02', appDataDate: ce.as_of || '2027-01-01',
    totals: {
      totalMw: Math.round(totals.buildingMw + totals.consentedMw), totalProjects: totals.buildingProjects + totals.consentedProjects,
      buildingMw: Math.round(totals.buildingMw), buildingProjects: totals.buildingProjects,
      consentedMw: Math.round(totals.consentedMw), consentedProjects: totals.consentedProjects,
      countriesCount: totals.countriesCount,
    },
    countries, technologies, topOwners, largestProjects, largestByCountry,
    gaps: {
      zeroPipeline: countries.filter((c) => c.totalMw === 0).map((c) => c.name),
      zeroConsented: countries.filter((c) => c.totalMw > 0 && c.consentedMw === 0).map((c) => c.name),
      thinPipeline: countries.filter((c) => c.totalMw > 0 && c.totalMw < 1000 && c.consentedMw > 0).map((c) => c.name),
    },
    deepLinks,
  };
}

function buildStackedBarSvg(items, title, maxGw) {
  const rowH = 32, labelW = 148, barAreaW = 430, valW = 92, totalW = labelW + barAreaW + valW, topPad = 36, bottomPad = 14;
  const totalH = topPad + items.length * rowH + bottomPad;
  const rowsSvg = items.map((item, idx) => {
    const y = topPad + idx * rowH;
    const bGw = item.buildingMw / 1000, cGw = item.consentedMw / 1000;
    const bW = Math.max(bGw > 0 ? 2 : 0, (bGw / maxGw) * barAreaW);
    const cW = Math.max(cGw > 0 ? 2 : 0, (cGw / maxGw) * barAreaW);
    return [
      '<text x="' + (labelW - 10) + '" y="' + (y + 18) + '" text-anchor="end" font-size="13" font-weight="500" fill="#10252A">' + esc(item.label) + '</text>',
      '<rect x="' + labelW + '" y="' + (y + 4) + '" width="' + barAreaW + '" height="20" rx="4" fill="#F0F6F7"/>',
      bW > 0 ? '<rect x="' + labelW + '" y="' + (y + 4) + '" width="' + bW.toFixed(1) + '" height="20" rx="3" fill="#14919B"/>' : '',
      cW > 0 ? '<rect x="' + (labelW + bW).toFixed(1) + '" y="' + (y + 4) + '" width="' + cW.toFixed(1) + '" height="20" rx="3" fill="#8CC8CE"/>' : '',
      '<text x="' + (labelW + barAreaW + 10) + '" y="' + (y + 18) + '" font-size="13" font-weight="600" fill="#10252A">' + esc(fmtGw(item.totalMw)) + '</text>',
    ].join('');
  }).join('\n');
  return [
    '<svg viewBox="0 0 ' + totalW + ' ' + totalH + '" role="img" aria-label="' + esc(title) + '" class="ce-e27-chart">',
    '<title>' + esc(title) + '</title>',
    '<rect x="0" y="0" width="' + totalW + '" height="' + totalH + '" fill="#FFFFFF" rx="8"/>',
    '<rect x="' + labelW + '" y="8" width="12" height="12" rx="2" fill="#14919B"/>',
    '<text x="' + (labelW + 18) + '" y="18" font-size="12" font-weight="600" fill="#3D565C">Under construction</text>',
    '<rect x="' + (labelW + 150) + '" y="8" width="12" height="12" rx="2" fill="#8CC8CE"/>',
    '<text x="' + (labelW + 168) + '" y="18" font-size="12" font-weight="600" fill="#3D565C">Consented / permitted</text>',
    rowsSvg,
    '</svg>',
  ].join('\n');
}

function renderHtml(snap) {
  const elecHtml = fs.readFileSync(path.join(SITE_DIR, 'electricity-maps.html'), 'utf8');
  const headerMatch = elecHtml.match(/<header\b[\s\S]*?<\/header>/);
  const footerMatch = elecHtml.match(/<footer\b[\s\S]*?<\/footer>/);
  if (!headerMatch || !footerMatch) throw new Error('Could not extract site header/footer from electricity-maps.html');

  const canonical = 'https://connecting-energy.com/europe-2027';
  const title = 'What Europe is building in 2027: power projects map and data | Connecting Energy';
  const T = snap.totals;
  const building = fmtGw(T.buildingMw), consented = fmtGw(T.consentedMw), combined = fmtGw(T.totalMw);
  const description = building + ' under construction across ' + fmtInt(T.buildingProjects) + ' energy projects in Europe in 2027, plus ' + consented + ' consented, by country, technology and owner.';
  const shareAlt = 'What Europe is building in 2027: ' + building + ' under construction across ' + fmtInt(T.buildingProjects) + ' projects';
  const shareImg = 'https://connecting-energy.com/assets/img/europe-2027/share-card-building-1200x630.png';
  const licenseUrl = 'https://connecting-energy.com/image-use';

  const makeImageObject = (url, caption, width = 1200, height = 800) => ({
    '@type': 'ImageObject', url, contentUrl: url, width, height, caption,
    creditText: 'Yorik Tisseau / Connecting Energy', copyrightNotice: '© Connecting Energy',
    license: licenseUrl, acquireLicensePage: licenseUrl,
  });

  const imageObjects = [
    makeImageObject(shareImg, shareAlt, 1200, 630),
    makeImageObject('https://connecting-energy.com/assets/img/europe-2027/europe-building-2027.webp', 'Map of European power generation and battery storage projects under construction in 2027'),
    ...FEATURED_COUNTRIES.map((fc) => makeImageObject('https://connecting-energy.com' + fc.img, COUNTRY_NAMES[fc.code] + ' power projects under construction in 2027')),
    ...FEATURED_TECHS.map((ft) => makeImageObject('https://connecting-energy.com' + ft.img, 'Europe ' + ft.name.toLowerCase() + ' projects under construction in 2027')),
  ];

  const jsonLdArticle = {
    '@context': 'https://schema.org', '@type': 'Article', headline: 'What Europe is building in 2027', description, url: canonical,
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical }, datePublished: snap.snapshotDateIso + 'T00:00:00+00:00', dateModified: snap.snapshotDateIso + 'T00:00:00+00:00', inLanguage: 'en-GB',
    author: { '@type': 'Person', name: 'Yorik Tisseau', url: 'https://connecting-energy.com/about' },
    publisher: { '@type': 'Organization', name: 'Connecting Energy', url: 'https://connecting-energy.com', logo: { '@type': 'ImageObject', url: 'https://connecting-energy.com/assets/img/ce-favicon-48.png' } },
    image: imageObjects,
  };

  const jsonLdDataset = {
    '@context': 'https://schema.org', '@type': 'Dataset', name: 'Europe 2027 power generation and storage build-out snapshot',
    description: ('Snapshot: ' + building + ' of electricity generation and battery storage is under construction across ' + fmtInt(T.buildingProjects) + ' projects in ' + T.countriesCount + ' European countries. A further ' + consented + ' (' + fmtInt(T.consentedProjects) + ' projects) is consented. The pipeline (under construction plus consented) totals ' + combined + '. Compiled from national registers and Global Energy Monitor via app.connecting-energy.com.'),
    url: canonical, temporalCoverage: snap.appDataDate, spatialCoverage: { '@type': 'Place', name: 'Europe' },
    creator: { '@type': 'Person', name: 'Yorik Tisseau', url: 'https://connecting-energy.com/about' },
    publisher: { '@type': 'Organization', name: 'Connecting Energy', url: 'https://connecting-energy.com' },
    license: licenseUrl, isAccessibleForFree: true,
    distribution: [
      { '@type': 'DataDownload', encodingFormat: 'text/html', contentUrl: 'https://app.connecting-energy.com/generation', name: 'Interactive European power stations and pipeline map' },
      { '@type': 'DataDownload', encodingFormat: 'text/html', contentUrl: 'https://app.connecting-energy.com/static/company-leaders.html?stage=Building,Consented', name: 'Top European power companies by construction and consented pipeline' },
    ],
  };

  const countryChartItems = snap.countries.slice(0, 10).map((c) => ({ label: c.name, buildingMw: c.buildingMw, consentedMw: c.consentedMw, totalMw: c.totalMw }));
  const techChartItems = snap.technologies.slice(0, 8).map((t) => ({ label: t.name, buildingMw: t.buildingMw, consentedMw: t.consentedMw, totalMw: t.totalMw }));
  const countryChartSvg = buildStackedBarSvg(countryChartItems, 'Top 10 European countries by pipeline (under construction plus consented)', Math.ceil(countryChartItems[0].totalMw / 1000 / 20) * 20);
  const techChartSvg = buildStackedBarSvg(techChartItems, 'Top 8 technologies by pipeline (under construction plus consented)', Math.ceil(techChartItems[0].totalMw / 1000 / 10) * 10);

  const countryRowsHtml = snap.countries.map((c) =>
    '<tr><td><strong>' + esc(c.name) + '</strong></td><td class="num">' + fmtInt(c.buildingMw) + '</td><td class="num">' + fmtInt(c.buildingProjects) + '</td><td class="num">' + fmtInt(c.consentedMw) + '</td><td class="num">' + fmtInt(c.consentedProjects) + '</td><td class="num"><strong>' + (c.totalMw > 0 ? esc(fmtGw(c.totalMw)) : '0 GW') + '</strong></td></tr>'
  ).join('\n');

  const techRowsHtml = snap.technologies.map((t) =>
    '<tr><td><strong>' + esc(t.name) + '</strong></td><td class="num">' + fmtInt(t.buildingMw) + '</td><td class="num">' + fmtInt(t.buildingProjects) + '</td><td class="num">' + fmtInt(t.consentedMw) + '</td><td class="num">' + fmtInt(t.consentedProjects) + '</td><td class="num"><strong>' + esc(fmtGw(t.totalMw)) + '</strong></td></tr>'
  ).join('\n');

  const projectRowsHtml = snap.largestProjects.map((p) =>
    '<tr><td><strong>' + esc(p.name) + '</strong></td><td>' + esc(p.country) + '</td><td>' + esc(p.technology) + '</td><td class="num"><strong>' + fmtInt(p.capacityMw) + '</strong></td><td>' + esc(p.owner) + '</td><td><span class="ce-e27-pill ' + (p.status === 'Under construction' ? 'is-build' : 'is-cons') + '">' + esc(p.status) + '</span></td><td>' + esc(p.expectedOpening) + '</td></tr>'
  ).join('\n');

  const ownerRowsHtml = snap.topOwners.map((o, idx) =>
    '<tr><td class="num">' + (idx + 1) + '</td><td><strong>' + esc(o.name) + '</strong></td><td class="num">' + fmtInt(o.buildingMw) + '</td><td class="num">' + fmtInt(o.consentedMw) + '</td><td class="num"><strong>' + esc(fmtGw(o.totalMw)) + '</strong></td><td class="num">' + fmtInt(o.projects) + '</td><td>' + esc(o.countries.join(', ')) + '</td></tr>'
  ).join('\n');

  const countryByCode = Object.fromEntries(snap.countries.map((c) => [c.code, c]));
  const countrySectionsHtml = FEATURED_COUNTRIES.map((fc) => {
    const c = countryByCode[fc.code];
    const topP = snap.largestByCountry[fc.code];
    const deepUrl = snap.deepLinks[fc.linkKey] || 'https://app.connecting-energy.com/generation';
    return [
      '<article class="ce-e27-card" id="country-' + fc.code.toLowerCase() + '">',
      '<div class="ce-e27-card-body">',
      '<h3>' + esc(c.name) + ': ' + esc(fmtMwOrGw(c.buildingMw)) + ' under construction</h3>',
      '<p class="ce-e27-meta-line"><strong>' + esc(fmtMwOrGw(c.buildingMw)) + '</strong> under construction (' + fmtInt(c.buildingProjects) + ' projects) · <strong>' + esc(fmtMwOrGw(c.consentedMw)) + '</strong> consented (' + fmtInt(c.consentedProjects) + ' projects) · Pipeline (under construction plus consented): ' + fmtGw(c.totalMw) + '</p>',
      '<p>' + esc(fc.note) + '</p>',
      '<ul class="ce-e27-bullets">',
      '<li><strong>Leading technology in the pipeline (under construction plus consented):</strong> ' + esc(c.topTech) + ' (' + esc(fmtMwOrGw(c.topTechMw)) + ')</li>',
      topP ? '<li><strong>Largest tracked project:</strong> ' + esc(topP.name) + ' (' + fmtInt(topP.capacityMw) + ' MW, ' + esc(topP.technology) + ', ' + esc(topP.status.toLowerCase()) + ')</li>' : '',
      '</ul>',
      '<div class="ce-e27-actions"><a class="ce-btn" href="' + esc(deepUrl) + '">Open in the live map</a><a class="ce-btn ce-btn-ghost" href="https://app.connecting-energy.com/static/company-leaders.html?country=' + fc.code + '&amp;stage=Building,Consented">Top owners in ' + esc(c.name) + '</a></div>',
      '</div>',
      '<figure class="ce-e27-fig"><a href="' + esc(deepUrl) + '"><img src="' + fc.img + '" alt="' + esc(c.name) + ' map showing power projects under construction in 2027" width="1200" height="800" loading="lazy"></a><figcaption>Live map of projects under construction in ' + esc(c.name) + '. Map data: OpenStreetMap contributors, OpenFreeMap, national registers and Global Energy Monitor.</figcaption></figure>',
      '</article>',
    ].join('\n');
  }).join('\n');

  const techByName = Object.fromEntries(snap.technologies.map((t) => [t.name, t]));
  const techSectionsHtml = FEATURED_TECHS.map((ft) => {
    const t = techByName[ft.name];
    const leaders = t.topCountries.map((x) => x.name + ' (' + fmtMwOrGw(x.mw) + ')').join(', ');
    const deepUrl = 'https://app.connecting-energy.com/generation';
    const companyUrl = 'https://app.connecting-energy.com/static/company-leaders.html?stage=Building,Consented&technology=' + encodeURIComponent(ft.name);
    return [
      '<article class="ce-e27-card" id="tech-' + ft.slug + '">',
      '<div class="ce-e27-card-body">',
      '<h3>' + esc(ft.name) + ': ' + esc(fmtMwOrGw(t.buildingMw)) + ' under construction</h3>',
      '<p class="ce-e27-meta-line"><strong>' + esc(fmtMwOrGw(t.buildingMw)) + '</strong> under construction (' + fmtInt(t.buildingProjects) + ' projects) · <strong>' + esc(fmtMwOrGw(t.consentedMw)) + '</strong> consented (' + fmtInt(t.consentedProjects) + ' projects) · Pipeline (under construction plus consented): ' + fmtGw(t.totalMw) + '</p>',
      '<p>' + esc(ft.note) + '</p>',
      '<ul class="ce-e27-bullets"><li><strong>Leading markets in the pipeline (under construction plus consented):</strong> ' + esc(leaders) + '</li></ul>',
      '<div class="ce-e27-actions"><a class="ce-btn" href="' + esc(deepUrl) + '">Open the Europe map</a><a class="ce-btn ce-btn-ghost" href="' + esc(companyUrl) + '">Top ' + esc(ft.name.toLowerCase()) + ' owners</a></div>',
      '</div>',
      '<figure class="ce-e27-fig"><a href="' + esc(deepUrl) + '"><img src="' + ft.img + '" alt="Europe map showing ' + esc(ft.name.toLowerCase()) + ' projects under construction in 2027" width="1200" height="800" loading="lazy"></a><figcaption>European ' + esc(ft.name.toLowerCase()) + ' projects under construction. Open the Europe map to filter by stage, country and owner.</figcaption></figure>',
      '</article>',
    ].join('\n');
  }).join('\n');

  return [
    '<!doctype html>',
    '<html lang="en-GB">',
    '<head>',
    '  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="preload" href="/assets/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin fetchpriority="high">',
    '  <title>' + esc(title) + '</title>',
    '  <meta name="description" content="' + esc(description) + '">',
    '  <link rel="canonical" href="' + canonical + '"><meta name="robots" content="index, follow">',
    '  <meta property="og:type" content="article">',
    '  <meta property="og:site_name" content="Connecting Energy">',
    '  <meta property="og:title" content="' + esc(title) + '">',
    '  <meta property="og:description" content="' + esc(description) + '">',
    '  <meta property="og:url" content="' + canonical + '">',
    '  <meta property="og:image" content="' + shareImg + '">',
    '  <meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">',
    '  <meta property="og:image:alt" content="What Europe is building in 2027: ' + esc(building) + ' under construction across ' + fmtInt(T.buildingProjects) + ' projects">',
    '  <meta property="og:locale" content="en_GB">',
    '  <meta name="twitter:card" content="summary_large_image">',
    '  <meta name="twitter:site" content="@ConnectingEnrgy"><meta name="twitter:creator" content="@ConnectingEnrgy">',
    '  <meta name="twitter:title" content="' + esc(title) + '">',
    '  <meta name="twitter:description" content="' + esc(description) + '">',
    '  <meta name="twitter:image" content="' + shareImg + '">',
    '  <meta name="twitter:image:alt" content="What Europe is building in 2027: ' + esc(building) + ' under construction across ' + fmtInt(T.buildingProjects) + ' projects">',
    '  <style>@font-face{font-family:"Inter";font-style:normal;font-weight:400 700;font-display:swap;src:url("/assets/fonts/inter-latin.woff2") format("woff2")}@font-face{font-family:"Inter Fallback";src:local("Arial"),local("Liberation Sans"),local("Nimbus Sans");font-style:normal;font-weight:400 700;size-adjust:105.31%;ascent-override:92%;descent-override:22.91%;line-gap-override:0%}@font-face{font-family:"Source Serif 4";font-style:italic;font-weight:500;font-display:swap;src:url("/assets/fonts/source-serif-4-italic-latin.woff2") format("woff2")}</style>',
    '  <link rel="stylesheet" href="/assets/capability.css?v=222">',
    '  <link rel="stylesheet" href="/assets/site-chrome.css?v=54">',
    '  <link rel="stylesheet" href="/assets/ce-redesign-v2.css?v=23">',
    '  <link rel="icon" href="/favicon.ico?v=2" sizes="any"><link rel="icon" href="/assets/img/ce-favicon.svg?v=2" type="image/svg+xml"><link rel="icon" href="/assets/img/ce-favicon-48.png?v=2" type="image/png" sizes="48x48"><link rel="icon" href="/assets/img/ce-favicon-32.png?v=2" type="image/png" sizes="32x32"><link rel="apple-touch-icon" href="/assets/img/ce-apple-touch-icon-180.png?v=2">',
    '  <style>',
    '    .ce-e27-badge{display:inline-block;font-size:.82rem;font-weight:600;color:#14919B;background:#EDF7F8;border:1px solid #C6E5E8;padding:.28rem .7rem;border-radius:999px;margin-bottom:.85rem}',
    '    .ce-e27-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;margin:1.75rem 0 2rem}',
    '    .ce-e27-kpi{background:#F7FBFC;border:1px solid #D9E8EA;border-radius:12px;padding:1.1rem 1.2rem}',
    '    .ce-e27-kpi strong{display:block;font-size:1.75rem;line-height:1.15;color:#14919B;font-weight:700}',
    '    .ce-e27-kpi span{display:block;font-size:.88rem;color:#3D565C;margin-top:.25rem}',
    '    .ce-e27-hero-fig{margin:1.5rem 0 0}',
    '    .ce-e27-hero-fig img{width:100%;height:auto;border-radius:14px;border:1px solid #D9E8EA;display:block}',
    '    .ce-e27-hero-fig figcaption,.ce-e27-fig figcaption{font-size:.82rem;color:#546E75;margin-top:.55rem;line-height:1.45}',
    '    .ce-e27-toc{display:flex;flex-wrap:wrap;gap:.55rem;margin:1.25rem 0 0}',
    '    .ce-e27-toc a{font-size:.88rem;font-weight:500;color:#10252A;background:#F4F8F9;border:1px solid #D9E8EA;padding:.4rem .8rem;border-radius:999px;text-decoration:none}',
    '    .ce-e27-toc a:hover{border-color:#14919B;color:#14919B}',
    '    .ce-e27-charts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1.5rem;margin:1.5rem 0 2rem}',
    '    .ce-e27-chart-box{background:#FFFFFF;border:1px solid #D9E8EA;border-radius:12px;padding:1.1rem}',
    '    .ce-e27-chart-box h3{font-size:1.02rem;margin:0 0 .75rem;color:#10252A}',
    '    .ce-e27-chart{width:100%;height:auto;display:block}',
    '    .ce-e27-table-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid #D9E8EA;border-radius:12px;background:#FFFFFF;margin:1rem 0 1.75rem}',
    '    .ce-e27-table{width:100%;border-collapse:collapse;font-size:.92rem;min-width:560px}',
    '    .ce-e27-table th,.ce-e27-table td{padding:.72rem .85rem;border-bottom:1px solid #E7F0F1;text-align:left;vertical-align:top}',
    '    .ce-e27-table thead th{background:#F4F9FA;color:#10252A;font-weight:600;font-size:.83rem;letter-spacing:.01em}',
    '    .ce-e27-table tbody tr:last-child td{border-bottom:0}',
    '    .ce-e27-table th.num,.ce-e27-table td.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}',
    '    .ce-e27-pill{display:inline-block;font-size:.78rem;font-weight:600;padding:.18rem .55rem;border-radius:999px;white-space:nowrap}',
    '    .ce-e27-pill.is-build{background:#E3F5F6;color:#0E6B73}',
    '    .ce-e27-pill.is-cons{background:#EEF3F5;color:#2E4A52}',
    '    .ce-e27-card{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:1.75rem;align-items:center;padding:1.75rem 0;border-top:1px solid #E3EEF0}',
    '    .ce-e27-card:first-of-type{border-top:0;padding-top:.5rem}',
    '    .ce-e27-card h3{margin:0 0 .5rem;font-size:1.35rem;color:#10252A}',
    '    .ce-e27-meta-line{font-size:.92rem;color:#14919B;margin:0 0 .75rem}',
    '    .ce-e27-bullets{margin:.75rem 0 1.1rem;padding-left:1.1rem;color:#2F464C;font-size:.93rem}',
    '    .ce-e27-bullets li{margin-bottom:.35rem}',
    '    .ce-e27-actions{display:flex;flex-wrap:wrap;gap:.65rem;align-items:center}',
    '    .ce-btn-ghost{background:#FFFFFF;color:#14919B;border:1px solid #14919B}',
    '    .ce-btn-ghost:hover{background:#EDF7F8;color:#0E6B73}',
    '    .ce-e27-fig{margin:0}',
    '    .ce-e27-fig img{width:100%;height:auto;border-radius:12px;border:1px solid #D9E8EA;display:block}',
    '    .ce-e27-note{background:#F7FBFC;border:1px solid #D9E8EA;border-left:4px solid #14919B;border-radius:10px;padding:1.25rem 1.4rem;margin:1rem 0}',
    '    .ce-e27-note h3{margin:0 0 .5rem;font-size:1.05rem;color:#10252A}',
    '    .ce-e27-note p,.ce-e27-note li{font-size:.94rem;color:#2F464C;line-height:1.55}',
    '    .ce-e27-links{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem;margin-top:1rem}',
    '    .ce-e27-link-card{display:block;padding:1.1rem 1.2rem;border:1px solid #D9E8EA;border-radius:12px;background:#FFFFFF;text-decoration:none;color:inherit}',
    '    .ce-e27-link-card:hover{border-color:#14919B}',
    '    .ce-e27-link-card strong{display:block;color:#14919B;font-size:1rem;margin-bottom:.25rem}',
    '    .ce-e27-link-card span{font-size:.88rem;color:#3D565C;line-height:1.45;display:block}',
    '    @media (max-width:900px){.ce-e27-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.ce-e27-charts,.ce-e27-card,.ce-e27-links{grid-template-columns:1fr}}',
    '    @media (max-width:520px){.ce-e27-kpis{grid-template-columns:1fr}}',
    '  </style>',
    '  <script type="application/ld+json">' + JSON.stringify(jsonLdArticle) + '</script>',
    '  <script type="application/ld+json">' + JSON.stringify(jsonLdDataset) + '</script>',
    '</head>',
    '<body class="ce-v2">',
    '  <a class="skip-link" href="#main">Skip to content</a>',
    headerMatch[0],
    '  <main id="main">',
    '    <section class="ce-page-head" aria-labelledby="e27-title">',
    '      <div class="ce-wrap">',
    '        <span class="ce-e27-badge">Data snapshot: ' + esc(snap.snapshotDate) + '</span>',
    '        <h1 id="e27-title">What Europe is building in 2027</h1>',
    '        <p class="ce-lede">' + esc(building) + ' of electricity generation and battery storage is under construction across ' + fmtInt(T.buildingProjects) + ' projects in Europe. A further ' + esc(consented) + ' (' + fmtInt(T.consentedProjects) + ' projects) has consent and sits in the pipeline behind it. Together, the pipeline (under construction plus consented) is ' + esc(combined) + ' across ' + T.countriesCount + ' European countries. The figures come directly from our free live map at <a href="https://app.connecting-energy.com/generation">app.connecting-energy.com</a>.</p>',
    '        <div class="ce-page-actions"><a class="ce-btn" href="https://app.connecting-energy.com/generation">Open in the live map</a><a class="ce-btn ce-btn-ghost" href="https://app.connecting-energy.com/static/company-leaders.html?stage=Building,Consented">Top 10 companies view</a></div>',
    '        <nav class="ce-e27-toc" aria-label="Page sections"><a href="#summary">Summary tables</a><a href="#largest-projects">Largest projects</a><a href="#top-owners">Top owners</a><a href="#by-country">By country</a><a href="#by-technology">By technology</a><a href="#data-gaps">Where data is incomplete</a></nav>',
    '        <div class="ce-e27-kpis" aria-label="Headline figures">',
    '          <div class="ce-e27-kpi"><strong>' + esc(fmtGw(snap.totals.buildingMw)) + '</strong><span>Under construction across ' + fmtInt(snap.totals.buildingProjects) + ' projects</span></div>',
    '          <div class="ce-e27-kpi"><strong>' + esc(consented) + '</strong><span>Consented pipeline behind construction (' + fmtInt(T.consentedProjects) + ' projects)</span></div>',
    '          <div class="ce-e27-kpi"><strong>' + esc(combined) + '</strong><span>Pipeline (under construction plus consented), ' + fmtInt(T.totalProjects) + ' projects</span></div>',
    '          <div class="ce-e27-kpi"><strong>' + snap.totals.countriesCount + '</strong><span>European countries tracked (data date: ' + esc(snap.appDataDate) + ')</span></div>',
    '        </div>',
    '        <figure class="ce-e27-hero-fig"><a href="https://app.connecting-energy.com/generation"><img src="/assets/img/europe-2027/europe-building-2027.webp" alt="Map of Europe showing power stations and battery storage projects under construction in 2027" width="1200" height="800" fetchpriority="high"></a><figcaption>European generation and storage projects under construction, snapshot (' + esc(snap.snapshotDate) + '). Map data: <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, <a href="https://openfreemap.org/">OpenFreeMap</a>, national registers and Global Energy Monitor. <a href="https://app.connecting-energy.com/data-and-licences">All sources and licences</a>.</figcaption></figure>',
    '      </div>',
    '    </section>',
    '    <section class="ce-section" id="summary" aria-labelledby="summary-heading">',
    '      <div class="ce-wrap">',
    '        <h2 id="summary-heading">Capacity under construction and the consented pipeline across Europe</h2>',
    '        <p>Across the ' + T.countriesCount + ' European countries in our register, <strong>' + esc(building) + '</strong> is under construction (' + fmtInt(T.buildingProjects) + ' projects). Behind it, <strong>' + esc(consented) + '</strong> (' + fmtInt(T.consentedProjects) + ' projects) is consented. The tables and charts below cover both stages separately and give the pipeline (under construction plus consented) of <strong>' + esc(combined) + '</strong>.</p>',
    '        <div class="ce-e27-charts"><div class="ce-e27-chart-box"><h3>Top 10 countries by pipeline (under construction plus consented)</h3>' + countryChartSvg + '</div><div class="ce-e27-chart-box"><h3>Top 8 technologies by pipeline (under construction plus consented)</h3>' + techChartSvg + '</div></div>',
    '        <h3>By technology</h3>',
    '        <div class="ce-e27-table-wrap"><table class="ce-e27-table"><thead><tr><th>Technology</th><th class="num">Under construction (MW)</th><th class="num">Building projects</th><th class="num">Consented (MW)</th><th class="num">Consented projects</th><th class="num">Pipeline (under construction plus consented)</th></tr></thead><tbody>' + techRowsHtml + '</tbody></table></div>',
    '        <h3>By country (all 40 tracked markets)</h3>',
    '        <p>Country totals reflect what is published in open national planning registers and Global Energy Monitor. Markets with full national registers, such as Great Britain and Germany, show higher consented totals than countries relying on international project trackers alone. See <a href="#data-gaps">Where the data is incomplete</a> below.</p>',
    '        <div class="ce-e27-table-wrap"><table class="ce-e27-table"><thead><tr><th>Country</th><th class="num">Under construction (MW)</th><th class="num">Building projects</th><th class="num">Consented (MW)</th><th class="num">Consented projects</th><th class="num">Pipeline (under construction plus consented)</th></tr></thead><tbody>' + countryRowsHtml + '</tbody></table></div>',
    '      </div>',
    '    </section>',
    '    <section class="ce-section" id="largest-projects" aria-labelledby="projects-heading" style="padding-top:0">',
    '      <div class="ce-wrap">',
    '        <h2 id="projects-heading">Largest projects under construction and consented</h2>',
    '        <p>The 20 largest individual power generation, storage and hydrogen projects tracked in our January 2027 snapshot, ranked by capacity. Expected opening dates are taken directly from published register and CfD fields; where a register does not publish a target date, it is marked as "Not in data".</p>',
    '        <div class="ce-e27-table-wrap"><table class="ce-e27-table"><thead><tr><th>Project</th><th>Country</th><th>Technology</th><th class="num">Capacity (MW)</th><th>Owner / operator</th><th>Status</th><th>Expected opening</th></tr></thead><tbody>' + projectRowsHtml + '</tbody></table></div>',
    '      </div>',
    '    </section>',
    '    <section class="ce-section" id="top-owners" aria-labelledby="owners-heading" style="padding-top:0">',
    '      <div class="ce-wrap">',
    '        <h2 id="owners-heading">Top owners building across Europe</h2>',
    '        <p>The 15 largest named company groups by pipeline (under construction plus consented) across all 40 countries. Where a project has multiple owners, equity splits are not guessed; consult the live <a href="https://app.connecting-energy.com/static/company-leaders.html?stage=Building,Consented">Top 10 companies view</a> to inspect individual sites behind each company group and filter by country or technology.</p>',
    '        <div class="ce-e27-table-wrap"><table class="ce-e27-table"><thead><tr><th class="num">#</th><th>Company group</th><th class="num">Under construction (MW)</th><th class="num">Consented (MW)</th><th class="num">Pipeline (under construction plus consented)</th><th class="num">Projects</th><th>Countries</th></tr></thead><tbody>' + ownerRowsHtml + '</tbody></table></div>',
    '        <p><a class="ce-btn" href="https://app.connecting-energy.com/static/company-leaders.html?stage=Building,Consented">Open the Top 10 companies view</a></p>',
    '      </div>',
    '    </section>',
    '    <section class="ce-section" id="by-country" aria-labelledby="country-views-heading" style="padding-top:0">',
    '      <div class="ce-wrap">',
    '        <h2 id="country-views-heading">Country views: Europe\'s eight largest pipelines (under construction plus consented)</h2>',
    '        <p>Each country below is among the eight largest by pipeline (under construction plus consented). The maps show projects under construction. Open any map to zoom into individual sites, inspect project owners and switch between construction, consented and operating stages.</p>',
    countrySectionsHtml,
    '      </div>',
    '    </section>',
    '    <section class="ce-section" id="by-technology" aria-labelledby="tech-views-heading" style="padding-top:0">',
    '      <div class="ce-wrap">',
    '        <h2 id="tech-views-heading">Technology views: what is being built</h2>',
    '        <p>These six technologies are the largest in Europe\'s pipeline (under construction plus consented). The maps show projects under construction.</p>',
    techSectionsHtml,
    '      </div>',
    '    </section>',
    '    <section class="ce-section" id="data-gaps" aria-labelledby="gaps-heading" style="padding-top:0">',
    '      <div class="ce-wrap">',
    '        <h2 id="gaps-heading">Where the data is incomplete</h2>',
    '        <div class="ce-e27-note">',
    '          <h3>Coverage gaps to keep in mind when comparing countries</h3>',
    '          <p>Public energy project reporting is uneven across Europe. This snapshot publishes only what is verifiable in open national registers and Global Energy Monitor, and never invents figures to fill missing markets.</p>',
    '          <ul>',
    '            <li><strong>Countries with no tracked pipeline (0 MW under construction or consented, operating plants only):</strong> ' + esc(snap.gaps.zeroPipeline.join(', ')) + '.</li>',
    '            <li><strong>Countries with under-construction projects only (0 MW consented in the current register):</strong> ' + esc(snap.gaps.zeroConsented.join(', ')) + '.</li>',
    '            <li><strong>Countries with thin pipeline coverage (under 1 GW total, relying on international trackers rather than a live national planning register):</strong> ' + esc(snap.gaps.thinPipeline.join(', ')) + '.</li>',
    '            <li><strong>National register differences:</strong> Great Britain (DESNZ REPD, major infrastructure pipeline and battery supplement) and Germany (Bundesnetzagentur MaStR) publish deep national planning registers, which is why they represent 62% of the tracked total. Great Britain\'s registers exclude Northern Ireland. Germany\'s MaStR and Sweden\'s Vindbrukskollen place most permitted projects under <em>Consented</em> rather than splitting out construction separately. Denmark\'s live national feed covers operating wind rather than a full construction pipeline.</li>',
    '            <li><strong>Expected opening dates and owners:</strong> Where a source register omits a commissioning date or company name, it is shown as "Not in data" and excluded from named company rankings while still counted in national totals.</li>',
    '          </ul>',
    '        </div>',
    '        <h3>Data sources and refresh</h3>',
    '        <p>Figures are taken from the Connecting Energy live map database (<a href="https://app.connecting-energy.com/data-and-licences">full data sources and licences</a>), combining national registers including DESNZ REPD and DUKES (Great Britain), Bundesnetzagentur MaStR (Germany), RTE / ODRE (France), RVO and RES (Netherlands), Svenska vindbrukskollen (Sweden), NVE (Norway), the Danish Energy Agency (Denmark) and SFOE (Switzerland), together with the Global Energy Monitor Global Integrated Power Tracker (March 2026) and OpenStreetMap contributors (ODbL 1.0). All maps and charts on this page are free to share with credit and a link back under our <a href="/image-use">image use terms</a>.</p>',
    '        <p>Working on project development, grid strategy or market entry across Europe and want to talk it through? <a href="/contact">Get in touch</a>.</p>',
    '        <div class="ce-e27-links" aria-label="Related maps and resources">',
    '          <a class="ce-e27-link-card" href="/electricity-maps"><strong>European electricity maps</strong><span>Overview of all seven live maps: generation, grid, data centres, prices and carbon.</span></a>',
    '          <a class="ce-e27-link-card" href="https://app.connecting-energy.com/grid"><strong>Live European grid map</strong><span>High-voltage lines, cross-border interconnectors and live power flows.</span></a>',
    '          <a class="ce-e27-link-card" href="https://app.connecting-energy.com/data-centres"><strong>European data centres map</strong><span>Data centre projects by stage next to the high-voltage network.</span></a>',
    '          <a class="ce-e27-link-card" href="/vault"><strong>The Vault</strong><span>Free Connecting Energy infographics and charts for energy developers.</span></a>',
    '          <a class="ce-e27-link-card" href="/articles"><strong>Long-form articles</strong><span>Deep dives on grid queues, power prices, storage and system integration.</span></a>',
    '          <a class="ce-e27-link-card" href="/contact"><strong>Talk it through</strong><span>Get in touch with Yorik Tisseau on advisory work, speaking or research.</span></a>',
    '        </div>',
    '      </div>',
    '    </section>',
    '  </main>',
    footerMatch[0],
    '  <script src="/assets/cookie-consent.js?v=2" defer></script>',
    '  <script src="/assets/subscription-journey.js?v=2" defer></script>',
    '  <script src="/assets/capability.js?v=25" defer></script>',
    '  <script src="/assets/ce-redesign-v2.js?v=21" defer></script>',
    '</body>',
    '</html>',
  ].join('\n') + '\n';
}

const rawIdx = process.argv.indexOf('--raw-dir');
let snap;
if (rawIdx !== -1 && process.argv[rawIdx + 1]) {
  snap = buildSnapshotFromRaw(process.argv[rawIdx + 1]);
  fs.writeFileSync(SNAPSHOT_PATH, JSON.stringify(snap, null, 2) + '\n', 'utf8');
  console.log('Wrote snapshot:', SNAPSHOT_PATH);
} else {
  snap = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, 'utf8'));
}
const html = renderHtml(snap);
fs.writeFileSync(OUTPUT_HTML, html, 'utf8');
const syncTeasers = () => {
  const T = snap.totals;
  const cardTeaser = fmtGw(T.buildingMw) + ' of power stations and battery storage is under construction across ' + fmtInt(T.buildingProjects) + ' projects in Europe, with a further ' + fmtGw(T.consentedMw) + ' consented behind it.';
  const llmsLine = '- [What Europe is building in 2027](https://connecting-energy.com/europe-2027): ' + fmtGw(T.buildingMw) + ' of European power generation and battery storage is under construction across ' + fmtInt(T.buildingProjects) + ' projects. A further ' + fmtGw(T.consentedMw) + ' (' + fmtInt(T.consentedProjects) + ' projects) is consented: pipeline (under construction plus consented) of ' + fmtGw(T.totalMw) + ' across ' + T.countriesCount + ' countries.';
  const cardPath = path.join(SITE_DIR, 'electricity-maps.html');
  const cardSource = fs.readFileSync(cardPath, 'utf8');
  const cardPattern = /<section class="ce-map-part" aria-labelledby="maps-europe-2027">[\s\S]*?<\/section>/;
  if (!cardPattern.test(cardSource)) throw new Error('Could not find Europe 2027 card');
  const updatedCard = cardSource.replace(cardPattern, (card) => card
    .replace(/<p>[\s\S]*?<\/p>/, () => '<p>' + esc(cardTeaser) + '</p>')
    .replace(/<img [^>]*>/, () => '<img src="/assets/img/europe-2027/europe-building-2027.webp" alt="Map of Europe showing power stations and battery storage projects under construction in 2027" width="1200" height="800" loading="lazy">')
    .replace(/Data snapshot: [^<]+?\. Map data:/, () => 'Data snapshot: ' + esc(snap.snapshotDate) + '. Map data:'));
  if (updatedCard !== cardSource) fs.writeFileSync(cardPath, updatedCard, 'utf8');
  const llmsPath = path.join(SITE_DIR, 'llms.txt');
  const llms = fs.readFileSync(llmsPath, 'utf8');
  const llmsUpdated = llms.replace(/^- \[What Europe is building in 2027\]\(https:\/\/connecting-energy\.com\/europe-2027\).*$/m, () => llmsLine);
  if (llmsUpdated !== llms) fs.writeFileSync(llmsPath, llmsUpdated, 'utf8');
};
syncTeasers();
console.log('Wrote HTML:', OUTPUT_HTML, html.length, 'bytes');
