const {protectForm} = require("./_lib/protect");
const {WORK_EMAIL_ERROR, isPersonalEmail} = require("./_lib/work-email");
const {
  clip,
  submitWithFallback,
  contextFor,
  signalConsent,
  buildSignalFields,
  signalFormId,
  SIGNAL_EXTRA_FIELDS
} = require("./_lib/hubspot");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONNECTING_ENERGY_CONSENT = "By signing up, you agree to receive the Connecting Energy newsletter via Substack and occasional emails from Yorik Tisseau. Unsubscribe at any time.";

function isConnectingEnergySite(pageUri) {
  try {
    const page = new URL(pageUri);
    return page.hostname === "connecting-energy.com" || page.hostname === "www.connecting-energy.com";
  } catch (_error) {
    return false;
  }
}

function send(response, status, payload) {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.end(JSON.stringify(payload));
}

module.exports = async function subscribe(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return send(response, 405, {ok: false, error: "method_not_allowed"});
  }

  let body;
  try {
    body = typeof request.body === "string" ? JSON.parse(request.body || "{}") : (request.body || {});
  } catch (_error) {
    return send(response, 400, {ok: false, error: "invalid_json"});
  }

  const gate = await protectForm(request, body, "subscribe");
  if (gate) return send(response, gate.status, gate.payload);

  const fullName = clip(body.name || body.first_name || body.firstname, 160);
  const parts = fullName.split(" ");
  const firstname = parts.shift() || "";
  const lastname = parts.join(" ");
  const email = String(body.email || "").trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    return send(response, 422, {ok: false, error: "Enter a valid email address."});
  }
  const context = contextFor(request, body, "Signal newsletter signup", "https://connecting-energy.com/insights");
  const connectingEnergySignup = isConnectingEnergySite(context.pageUri);
  if (!connectingEnergySignup && isPersonalEmail(email)) {
    return send(response, 422, {ok: false, error: WORK_EMAIL_ERROR});
  }
  if (connectingEnergySignup) context.pageName = "Connecting Energy newsletter signup";
  const fields = buildSignalFields({
    email,
    firstname,
    lastname,
    company: body.company,
    enquiryTopic: body.enquiry_topic || body.topic,
    contentSource: "signal-signup",
    pageUrl: context.pageUri,
    referrer: body.referrer || body.referer,
    utmSource: body.utm_source || body.source
  });

  try {
    await submitWithFallback(signalFormId(), {
      submittedAt: Date.now(),
      fields,
      context,
      legalConsentOptions: {consent: signalConsent(connectingEnergySignup ? CONNECTING_ENERGY_CONSENT : undefined)}
    }, SIGNAL_EXTRA_FIELDS);
    // HubSpot identifies contacts by the normalised email address, so a repeat
    // submission updates the existing CRM contact instead of creating a second
    // subscriber. Substack remains an explicit confirmation step in the UI.
    return send(response, 200, {
      ok: true,
      crmStatus: "registered",
      duplicateHandling: "email",
      newsletterStatus: "confirmation_required"
    });
  } catch (error) {
    if (error && error.emailRejected) {
      const blocked = /\b(BLOCKED_EMAIL|INVALID_DOMAIN)\b/.test(String(error.detail || ""));
      return send(response, 422, {
        ok: false,
        error: blocked
          ? "That email address cannot be used. Try a different one."
          : "Enter a valid email address."
      });
    }
    console.error("HubSpot newsletter submission error", error && error.message, error && error.detail);
    return send(response, 502, {ok: false, error: "We could not add you just now."});
  }
};
