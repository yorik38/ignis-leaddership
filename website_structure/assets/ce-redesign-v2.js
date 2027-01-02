/* Connecting Energy redesign v2: refreshes the Substack lists from /api/substack-feed.
   The HTML already holds a snapshot of real posts, so the lists are never empty. */
(function () {
  "use strict";

  const desktopNav = document.querySelector(".ce-desktop-nav");
  const mobileMenu = document.querySelector("[data-menu-overlay]");
  const closeMobileMenu = mobileMenu?.querySelector("[data-menu-close]");
  if (desktopNav && closeMobileMenu) {
    window.matchMedia("(min-width: 960px)").addEventListener("change", (event) => {
      if (!event.matches || !mobileMenu.classList.contains("is-open")) return;
      closeMobileMenu.click();
      const desktopLink = desktopNav.querySelector('[aria-current="page"]') || desktopNav.querySelector("a");
      desktopLink?.focus();
    });
  }

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function safeHref(url) { try { var u = new URL(url, "https://connecting-energy.com"); if (u.protocol !== "https:") return ""; if (u.hostname === "connectingenergy.substack.com" && u.pathname.indexOf("/p/") === 0) return u.href; if (u.hostname === "connecting-energy.com" && u.pathname.indexOf("/insights/") === 0) return u.pathname; return ""; } catch (e) { return ""; } }
  function fmt(iso, short) {
    var d = new Date(iso); if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-GB", short ? { day: "numeric", month: "short", timeZone: "Europe/London" } : { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" });
  }
  function readItem(item) {
    var href = safeHref(item.url); if (!href || !item.title) return null;
    var li = el("li", "ce-read"), a = el("a"), body = el("span", "ce-read-body");
    a.href = href; a.rel = "noopener";
    var t = el("time", "ce-read-date", fmt(item.date, false)); if (item.date) t.setAttribute("datetime", item.date);
    body.appendChild(t); body.appendChild(el("span", "ce-read-title", item.title));
    a.appendChild(body); li.appendChild(a); return li;
  }
  function newsItem(item) {
    var href = safeHref(item.url); if (!href || !item.title) return null;
    var li = el("li", "ce-news-item"), a = el("a");
    a.href = href; a.rel = "noopener";
    var t = el("time", "", fmt(item.date, true)); if (item.date) t.setAttribute("datetime", item.date);
    a.appendChild(t); a.appendChild(el("span", "", item.title));
    li.appendChild(a); return li;
  }
  function articleItem(item) {
    var href = safeHref(item.url); if (!href || !item.title) return null;
    var li = el("li", "ce-article"), a = el("a"), body = el("span");
    a.href = href; a.rel = "noopener";
    var t = el("time", "", fmt(item.date, false)); if (item.date) t.setAttribute("datetime", item.date);
    body.appendChild(el("span", "ce-article-title", item.title));
    if (item.summary) body.appendChild(el("span", "ce-article-summary", item.summary));
    a.appendChild(t); a.appendChild(body);
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "ce-arrow"); svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("focusable", "false");
    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M5 12h14M13 6l6 6-6 6"); path.setAttribute("fill", "none"); path.setAttribute("stroke", "currentColor"); path.setAttribute("stroke-width", "1.8"); path.setAttribute("stroke-linecap", "round"); path.setAttribute("stroke-linejoin", "round");
    svg.appendChild(path); a.appendChild(svg);
    li.appendChild(a); return li;
  }
  function relatedItem(item) {
    var href = safeHref(item.url);
    var currentPath = window.location.pathname.replace(/\.html$|\/$/g, "");
    if (!href || href.indexOf("/insights/") !== 0 || href === currentPath || !item.title) return null;
    var card = el("a", "continue-card");
    var media = el("span", "continue-card-media");
    var cover = el("img"), copy = el("span", "continue-card-copy");
    card.href = href;
    cover.src = "/assets/img/ce-share-card-1200x630.png";
    cover.alt = "";
    cover.width = 1200;
    cover.height = 630;
    cover.loading = "lazy";
    cover.decoding = "async";
    media.appendChild(cover);
    copy.appendChild(el("span", "continue-card-kicker", "Connecting Energy · " + fmt(item.date, false)));
    copy.appendChild(el("strong", "", item.title));
    if (item.summary) copy.appendChild(el("span", "continue-card-text", item.summary));
    card.appendChild(media);
    card.appendChild(copy);
    return card;
  }
  var vaultCategories = {
    "uk-gas-networks-18bn-riio3": { label: "Grid", topics: ["grid", "energy-market"] },
    "uk-energy-bill-breakdown-2027": { label: "Energy market", topics: ["energy-market"] },
    "gas-sets-britain-power-price": { label: "Energy market", topics: ["energy-market", "energy-system"] },
    "gb-offshore-wind-owners": { label: "Offshore wind", topics: ["offshore-wind"] },
    "britain-wind-curtailment": { label: "Grid", topics: ["grid", "energy-system", "offshore-wind"] },
    "britain-power-2026-video": { label: "Energy system", topics: ["energy-system", "grid", "storage", "offshore-wind"] },
    "britain-power-2026": { label: "Energy system", topics: ["energy-system", "grid", "storage", "offshore-wind"] },
    "europe-lit-by-its-power": { label: "Energy system", topics: ["energy-system"] },
    "spain-lit-by-its-power": { label: "Energy system", topics: ["energy-system"] },
    "germany-lit-by-its-power": { label: "Energy system", topics: ["energy-system"] },
    "uk-lit-by-its-power": { label: "Energy system", topics: ["energy-system"] },
    "france-lit-by-its-power": { label: "Energy system", topics: ["energy-system", "nuclear"] },
    "who-builds-britains-distribution-grid": { label: "Grid", topics: ["grid"] },
    "ten-year-plan-electricity-costs": { label: "Energy market", topics: ["energy-market"] },
    "long-duration-storage-project-list": { label: "Storage", topics: ["storage", "energy-system"] },
    "long-duration-storage-project-map": { label: "Storage", topics: ["storage", "energy-system"] },
    "europe-battery-outlook": { label: "Storage", topics: ["storage"] },
    "europe-onshore-wind-capacity": { label: "Energy system", topics: ["energy-system"] },
    "europe-solar-capacity": { label: "Energy system", topics: ["energy-system"] },
    "suppliers-post-ovo": { label: "Energy market", topics: ["energy-market"] },
    "suppliers": { label: "Energy market", topics: ["energy-market"] },
    "scotwind-grid": { label: "Offshore wind", topics: ["offshore-wind", "grid"] },
    "europe-ev-uptake": { label: "Energy system", topics: ["energy-system"] },
    "ed3-distribution": { label: "Grid", topics: ["grid"] },
    "battery-value": { label: "Storage", topics: ["storage", "energy-market"] },
    "energy-mix": { label: "Energy system", topics: ["energy-system"] },
    "grid-build": { label: "Grid", topics: ["grid"] },
    "renewables-china": { label: "Energy system", topics: ["energy-system"] },
    "neso-12-zones": { label: "Grid", topics: ["grid"] },
    "fusion-treemap": { label: "Nuclear", topics: ["nuclear"] },
    "smr": { label: "Nuclear", topics: ["nuclear"] },
    "price-cap-38p": { label: "Energy market", topics: ["energy-market"] },
    "ar8-eligible": { label: "Offshore wind", topics: ["offshore-wind"] },
    "cfd-industry": { label: "Offshore wind", topics: ["offshore-wind"] },
    "days-of-pay": { label: "Energy market", topics: ["energy-market"] },
    "battery-decade": { label: "Storage", topics: ["storage"] },
    "grid-queue": { label: "Grid", topics: ["grid"] },
    "morgan": { label: "Offshore wind", topics: ["offshore-wind"] },
    "batteries-11gw": { label: "Storage", topics: ["storage"] },
    "europe-offshore-wind-capacity": { label: "Offshore wind", topics: ["offshore-wind"] },
    "consented-68gw": { label: "Storage", topics: ["storage"] },
    "germany-handback": { label: "Offshore wind", topics: ["offshore-wind"] },
    "offshore-ownership": { label: "Offshore wind", topics: ["offshore-wind"] },
    "queue-six-in-ten": { label: "Storage", topics: ["storage", "grid"] },
    "cfd-prices": { label: "Offshore wind", topics: ["offshore-wind", "energy-market"] }
  };
  var vaultItems = Array.prototype.slice.call(document.querySelectorAll(".ce-vault-item"));
  var vaultFilterButtons = Array.prototype.slice.call(document.querySelectorAll("[data-vault-filter]"));
  if (vaultItems.length && vaultFilterButtons.length) {
    vaultItems.forEach(function (item) {
      var download = item.querySelector("[data-ce-card]");
      var category = download && vaultCategories[download.getAttribute("data-ce-card")];
      if (!category) return;
      item.setAttribute("data-vault-topics", category.topics.join(" "));
      var body = item.querySelector(".ce-vault-body");
      if (body && body.querySelector(".ce-vault-topic")) return;
      var date = body && body.querySelector(".ce-vault-date");
      var title = body && body.querySelector(".ce-vault-title");
      var topic = el("span", "ce-vault-topic", category.label);
      if (date) date.insertAdjacentElement("afterend", topic);
      else if (title) title.insertAdjacentElement("beforebegin", topic);
      else if (body) body.insertBefore(topic, body.firstChild);
    });
    vaultFilterButtons.forEach(function (button) {
      var filter = button.getAttribute("data-vault-filter");
      var count = filter === "all" ? vaultItems.length : vaultItems.filter(function (item) {
        return (item.getAttribute("data-vault-topics") || "").split(" ").indexOf(filter) !== -1;
      }).length;
      var countNode = button.querySelector("[data-filter-count]");
      if (countNode) countNode.textContent = String(count);
      button.addEventListener("click", function (event) {
        event.preventDefault();
        vaultItems.forEach(function (item) {
          var topics = (item.getAttribute("data-vault-topics") || "").split(" ");
          var filteredOut = filter !== "all" && topics.indexOf(filter) === -1;
          item.hidden = filteredOut;
          item.classList.toggle("is-filtered-out", filteredOut);
          item.setAttribute("aria-hidden", filteredOut ? "true" : "false");
        });
        vaultFilterButtons.forEach(function (other) {
          var active = other === button;
          other.classList.toggle("is-active", active);
          other.setAttribute("aria-pressed", active ? "true" : "false");
        });
        var status = document.querySelector("[data-vault-filter-status]");
        var label = button.childNodes[0].textContent.replace(/\s*\($/, "").trim();
        if (status) status.textContent = filter === "all" ? "Showing all " + count + " cards" : "Showing " + count + " cards for " + label;
      });
    });
    var initialStatus = document.querySelector("[data-vault-filter-status]");
    if (initialStatus) initialStatus.textContent = "Showing all " + vaultItems.length + " cards";
  }
  var lists = document.querySelectorAll("[data-ce-feed]");
  if (!lists.length || !window.fetch) return;
  var cache = {};
  function load(kind) {
    if (!cache[kind]) cache[kind] = fetch("/api/substack-feed" + (kind === "all" ? "?kind=all" : ""), { headers: { Accept: "application/json" } }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    return cache[kind];
  }
  lists.forEach(function (list) {
    var mode = list.getAttribute("data-ce-feed");
    var kind = mode === "all" ? "all" : "long";
    var limit = Number(list.getAttribute("data-limit")) || 4;
    load(kind).then(function (data) {
      if (!data || !data.ok || !data.items || !data.items.length) return;
      var make = mode === "articles" ? articleItem : (kind === "all" ? newsItem : readItem);
      if (mode === "related") make = relatedItem;
      var nodes = data.items.map(make).filter(Boolean).slice(0, limit);
      if (!nodes.length || (mode === "related" && nodes.length < limit)) return;
      list.textContent = "";
      nodes.forEach(function (n) { list.appendChild(n); });
      list.setAttribute("data-feed-state", "live");
    });
  });
})();
