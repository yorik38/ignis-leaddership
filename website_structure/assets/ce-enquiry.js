/* Connecting Energy enquiry form on /contact#enquire.
   Posts to /api/enquiry, which uses the published contact form. If that post
   fails, the form offers a prefilled email to yorik@connecting-energy.com. */
(function () {
  "use strict";
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function mailtoFallback(form, note) {
    function get(n) {
      var f = form.querySelector('[name="' + n + '"]');
      if (!f) return "";
      if (f.tagName === "SELECT") {
        var opt = f.options[f.selectedIndex];
        return opt ? String(opt.text || f.value || "").trim() : "";
      }
      return String(f.value || "").trim();
    }
    var body = "Name: " + get("name") + "\nEmail: " + get("email") + "\nOrganisation: " + get("organisation") + "\nTopic: " + get("topic") + "\n\nMessage:\n" + get("message");
    var href = "mailto:yorik@connecting-energy.com?subject=" + encodeURIComponent("Connecting Energy enquiry") + "&body=" + encodeURIComponent(body);
    note.textContent = "";
    note.appendChild(document.createTextNode("The form isn't switched on just now. "));
    var a = el("a", "ce-text-link", "Send it by email instead");
    a.href = href;
    note.appendChild(a);
    note.appendChild(document.createTextNode(" and your answers will be filled in for you."));
    note.hidden = false;
  }
  document.querySelectorAll("[data-enquiry-form]").forEach(function (form) {
    var button = form.querySelector("button[type=submit]");
    var label = button ? button.textContent : "";
    var status = document.querySelector("[data-enquiry-thanks]");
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
        return fetch(form.getAttribute("action") || "/api/enquiry", {
          method: "POST",
          headers: {"Content-Type": "application/json", Accept: "application/json"},
          body: JSON.stringify(payload)
        });
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (data) { return {status: r.status, data: data}; });
      }).then(function (res) {
        var done = false;
        if (res.status === 200 && res.data && res.data.ok) {
          form.hidden = true;
          var promise = document.querySelector("[data-enquiry-promise]");
          if (promise) promise.hidden = true;
          if (status) {
            status.hidden = false;
            if (status.focus) status.focus();
            if (status.scrollIntoView) status.scrollIntoView({behavior: "smooth", block: "start"});
          }
          if (typeof window.gtag === "function") window.gtag("event", "generate_lead", {form_id: "ce_enquiry"});
          done = true;
        } else if (errorNote && (res.status === 404 || res.status >= 500 || (res.data && res.data.error === "not_configured"))) {
          mailtoFallback(form, errorNote);
        } else if (errorNote) {
          errorNote.textContent = (res.data && typeof res.data.error === "string" && res.data.error.length < 160 && res.data.error.indexOf("_") === -1)
            ? res.data.error
            : "That didn't go through. Please try again in a minute.";
          errorNote.hidden = false;
        }
        if (window.ignisResetTurnstile) window.ignisResetTurnstile(form);
        if (button && !done) { button.disabled = false; button.textContent = label; }
      }).catch(function () {
        if (errorNote) mailtoFallback(form, errorNote);
        if (button) { button.disabled = false; button.textContent = label; }
      });
    });
  });
})();
