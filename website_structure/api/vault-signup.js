// Shared Connecting Energy capture for vault downloads and the map launch.
// A Vault email records access but does not subscribe the contact to Signal.
// A map-launch signup retains the explicit Signal subscription flow. Tags the contact with ce_lead_source
// (first source only, when a private app token can read the contact) and
// ce_lead_sources (every source). Vault submissions also record the card slug
// in ce_vault_cards. No new HubSpot form or required Vercel env var.
const {protectForm} = require("./_lib/protect");
const {
  clip,
  submitWithFallback,
  contextFor,
  signalConsent,
  signalFormId,
  SIGNAL_EXTRA_FIELDS
} = require("./_lib/hubspot");
const {
  knownLeadSource,
  mergeLeadTags,
  privateAppToken
} = require("./_lib/ce-lead");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SIGNUP_SOURCES = new Set(["vault_download", "map_launch"]);
const CONNECTING_ENERGY_CONSENT = "By signing up, you agree to receive the Connecting Energy newsletter via Substack and occasional emails from Yorik Tisseau. Unsubscribe at any time.";

function send(response, status, payload) {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.end(JSON.stringify(payload));
}

function normaliseSource(value) {
  const key = String(value || "").trim();
  if (SIGNUP_SOURCES.has(key) && knownLeadSource(key)) return key;
  return "";
}

function normaliseCard(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 80);
}

function buildVaultSignupFields({email, leadSource, card}) {
  const fields = [
    {name: "email", value: email},
    {name: "ce_lead_source", value: leadSource},
    {name: "ce_lead_sources", value: leadSource},
    {name: "acquisition_source", value: leadSource}
  ];
  if (card) fields.push({name: "ce_vault_cards", value: card});
  return fields;
}

function pageNameFor(leadSource) {
  return leadSource === "map_launch"
    ? "Connecting Energy map launch signup"
    : "Connecting Energy vault download";
}

function fallbackUrlFor(leadSource, card) {
  if (leadSource === "map_launch") return "https://connecting-energy.com/map";
  if (card) return `https://connecting-energy.com/vault#${card}`;
  return "https://connecting-energy.com/vault";
}

module.exports = async function vaultSignup(request, response) {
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

  const gate = await protectForm(request, body, "vault-signup");
  if (gate) return send(response, gate.status, gate.payload);

  const email = String(body.email || "").trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    return send(response, 422, {ok: false, error: "Enter a valid email address."});
  }

  const leadSource = normaliseSource(body.source || body.lead_source);
  if (!leadSource) {
    return send(response, 422, {ok: false, error: "Choose a signup source."});
  }

  const card = leadSource === "vault_download" ? normaliseCard(body.card || body.card_slug) : "";
  const context = contextFor(
    request,
    body,
    pageNameFor(leadSource),
    fallbackUrlFor(leadSource, card)
  );

  try {
    const payload = {
      submittedAt: Date.now(),
      fields: buildVaultSignupFields({email, leadSource, card}),
      context
    };
    if (leadSource === "map_launch") {
      payload.legalConsentOptions = {consent: signalConsent(CONNECTING_ENERGY_CONSENT)};
    }
    const vaultFormId = String(process.env.HUBSPOT_VAULT_FORM_ID || process.env.HUBSPOT_RESOURCE_DOWNLOAD_FORM_ID || "").trim();
    await submitWithFallback(leadSource === "vault_download" && vaultFormId ? vaultFormId : signalFormId(), payload, SIGNAL_EXTRA_FIELDS);
    if (privateAppToken()) {
      try {
        await mergeLeadTags({email, leadSource, card});
      } catch (mergeError) {
        console.error("Could not merge CE lead tags", mergeError && mergeError.message);
      }
    }
    return send(response, 200, {
      ok: true,
      source: leadSource,
      card: card || undefined,
      crmStatus: "registered",
      duplicateHandling: "email",
      newsletterStatus: leadSource === "map_launch" ? "confirmation_required" : "not_subscribed"
    });
  } catch (error) {
    if (error && error.emailRejected) {
      return send(response, 422, {ok: false, error: "That email address cannot be used. Try a different one."});
    }
    console.error("HubSpot vault signup error", error && error.message, error && error.detail);
    return send(response, 502, {ok: false, error: "We could not send that just now."});
  }
};

module.exports.buildVaultSignupFields = buildVaultSignupFields;
module.exports.normaliseSource = normaliseSource;
module.exports.normaliseCard = normaliseCard;
module.exports.SIGNUP_SOURCES = SIGNUP_SOURCES;
