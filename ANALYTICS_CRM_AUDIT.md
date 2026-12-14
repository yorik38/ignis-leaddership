# Connecting Energy analytics and CRM audit

Last reviewed: 14 December 2026

## Outcome

Connecting Energy uses one GA4 property and one HubSpot portal across the main website and the Europe Energy Map. Analytics and HubSpot tracking load only after the visitor accepts non-essential cookies. The consent cookie is shared across `connecting-energy.com` and `app.connecting-energy.com`.

## Confirmed configuration

- GA4 measurement ID: `G-XVS1KT7XS8`
- HubSpot portal: `149324702`
- HubSpot Signal form: `9ee4b5ce-211f-4be1-a8d1-69809052e8b2`, unless overridden by `HUBSPOT_SIGNAL_FORM_ID`
- HubSpot Signal subscription type: `3918046194`, unless overridden by `HUBSPOT_SIGNAL_SUBSCRIPTION_TYPE_ID`
- Main website host: Vercel
- Map application host: Railway
- Newsletter confirmation: Substack

## Measurement coverage

The shared event layer records these consented actions:

- page views, users, sessions, new and returning users through GA4
- first and last campaign parameters, including LinkedIn UTMs
- outbound link clicks
- form starts and submissions
- successful lead generation where the form implementation exposes success
- Vault download intent and completed file link clicks
- content shares
- map area and country selections
- map layer toggles and filter selections
- map exploration and map shares
- navigation from the app to intelligence reports

HubSpot receives consented visitor tracking on both domains. Website forms already submit to HubSpot through server-side endpoints. The map signup keeps its Railway database record and also sends the explicit newsletter signup to the HubSpot Signal form.

## Tag Manager decision

Google Tag Manager is not required for the current setup. GA4 and HubSpot are loaded directly by the consent manager, which is simpler and avoids duplicate page views. If a GTM container is introduced later, migrate the existing GA4 loader into GTM in one release and remove the direct loader at the same time.

## LinkedIn setup

Use UTM parameters on every LinkedIn link. Recommended pattern:

```text
https://connecting-energy.com/{page}?utm_source=linkedin&utm_medium=organic_social&utm_campaign={campaign}&utm_content={post-or-creative}
```

For the map:

```text
https://app.connecting-energy.com/?utm_source=linkedin&utm_medium=organic_social&utm_campaign=europe_energy_map&utm_content={post-or-creative}
```

Use lowercase words separated by underscores. Keep campaign names stable across related posts. Change only `utm_content` when testing different posts or visuals.

The LinkedIn Insight Tag is not installed because no LinkedIn Partner ID is present in the codebase. Add it only if campaign retargeting or LinkedIn conversion reporting is needed, and load it behind the same consent choice.

## GA4 reporting checklist

Create these GA4 custom dimensions after deployment:

- `map_area`
- `country_code`
- `country_name`
- `layer_name`
- `filter_name`
- `item_id`
- `form_name`
- `signup_location`
- `placement`

Mark these as key events:

- `generate_lead`
- `sign_up`
- `newsletter_signup`
- `file_download`
- `vault_download_start`
- `share`

Recommended explorations:

1. LinkedIn campaign to landing page to key event.
2. New versus returning users by hostname.
3. Vault card selections and completed downloads.
4. Map country selections and intelligence report navigation.
5. Form starts versus successful leads by page.

## Validation after deployment

1. Open a private browser window and reject cookies. Confirm no GA4, HubSpot or LinkedIn analytics request is sent.
2. Open another private window and accept cookies. Confirm the GA4 DebugView receives a page view from both domains with the same client identity.
3. Visit a LinkedIn UTM URL and confirm source, medium, campaign and content in GA4 Realtime.
4. Download one Vault item and confirm `vault_download_start` and `file_download` with the item ID.
5. Select Europe, Sweden and a generation layer in the map. Confirm the corresponding map events.
6. Submit a controlled test signup and confirm one HubSpot contact, the correct source fields and one Railway lead record.

## Known account-side checks

- Confirm the GA4 property timezone is Europe/London and data retention is 14 months.
- Confirm internal traffic filtering excludes regular testing addresses only when those addresses are stable.
- Confirm HubSpot reCAPTCHA is disabled on forms submitted through server APIs. Embedded contact forms may retain reCAPTCHA.
- Confirm the Signal form accepts the attribution fields documented by the server code.
- Decide whether to create a LinkedIn Insight Tag and provide its Partner ID.
- Add the GA4 custom dimensions and key events listed above. These are GA4 account settings and cannot be represented only in the website repository.

## Interpreting traffic

Railway request counts are infrastructure usage, not unique visitors. Use GA4 for unique, new and returning users, acquisition and behaviour. Use HubSpot for identified contacts and lifecycle activity. Use Railway only for operational request volume, performance and errors.
