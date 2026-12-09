(function () {
  "use strict";

  var SUBSTACK_BASE = "https://connectingenergy.substack.com/subscribe";
  var PODCAST_LINKS = {
    spotify: "https://open.spotify.com/show/18I4TQdVF2LiZjsyaVVILN",
    apple_podcasts: "https://podcasts.apple.com/gb/podcast/connecting-energy/id6844244317",
    youtube: "https://www.youtube.com/@ConnectingEnergyPodcast"
  };

  function formErrorText(value, fallback) {
    var message = value;
    if (value && typeof value === "object") message = value.message;
    if (typeof message === "string" && message.trim() && message.trim() !== "[object Object]") return message.trim();
    return fallback;
  }

  function signupPlacement(form) {
    if (form.dataset.signupPlacement) return form.dataset.signupPlacement;
    if (form.classList.contains("issue-sidebar-form")) return "newsletter_sidebar";
    if (form.closest(".issue-end-newsletter") || form.classList.contains("home-newsletter-form")) return "article_end";
    if (form.closest(".newsletter-mid-signup") || form.classList.contains("hero-signup-form")) return "insights_index";
    var path = window.location.pathname.replace(/\/$/, "") || "/";
    if (path === "/") return "home_community";
    if (path === "/newsletter") return "newsletter";
    if (path === "/insights" || path === "/archive" || path === "/resources") return "insights_index";
    return path.slice(1).replace(/\//g, "_") || "website";
  }

  function substackSubscribeUrl(email) {
    return SUBSTACK_BASE + "?email=" + encodeURIComponent(String(email || "").trim().toLowerCase());
  }

  function track(eventName, parameters) {
    if (typeof window.gtag === "function") window.gtag("event", eventName, parameters || {});
  }

  function platformForLink(link) {
    var href = String(link && link.href || "");
    if (/open\.spotify\.com\/(?:embed\/)?show\//i.test(href)) return "spotify";
    if (/podcasts\.apple\.com\//i.test(href)) return "apple_podcasts";
    if (/youtube\.com\/(?:@ConnectingEnergyPodcast|channel\/|playlist)/i.test(href)) return "youtube";
    return "";
  }

  function podcastPlacement(link) {
    if (link.closest("#ce-subscription-thanks")) return "subscription_thank_you";
    if (link.closest(".site-footer,.ce-footer")) return "footer";
    if (link.closest(".hero,.ce-hero,.podcast-hero")) return "hero";
    return "page";
  }

  function bindPodcastTracking(root) {
    (root || document).querySelectorAll("a[href]").forEach(function (link) {
      var platform = platformForLink(link);
      if (!platform || link.dataset.podcastTrackingBound === "true") return;
      link.dataset.podcastTrackingBound = "true";
      link.addEventListener("click", function () {
        track("podcast_click", {
          podcast_platform: platform,
          link_location: podcastPlacement(link),
          destination_url: link.href
        });
      });
    });
  }

  function ensureThankYouDialog() {
    var dialog = document.getElementById("ce-subscription-thanks");
    if (dialog) return dialog;
    dialog = document.createElement("dialog");
    dialog.id = "ce-subscription-thanks";
    dialog.className = "ce-subscription-thanks";
    dialog.setAttribute("aria-labelledby", "ce-subscription-thanks-title");
    dialog.innerHTML =
      '<div class="ce-subscription-thanks-panel">' +
        '<button class="ce-subscription-thanks-close" type="button" aria-label="Close">&times;</button>' +
        '<img class="ce-subscription-thanks-logo" src="/assets/img/connecting-energy-logo-horizontal.svg" alt="Connecting Energy">' +
        '<p class="ce-subscription-thanks-kicker">You are connected</p>' +
        '<h2 id="ce-subscription-thanks-title" tabindex="-1">Thank you for joining Connecting Energy.</h2>' +
        '<p>Your details are safely registered. One last step: confirm your free newsletter subscription on Substack.</p>' +
        '<a class="ce-subscription-substack" data-substack-confirm target="_blank" rel="noopener">Confirm on Substack <span aria-hidden="true">&rarr;</span></a>' +
        '<p class="ce-subscription-step-note">Substack opens in a new tab. Return here whenever you are ready.</p>' +
        '<div class="ce-subscription-podcast">' +
          '<h3>Follow the podcast</h3>' +
          '<p>Choose your favourite platform.</p>' +
          '<div class="ce-subscription-podcast-links">' +
            '<a class="is-spotify" href="' + PODCAST_LINKS.spotify + '" target="_blank" rel="noopener">Spotify</a>' +
            '<a class="is-apple" href="' + PODCAST_LINKS.apple_podcasts + '" target="_blank" rel="noopener">Apple Podcasts</a>' +
            '<a class="is-youtube" href="' + PODCAST_LINKS.youtube + '" target="_blank" rel="noopener">YouTube</a>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(dialog);
    dialog.querySelector(".ce-subscription-thanks-close").addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("click", function (event) { if (event.target === dialog) dialog.close(); });
    bindPodcastTracking(dialog);
    return dialog;
  }

  function showThankYou(email) {
    var dialog = ensureThankYouDialog();
    dialog.querySelector("[data-substack-confirm]").href = substackSubscribeUrl(email);
    if (!dialog.open) dialog.showModal();
    dialog.querySelector("#ce-subscription-thanks-title").focus();
  }

  function resetProtectedFields(form, pageField, sourceField, sourceValue) {
    var started = form.querySelector("[name=form_started_at]");
    if (started) started.value = String(Date.now());
    if (pageField) pageField.value = window.location.href;
    if (sourceField && sourceValue) sourceField.value = sourceValue;
    if (window.ignisResetTurnstile) window.ignisResetTurnstile(form);
  }

  function bindNewsletterForms() {
    var attribution = new URLSearchParams(window.location.search);
    var allowedSources = ["website", "linkedin", "email", "shared", "brochure"];
    var requestedSource = (attribution.get("source") || attribution.get("utm_source") || "").toLowerCase();

    document.querySelectorAll("[data-community-form],#newsletter-form,[data-newsletter-form]").forEach(function (form) {
      if (form.dataset.signupBound === "true") return;
      form.dataset.signupBound = "true";
      form.dataset.signupPlacement = signupPlacement(form);
      var isSignal = form.classList.contains("signal-signup-form");
      var status = form.querySelector("[data-form-status],.subscribe-status");
      var errorNote = form.querySelector("[data-form-error]");
      var button = form.querySelector("button[type=submit]");
      if (!button) return;
      var originalLabel = button.innerHTML;
      var sourceField = form.querySelector("input[name=source]");
      var pageField = form.querySelector("input[name=page_url]");
      if (!pageField) {
        pageField = document.createElement("input");
        pageField.type = "hidden";
        pageField.name = "page_url";
        form.appendChild(pageField);
      }
      pageField.value = window.location.href;
      var started = form.querySelector("[name=form_started_at]");
      if (!started) {
        started = document.createElement("input");
        started.type = "hidden";
        started.name = "form_started_at";
        form.appendChild(started);
      }
      if (!started.value) started.value = String(Date.now());
      if (sourceField && allowedSources.indexOf(requestedSource) > -1) sourceField.value = requestedSource;

      form.addEventListener("submit", function (event) {
        event.preventDefault();
        if (!form.reportValidity() || button.disabled) return;
        var emailInput = form.querySelector('input[name="email"]');
        var email = String(emailInput && emailInput.value || "").trim().toLowerCase();
        var payload = Object.fromEntries(new FormData(form).entries());
        var hutk = document.cookie.match(/(?:^|; )hubspotutk=([^;]*)/);
        if (hutk && hutk[1]) payload.hutk = decodeURIComponent(hutk[1]);
        if (document.referrer) payload.referrer = document.referrer;
        payload.email = email;
        button.disabled = true;
        button.textContent = "Joining\u2026";
        if (errorNote) { errorNote.hidden = true; errorNote.textContent = ""; }
        if (status) { status.hidden = true; status.classList.remove("error"); }

        var delay = window.ignisFormDelay ? window.ignisFormDelay(form) : Promise.resolve();
        delay.then(function () {
          return fetch(form.action, {
            method: "POST",
            headers: {"Content-Type": "application/json", Accept: "application/json"},
            body: JSON.stringify(payload)
          });
        }).then(function (response) {
          return response.json().catch(function () { return {}; }).then(function (data) {
            if (!response.ok || !data.ok) {
              var error = new Error(formErrorText(data.error, "We could not add you just now."));
              error.status = response.status;
              throw error;
            }
            return data;
          });
        }).then(function () {
          track("newsletter_signup", {
            signup_location: form.dataset.signupPlacement,
            newsletter_platform: "substack",
            subscription_status: "crm_registered_confirmation_required"
          });
          if (isSignal) form.classList.add("is-complete");
          if (status) {
            var label = status.querySelector("span:not(.signal-signup-tick)");
            var message = "You are registered. Please confirm your subscription on Substack.";
            if (label) label.textContent = message;
            else status.textContent = message;
            status.hidden = false;
          }
          form.reset();
          resetProtectedFields(form, pageField, sourceField, allowedSources.indexOf(requestedSource) > -1 ? requestedSource : "");
          button.disabled = false;
          button.innerHTML = originalLabel;
          showThankYou(email);
        }).catch(function (error) {
          var message = formErrorText(error && error.message, "We could not add you just now.");
          if (!/try again|wait a few minutes|security check/i.test(message)) message += " Please try again.";
          if (errorNote) { errorNote.textContent = message; errorNote.hidden = false; }
          else if (status) { status.textContent = message; status.classList.add("error"); status.hidden = false; }
          button.disabled = false;
          button.innerHTML = originalLabel;
          if (window.ignisResetTurnstile) window.ignisResetTurnstile(form);
        });
      });
    });
  }

  bindNewsletterForms();
  bindPodcastTracking(document);
  window.ceSubscriptionJourney = {
    substackSubscribeUrl: substackSubscribeUrl,
    platformForLink: platformForLink,
    podcastLinks: PODCAST_LINKS,
    showThankYou: showThankYou
  };
})();
