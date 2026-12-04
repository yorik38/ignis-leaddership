// Work with me / contact enquiry. Posts to the published contact form already
// on the site. Maps the topic to ce_lead_source / ce_lead_sources (enquiry_*).
// If HubSpot rejects the post (for example if that form still has reCAPTCHA),
// the client offers a prefilled email, as the podcast guest form does.
const {protectForm} = require("./_lib/protect");
const {clip, submitWithFallback, contextFor} = require("./_lib/hubspot");
const {knownLeadSource, mergeLeadTags, privateAppToken} = require("./_lib/ce-lead");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_CONTACT_FORM_ID = "3c83d1fd-334f-4bf6-9068-47e7f2044ad8";
const CONSENT_TEXT = "I agree to Ignis Leadership storing these details so Yorik can reply to this enquiry.";

const ENQUIRY_TOPICS = {
  speaking: "enquiry_speaking",
  advisory: "enquiry_advisory",
  board: "enquiry_board",
  international: "enquiry_international",
  sponsorship: "enquiry_sponsorship",
  other: "enquiry_other"
};

const TOPIC_LABELS = {
  speaking: "Speaking",
  advisory: "Advisory work",
  board: "Board advisor",
  international: "International transition advisory",
  sponsorship: "Sponsorship",
  other: "Something else"
};

function contactFormId() {
  return String(process.env.HUBSPOT_CONTACT_FORM_ID || DEFAULT_CONTACT_FORM_ID).trim() || DEFAULT_CONTACT_FORM_ID;
}

function send(response, status, payload) {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.end(JSON.stringify(payload));
}

function normaliseTopic(value) {
  const key = String(value || "").trim();
  return ENQUIRY_TOPICS[key] ? key : "";
}

function enquiryMessage({topic, message, organisation}) {
  const label = TOPIC_LABELS[topic] || topic;
  const lines = [`Topic: ${label}`];
  if (organisation) lines.push(`Organisation: ${organisation}`);
  if (message) lines.push("", message);
  return lines.join("\n");
}

function buildEnquiryFields({firstname, lastname, email, organisation, topic, message}) {
  const leadSource = ENQUIRY_TOPICS[topic];
  const fields = [
    {name: "email", value: email},
    {name: "firstname", value: firstname}
  ];
  if (lastname) fields.push({name: "lastname", value: lastname});
  if (organisation) fields.push({name: "company", value: organisation});
  const text = enquiryMessage({topic, message, organisation});
  fields.push({name: "message", value: text});
  fields.push({name: "website_enquiry_message", value: text});
  if (knownLeadSource(leadSource)) {
    fields.push({name: "ce_lead_source", value: leadSource});
    fields.push({name: "ce_lead_sources", value: leadSource});
    fields.push({name: "acquisition_source", value: leadSource});
  }
  return fields;
}

module.exports = async function enquiry(request, response) {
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

  const gate = await protectForm(request, body, "enquiry");
  if (gate) return send(response, gate.status, gate.payload);

  const fullName = clip(body.name || body.fullname || body.full_name, 160);
  const email = String(body.email || "").trim().toLowerCase();
  const organisation = clip(body.organisation || body.company, 200);
  const topic = normaliseTopic(body.topic);
  const message = String(body.message || "").trim().replace(/\r\n?/g, "\n").slice(0, 4000);

  if (!fullName) return send(response, 422, {ok: false, error: "Please add your name."});
  if (!EMAIL_PATTERN.test(email)) return send(response, 422, {ok: false, error: "Enter a valid email address."});
  if (!topic) return send(response, 422, {ok: false, error: "Please choose what you would like to talk about."});

  const parts = fullName.split(" ").filter(Boolean);
  const firstname = parts.shift() || "";
  const lastname = parts.join(" ");
  const formId = contactFormId();
  const context = contextFor(
    request,
    body,
    "Connecting Energy enquiry",
    "https://www.ignisleadership.com/contact#enquire"
  );

  try {
    await submitWithFallback(formId, {
      submittedAt: Date.now(),
      fields: buildEnquiryFields({firstname, lastname, email, organisation, topic, message}),
      context,
      legalConsentOptions: {consent: {consentToProcess: true, text: CONSENT_TEXT}}
    });
    if (privateAppToken()) {
      try {
        await mergeLeadTags({email, leadSource: ENQUIRY_TOPICS[topic]});
      } catch (mergeError) {
        console.error("Could not merge CE lead tags", mergeError && mergeError.message);
      }
    }
    return send(response, 200, {ok: true, source: ENQUIRY_TOPICS[topic]});
  } catch (error) {
    if (error && error.emailRejected) {
      return send(response, 422, {ok: false, error: "That email address cannot be used. Try a different one."});
    }
    console.error("HubSpot enquiry submission error", error && error.message, error && error.detail);
    return send(response, 502, {ok: false, error: "not_configured"});
  }
};

module.exports.buildEnquiryFields = buildEnquiryFields;
module.exports.normaliseTopic = normaliseTopic;
module.exports.ENQUIRY_TOPICS = ENQUIRY_TOPICS;
module.exports.TOPIC_LABELS = TOPIC_LABELS;
module.exports.DEFAULT_CONTACT_FORM_ID = DEFAULT_CONTACT_FORM_ID;
