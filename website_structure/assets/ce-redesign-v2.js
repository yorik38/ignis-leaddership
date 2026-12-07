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
      var nodes = data.items.map(make).filter(Boolean).slice(0, limit);
      if (!nodes.length) return;
      list.textContent = "";
      nodes.forEach(function (n) { list.appendChild(n); });
      list.setAttribute("data-feed-state", "live");
    });
  });
})();
