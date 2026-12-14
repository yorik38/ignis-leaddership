/* Shared Connecting Energy signup gate.
   Used by vault downloads and the map placeholder page.
   The gate never opens on its own on vault.html; it only opens when someone
   clicks a card's Download (or Download MP4) control.

   Public API:
     window.ceSignup.hasSignedUp()
     window.ceSignup.rememberSignup()
     window.ceSignup.open({source, card, heading, body, submitLabel, onSuccess})
     window.ceSignup.watchForEngagement({source, idleMs, interactions, root})

   watchForEngagement is for the future map app. It opens the gate after
   idleMs (default 30 seconds) of use, or after `interactions` (default 3)
   pointer or keyboard actions, whichever comes first, unless the person has
   already signed up. The placeholder /map page does not call it; that page
   uses the "Get notified at launch" button. Do not change map.ignisleadership.com
   from this file. See /workspace/ce-redesign-v2-work/README-ce-signup-map-app.md.
*/
(function (root) {
  "use strict";
  var STORAGE_KEY = "ce_vault_email";
  var API = "/api/vault-signup";
  var COPY = {
    vault_download: {
      heading: "Unlock the Vault.",
      body: "Enter your email once to download any infographic in the Vault on this device.",
      submit: "Unlock and download"
    },
    map_launch: {
      heading: "Keep up to date with Yorik",
      body: "One sign-up for the map launch, new releases and new episodes.",
      submit: "Keep me up to date"
    }
  };

  function storage() {
    try { return root.localStorage; } catch (err) { return null; }
  }

  function hasSignedUp() {
    var store = storage();
    return !!(store && store.getItem(STORAGE_KEY) === "1");
  }

  function rememberSignup() {
    var store = storage();
    if (store) {
      try { store.setItem(STORAGE_KEY, "1"); } catch (err) { /* private mode */ }
    }
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }

  function followLinks() {
    return [
      {href: "https://connectingenergy.substack.com/subscribe", label: "Subscribe to Signal on Substack", platform: "substack", kind: "newsletter"},
      {href: "https://open.spotify.com/show/18I4TQdVF2LiZjsyaVVILN", label: "Spotify", platform: "spotify"},
      {href: "https://podcasts.apple.com/gb/podcast/connecting-energy/id6844244317", label: "Apple Podcasts", platform: "apple_podcasts"},
      {href: "https://www.youtube.com/@ConnectingEnergyPodcast", label: "YouTube", platform: "youtube"}
    ];
  }

  function ensureDialog() {
    if (typeof document === "undefined") return null;
    var dialog = document.getElementById("ce-signup-dialog");
    if (dialog) return dialog;
    dialog = document.createElement("dialog");
    dialog.id = "ce-signup-dialog";
    dialog.className = "ce-signup-dialog";
    dialog.setAttribute("aria-labelledby", "ce-signup-title");
    dialog.setAttribute("aria-describedby", "ce-signup-body");
    dialog.innerHTML =
      '<div class="ce-signup-panel" data-signup-panel>' +
        '<div data-signup-form-state>' +
          '<h2 id="ce-signup-title"></h2>' +
          '<p id="ce-signup-body"></p>' +
          '<form class="ce-signup-form" data-signup-form novalidate>' +
            '<input type="hidden" name="form_started_at" value="">' +
            '<input type="hidden" name="source" value="">' +
            '<input type="hidden" name="card" value="">' +
            '<input type="hidden" name="page_url" value="">' +
            '<div class="form-honeypot" aria-hidden="true"><label>Company website<input type="text" name="company_website" tabindex="-1" autocomplete="off" aria-hidden="true"></label></div>' +
            '<div class="ce-field"><label for="ce-signup-email">Email</label><input id="ce-signup-email" name="email" type="email" inputmode="email" autocomplete="email" required></div>' +
            '<p class="ce-signup-consent">Your email unlocks the whole Vault. It does not subscribe you to emails. Read the <a href="/privacy">privacy policy</a>.</p>' +
            '<div class="turnstile-slot" data-turnstile></div>' +
            '<p class="ce-signup-error" data-signup-error hidden></p>' +
            '<div class="ce-signup-actions">' +
              '<button type="submit" class="ce-btn" data-signup-submit>Continue</button>' +
              '<button type="button" class="ce-signup-close" data-signup-cancel>Cancel</button>' +
            '</div>' +
          '</form>' +
        '</div>' +
        '<div data-signup-thanks hidden>' +
          '<h2 id="ce-signup-thanks-title" tabindex="-1">Vault unlocked.</h2>' +
          '<p id="ce-signup-thanks-body"></p>' +
          '<p data-signup-follow-intro>Want more from Connecting Energy? These links are optional.</p>' +
          '<ul class="ce-signup-follow" data-signup-follow></ul>' +
          '<p class="ce-signup-actions"><button type="button" class="ce-btn" data-signup-done>Done</button></p>' +
        '</div>' +
      '</div>';
    var list = dialog.querySelector("[data-signup-follow]");
    followLinks().forEach(function (item) {
      var li = document.createElement("li");
      li.setAttribute("data-follow-kind", item.kind || "podcast");
      var a = el("a", "", item.label);
      a.href = item.href;
      a.target = "_blank";
      if (item.href.indexOf("http") === 0) a.rel = "noopener";
      a.addEventListener("click", function () {
        if (item.kind === "newsletter") {
          if (typeof root.gtag === "function") root.gtag("event", "select_content", {
            content_type: "optional_newsletter",
            content_id: "substack",
            placement: "vault_thank_you"
          });
          return;
        }
        if (typeof root.gtag === "function") root.gtag("event", "podcast_click", {
          podcast_platform: item.platform,
          link_location: "signup_thank_you",
          destination_url: item.href
        });
      });
      li.appendChild(a);
      list.appendChild(li);
    });
    document.body.appendChild(dialog);
    dialog.querySelector("[data-signup-cancel]").addEventListener("click", function () { closeDialog(); });
    dialog.querySelector("[data-signup-done]").addEventListener("click", function () { closeDialog(); });
    dialog.addEventListener("cancel", function () { pendingSuccess = null; });
    dialog.querySelector("[data-signup-form]").addEventListener("submit", onSubmit);
    return dialog;
  }

  var pendingSuccess = null;

  function closeDialog() {
    var dialog = document.getElementById("ce-signup-dialog");
    pendingSuccess = null;
    if (dialog && dialog.open) dialog.close();
  }

  function showThanks(source, email) {
    var dialog = ensureDialog();
    dialog.setAttribute("aria-labelledby", "ce-signup-thanks-title");
    dialog.setAttribute("aria-describedby", "ce-signup-thanks-body");
    dialog.querySelector("#ce-signup-thanks-title").textContent = source === "vault_download" ? "Vault unlocked." : "Thanks for signing up";
    dialog.querySelector("#ce-signup-thanks-body").textContent = source === "vault_download"
      ? "Your download is starting. You can now download any infographic in the Vault on this device."
      : "Follow the Connecting Energy podcast for conversations on generation, grid and demand.";
    var substack = dialog.querySelector('[data-follow-kind="newsletter"] a');
    if (substack) substack.href = "https://connectingenergy.substack.com/subscribe" + (email ? "?email=" + encodeURIComponent(String(email).trim().toLowerCase()) : "");
    dialog.querySelector("[data-signup-form-state]").hidden = true;
    dialog.querySelector("[data-signup-thanks]").hidden = false;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector("#ce-signup-thanks-title").focus();
  }

  function showForm(options) {
    var dialog = ensureDialog();
    dialog.setAttribute("aria-labelledby", "ce-signup-title");
    dialog.setAttribute("aria-describedby", "ce-signup-body");
    var source = options && options.source ? options.source : "vault_download";
    var copy = COPY[source] || COPY.vault_download;
    dialog.querySelector("#ce-signup-title").textContent = options.heading || copy.heading;
    dialog.querySelector("#ce-signup-body").textContent = options.body || copy.body;
    var submit = dialog.querySelector("[data-signup-submit]");
    submit.textContent = options.submitLabel || copy.submit;
    submit.disabled = false;
    dialog.querySelector("[name=source]").value = source;
    dialog.querySelector("[name=card]").value = options.card || "";
    dialog.querySelector("[name=page_url]").value = root.location ? root.location.href : "";
    dialog.querySelector("[name=form_started_at]").value = String(Date.now());
    var err = dialog.querySelector("[data-signup-error]");
    err.hidden = true;
    err.textContent = "";
    var email = dialog.querySelector("[name=email]");
    email.value = "";
    dialog.querySelector("[data-signup-form-state]").hidden = false;
    dialog.querySelector("[data-signup-thanks]").hidden = true;
    if (!dialog.open) dialog.showModal();
    if (root.ignisMountTurnstile) root.ignisMountTurnstile();
    if (email && email.focus) email.focus();
  }

  function open(options) {
    options = options || {};
    var source = options.source || "vault_download";
    pendingSuccess = typeof options.onSuccess === "function" ? options.onSuccess : null;
    if (hasSignedUp()) {
      if (source === "map_launch") {
        showThanks(source);
      }
      if (pendingSuccess) {
        var done = pendingSuccess;
        pendingSuccess = null;
        done();
      }
      return;
    }
    showForm(options);
  }

  function onSubmit(event) {
    event.preventDefault();
    var form = event.currentTarget;
    var err = form.querySelector("[data-signup-error]");
    var button = form.querySelector("[data-signup-submit]");
    if (button.disabled || !form.reportValidity()) return;
    var label = button ? button.textContent : "Continue";
    if (err) { err.hidden = true; err.textContent = ""; }
    if (button) { button.disabled = true; button.textContent = "Sending\u2026"; }
    var payload = {};
    new FormData(form).forEach(function (value, key) { payload[key] = value; });
    function isCurrentSubmission() {
      return form.querySelector("[name=form_started_at]").value === payload.form_started_at;
    }
    var hutk = document.cookie.match(/(?:^|; )hubspotutk=([^;]*)/);
    if (hutk) payload.hutk = decodeURIComponent(hutk[1]);
    var wait = root.ignisFormDelay ? root.ignisFormDelay(form) : Promise.resolve();
    wait.then(function () {
      return fetch(API, {
        method: "POST",
        headers: {"Content-Type": "application/json", Accept: "application/json"},
        body: JSON.stringify(payload)
      });
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return {status: res.status, data: data};
      });
    }).then(function (res) {
      if (!isCurrentSubmission()) return;
      var source = payload.source || "vault_download";
      var apiFailed = !(res.status === 200 && res.data && res.data.ok);
      if (apiFailed) {
        console.error("Connecting Energy signup failed", res.status, res.data);
      }
      if (apiFailed) {
        if (err) {
          err.textContent = (res.data && typeof res.data.error === "string" && res.data.error.length < 160 && res.data.error.indexOf("_") === -1)
            ? res.data.error
            : "That didn't go through. Please try again in a minute.";
          err.hidden = false;
        }
        if (root.ignisResetTurnstile) root.ignisResetTurnstile(form);
        if (button) { button.disabled = false; button.textContent = label; }
        return;
      }
      rememberSignup();
      if (typeof root.gtag === "function") {
        if (source === "vault_download") root.gtag("event", "generate_lead", {method: "vault_access", item_id: payload.card || "vault"});
        else root.gtag("event", "newsletter_signup", {
          signup_location: source,
          newsletter_platform: "substack",
          subscription_status: "crm_registered_confirmation_required"
        });
      }
      var done = pendingSuccess;
      pendingSuccess = null;
      var dialog = form.closest("dialog");
      if (dialog.open) dialog.close();
      button.disabled = false;
      button.textContent = label;
      if (done) done();
      if (source !== "vault_download" && root.ceSubscriptionJourney && typeof root.ceSubscriptionJourney.showThankYou === "function") {
        root.ceSubscriptionJourney.showThankYou(payload.email);
      } else {
        showThanks(source, payload.email);
      }
    }).catch(function (error) {
      if (!isCurrentSubmission()) return;
      console.error("Connecting Energy signup failed", error);
      if (err) {
        err.textContent = "That didn't go through. Please try again in a minute.";
        err.hidden = false;
      }
      if (root.ignisResetTurnstile) root.ignisResetTurnstile(form);
      if (button) { button.disabled = false; button.textContent = label; }
    });
  }

  function startDownload(link) {
    if (!link) return;
    var href = link.getAttribute("href");
    if (!href) return;
    var a = document.createElement("a");
    a.href = href;
    var name = link.getAttribute("download");
    if (name) a.setAttribute("download", name);
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function bindDownloads(doc) {
    if (!doc) return;
    doc.addEventListener("click", function (event) {
      var link = event.target.closest && event.target.closest("a.ce-download, a[data-ce-signup='vault_download']");
      if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      if (hasSignedUp()) {
        startDownload(link);
        return;
      }
      open({
        source: "vault_download",
        card: link.getAttribute("data-ce-card") || "",
        onSuccess: function () { startDownload(link); }
      });
    });
  }

  function bindMapButtons(doc) {
    if (!doc) return;
    doc.addEventListener("click", function (event) {
      var button = event.target.closest && event.target.closest("[data-ce-signup='map_launch']");
      if (!button) return;
      event.preventDefault();
      open({source: "map_launch"});
    });
  }

  function watchForEngagement(options) {
    options = options || {};
    if (hasSignedUp()) return function () {};
    var idleMs = Number(options.idleMs);
    if (!Number.isFinite(idleMs) || idleMs < 0) idleMs = 30000;
    var needed = Number(options.interactions);
    if (!Number.isFinite(needed) || needed < 1) needed = 3;
    var source = options.source || "map_launch";
    var node = options.root || (typeof document !== "undefined" ? document : null);
    if (!node || typeof node.addEventListener !== "function") return function () {};
    var opened = false;
    var count = 0;
    var timer = root.setTimeout(function () { trigger(); }, idleMs);
    function trigger() {
      if (opened || hasSignedUp()) { cleanup(); return; }
      opened = true;
      cleanup();
      open({source: source});
    }
    function onInteract() {
      count += 1;
      if (count >= needed) trigger();
    }
    function cleanup() {
      if (timer) { root.clearTimeout(timer); timer = null; }
      node.removeEventListener("pointerdown", onInteract, true);
      node.removeEventListener("keydown", onInteract, true);
    }
    node.addEventListener("pointerdown", onInteract, true);
    node.addEventListener("keydown", onInteract, true);
    return cleanup;
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    COPY: COPY,
    hasSignedUp: hasSignedUp,
    rememberSignup: rememberSignup,
    open: open,
    close: closeDialog,
    watchForEngagement: watchForEngagement
  };

  if (typeof module === "object" && module.exports) module.exports = api;
  root.ceSignup = api;

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", function () {
        bindDownloads(document);
        bindMapButtons(document);
      });
    } else {
      bindDownloads(document);
      bindMapButtons(document);
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
