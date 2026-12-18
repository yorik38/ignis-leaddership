/* Connecting Energy guest form ("Want to appear on the podcast?").
   Posts to /api/guest (from the refresh-phase1 branch). While HUBSPOT_PODCAST_GUEST_FORM_ID
   is unset, the API answers 503 not_configured and the form offers a prefilled email instead. */
(function () {
  "use strict";
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function mailtoFallback(form, note) {
    function get(n) { var f = form.querySelector('[name="' + n + '"]'); return f ? String(f.value || "").trim() : ""; }
    var body = "Name: " + get("name") + "\nEmail: " + get("email") + "\nOrganisation: " + get("organisation") + "\nRole: " + get("role") + "\nLinkedIn: " + get("linkedin") + "\n\nTopic idea:\n" + get("topic");
    var href = "mailto:yorik@connecting-energy.com?subject=" + encodeURIComponent("Connecting Energy podcast: guest idea") + "&body=" + encodeURIComponent(body);
    note.textContent = "";
    note.appendChild(document.createTextNode("The form isn't switched on yet. "));
    var a = el("a", "ce-text-link", "Send it by email instead");
    a.href = href;
    note.appendChild(a);
    note.appendChild(document.createTextNode(" and your answers will be filled in for you."));
    note.hidden = false;
  }
  document.querySelectorAll("[data-guest-form]").forEach(function (form) {
    var button = form.querySelector("button[type=submit]");
    var label = button ? button.textContent : "";
    var status = form.querySelector("[data-form-status]");
    var errorNote = form.querySelector("[data-form-error]");
    var page = form.querySelector("[name=page_url]");
    if (page) page.value = window.location.href;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!form.reportValidity()) return;
      if (errorNote) { errorNote.hidden = true; errorNote.textContent = ""; }
      if (button) { button.disabled = true; button.textContent = "Sending\u2026"; }
      var payload = {};
      new FormData(form).forEach(function (v, k) { payload[k] = v; });
      var hutk = document.cookie.match(/(?:^|; )hubspotutk=([^;]*)/);
      if (hutk) payload.hutk = decodeURIComponent(hutk[1]);
      var token = form.querySelector("[name='cf-turnstile-response']");
      if (token) payload.turnstile_token = token.value;
      var wait = window.ignisFormDelay ? window.ignisFormDelay(form) : Promise.resolve();
      wait.then(function () {
        return fetch(form.getAttribute("action") || "/api/guest", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(payload) });
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (data) { return { status: r.status, data: data }; });
      }).then(function (res) {
        var done = false;
        if (res.status === 200 && res.data && res.data.ok) {
          form.reset();
          form.querySelectorAll("input,textarea,button").forEach(function (n) { n.disabled = true; });
          if (status) { status.hidden = false; if (status.focus) status.focus(); }
          if (typeof window.gtag === "function") window.gtag("event", "generate_lead", { form_id: "podcast_guest" });
          done = true;
        } else if (errorNote && (res.status === 404 || res.status >= 500)) {
          /* Form service not switched on or unavailable: offer email with the answers filled in. */
          mailtoFallback(form, errorNote);
        } else if (errorNote) {
          errorNote.textContent = (res.data && typeof res.data.error === "string" && res.data.error.length < 160 && res.data.error.indexOf("_") === -1) ? res.data.error : "That didn't go through. Please try again in a minute.";
          errorNote.hidden = false;
        }
        if (window.ignisResetTurnstile) window.ignisResetTurnstile(form);
        if (button && !done) { button.disabled = false; button.textContent = label; }
      }).catch(function () {
        if (errorNote) {
          /* No API locally, or the network failed: still give people a way to reach Yorik. */
          mailtoFallback(form, errorNote);
        }
        if (button) { button.disabled = false; button.textContent = label; }
      });
    });
  });
})();
