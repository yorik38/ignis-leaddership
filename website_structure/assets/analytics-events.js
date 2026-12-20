/* Consent-aware analytics events shared across Connecting Energy pages.
   GA4 and HubSpot are loaded by cookie-consent.js. This file never sends an
   event until the visitor has accepted analytics cookies. */
(function (root, doc) {
  "use strict";
  if (!root || !doc || root.__ceAnalyticsEventsInstalled) return;
  root.__ceAnalyticsEventsInstalled = true;

  var CAMPAIGN_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "li_fat_id"];
  var DOWNLOAD_EXTENSIONS = /\.(?:pdf|csv|xlsx?|zip|mp4|webm|docx?|pptx?)(?:$|[?#])/i;

  function consented() {
    return root.ceAnalyticsConsent === "accepted";
  }

  function clean(value, limit) {
    return String(value == null ? "" : value).trim().slice(0, limit || 180);
  }

  function track(name, parameters) {
    if (!consented() || typeof root.gtag !== "function") return false;
    root.gtag("event", name, Object.assign({page_path: root.location.pathname}, parameters || {}));
    return true;
  }

  function campaignFromUrl() {
    var search = new URLSearchParams(root.location.search);
    var campaign = {};
    CAMPAIGN_KEYS.forEach(function (key) {
      if (search.get(key)) campaign[key] = clean(search.get(key), 120);
    });
    return campaign;
  }

  function persistCampaign() {
    var campaign = campaignFromUrl();
    if (!Object.keys(campaign).length) return;
    try {
      if (!root.localStorage.getItem("ce_first_campaign")) {
        root.localStorage.setItem("ce_first_campaign", JSON.stringify(campaign));
      }
      root.localStorage.setItem("ce_last_campaign", JSON.stringify(campaign));
    } catch (error) { /* Attribution still remains in GA when storage is unavailable. */ }
  }

  function filename(url) {
    try { return decodeURIComponent(new URL(url, root.location.href).pathname.split("/").pop() || "download"); }
    catch (error) { return "download"; }
  }

  function extension(name) {
    var match = String(name).match(/\.([a-z0-9]+)$/i);
    return match ? match[1].toLowerCase() : "";
  }

  function formName(form) {
    return clean(form.getAttribute("data-analytics-form") || form.id || form.getAttribute("name") || form.getAttribute("action") || "form", 100);
  }

  var startedForms = new WeakSet();
  doc.addEventListener("focusin", function (event) {
    var form = event.target && event.target.closest ? event.target.closest("form") : null;
    if (!form || startedForms.has(form)) return;
    startedForms.add(form);
    track("form_start", {form_name: formName(form)});
  }, true);

  doc.addEventListener("submit", function (event) {
    var form = event.target;
    if (!form || form.nodeName !== "FORM") return;
    track("form_submit", {form_name: formName(form)});
  }, true);

  doc.addEventListener("click", function (event) {
    var target = event.target && event.target.closest ? event.target.closest("a,button") : null;
    if (!target) return;
    var href = target.tagName === "A" ? target.href : "";
    var card = target.getAttribute("data-ce-card") || (target.closest("[data-ce-card]") && target.closest("[data-ce-card]").getAttribute("data-ce-card"));
    var label = clean(target.getAttribute("aria-label") || target.textContent, 120);

    if (target.matches("[data-app-launch]")) {
      track("app_launch", {
        link_url: href,
        link_text: label,
        campaign_source: clean(campaignFromUrl().utm_source || "direct", 120)
      });
    }

    if (target.matches("[data-ce-signup='vault_download'], .ce-download, [data-download-open]")) {
      track("vault_download_start", {item_id: clean(card || filename(href), 120), link_text: label});
    }
    if (href && (target.hasAttribute("download") || DOWNLOAD_EXTENSIONS.test(href))) {
      var file = filename(href);
      track("file_download", {file_name: file, file_extension: extension(file), link_url: href, item_id: clean(card, 120)});
    }
    if (href) {
      try {
        var destination = new URL(href, root.location.href);
        if (destination.hostname && destination.hostname !== root.location.hostname && !destination.hostname.endsWith(".connecting-energy.com")) {
          track("click", {outbound: true, link_domain: destination.hostname, link_url: href, link_text: label});
        }
      } catch (error) { /* Ignore malformed links. */ }
    }
    if (target.matches("[data-share]")) {
      track("share", {method: clean(target.getAttribute("data-share"), 40), content_type: "page", item_id: root.location.pathname});
    }
  }, true);

  doc.addEventListener("ce:form-success", function (event) {
    track("generate_lead", event.detail || {});
  });
  doc.addEventListener("ce:vault-download", function (event) {
    track("file_download", event.detail || {});
  });

  persistCampaign();
  root.ceAnalytics = {track: track, campaign: campaignFromUrl};
})(window, document);
