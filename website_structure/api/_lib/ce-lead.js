
const CE_LEAD_SOURCES = new Set([
  "vault_download",
  "map_launch",
  "enquiry_speaking",
  "enquiry_advisory",
  "enquiry_board",
  "enquiry_international",
  "enquiry_sponsorship",
  "enquiry_other",
  "podcast_guest"
]);

function knownLeadSource(value) {
  return CE_LEAD_SOURCES.has(String(value || "").trim());
}

function splitMulti(value) {
  return String(value || "")
    .split(/[;,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function mergeLeadSources(existing, next) {
  const out = [];
  for (const value of [...splitMulti(existing), ...splitMulti(next)]) {
    if (knownLeadSource(value) && !out.includes(value)) out.push(value);
  }
  return out.join(";");
}

function mergeVaultCards(existing, slug) {
  const next = String(slug || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "");
  const out = splitMulti(existing);
  if (next && !out.includes(next)) out.push(next);
  return out.join(";");
}

function firstLeadSource(existing, next) {
  const current = splitMulti(existing).find((value) => knownLeadSource(value));
  if (current) return current;
  return knownLeadSource(next) ? String(next).trim() : "";
}

function privateAppToken() {
  return String(process.env.HUBSPOT_PRIVATE_APP_TOKEN || process.env.HUBSPOT_ACCESS_TOKEN || "").trim();
}

function crmBase() {
  return String(process.env.HUBSPOT_CRM_BASE_URL || "https://api-eu1.hubapi.com").trim().replace(/\/$/, "");
}

async function fetchContactByEmail(email) {
  const token = privateAppToken();
  if (!token) return null;
  const url = `${crmBase()}/crm/v3/objects/contacts/${encodeURIComponent(email)}?idProperty=email&properties=ce_lead_source,ce_lead_sources,ce_vault_cards,email`;
  const response = await fetch(url, {headers: {Authorization: `Bearer ${token}`}});
  if (response.status === 404) return {id: null, properties: {}};
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 1000);
    console.error("HubSpot contact lookup failed", response.status, detail);
    return null;
  }
  return response.json();
}

async function updateContactProperties(contactId, properties) {
  const token = privateAppToken();
  if (!token || !contactId) return false;
  const response = await fetch(`${crmBase()}/crm/v3/objects/contacts/${encodeURIComponent(contactId)}`, {
    method: "PATCH",
    headers: {Authorization: `Bearer ${token}`, "Content-Type": "application/json"},
    body: JSON.stringify({properties})
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 1000);
    console.error("HubSpot contact update failed", response.status, detail);
    return false;
  }
  return true;
}

// After a form submit, keep every source and vault card slug already on the
// contact. Needs a private app token with contacts read and write. When the
// token is unset, the form payload carries only this submission's values.
async function mergeLeadTags({email, leadSource, card}) {
  const contact = await fetchContactByEmail(email);
  if (!contact || !contact.id) return false;
  const props = contact.properties || {};
  const properties = {
    ce_lead_source: firstLeadSource(props.ce_lead_source, leadSource),
    ce_lead_sources: mergeLeadSources(props.ce_lead_sources, leadSource)
  };
  if (card || props.ce_vault_cards) {
    properties.ce_vault_cards = mergeVaultCards(props.ce_vault_cards, card);
  }
  return updateContactProperties(contact.id, properties);
}

module.exports = {
  CE_LEAD_SOURCES,
  knownLeadSource,
  splitMulti,
  mergeLeadSources,
  mergeVaultCards,
  firstLeadSource,
  privateAppToken,
  fetchContactByEmail,
  updateContactProperties,
  mergeLeadTags
};
