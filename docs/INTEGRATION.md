# Integration

## Live today

Open About → Integration to see three demo reports on the SIIM FHIR R5 server. When a report is missing, the Worker writes the preliminary and final versions under one ID, then reads both from `_history`. The page shows the version IDs, server timestamps, study links, and the computed edits. The Worker caches live results for ten minutes. If FHIR is unavailable, the page shows a bundled copy.

## Adapters

- **FHIR** pairs a final DiagnosticReport with its preceding preliminary version. It reads plain-text attachments or the conclusion.
- **HL7 v2** pairs ORU^R01 reports by patient and order, using the preliminary or final status in OBR-25 and report text in OBX. The repo includes a synthetic message pair.
- **IHE IID and DICOMweb** build a study or patient launch URL and a rendered-frame URL. The demo shows an IID example and the DICOMweb URLs. The image server requires its own access credentials.

## At a hospital

Provide a report finalization feed with stable patient and order IDs, access to the preliminary report, and a viewer launch URL. The feed could send HL7 v2 ORU messages or use FHIR DiagnosticReport with a Subscription. To link a key image, provide the study, series, and instance UIDs, the frame number, and a DICOMweb endpoint.

The demo reads and writes FHIR over HTTP. The ORU parser and viewer URL builders are reusable code. A hospital interface and FHIR subscription receiver would need to be connected separately.

## Single sign-on (OpenID Connect)

Register an OIDC client for Authorization Code with S256 PKCE. Register the HTTPS callback on your Debrief host, such as `https://debrief.example.org/api/sso/callback`.

| Worker setting | Value |
| --- | --- |
| `OIDC_ISSUER` | Exact issuer from the provider's discovery document. Leave unset to disable SSO. |
| `OIDC_CLIENT_ID` | Registered application client ID. |
| `OIDC_CLIENT_SECRET` | Client secret stored as a Worker secret. Leave unset for a public client. |
| `OIDC_REDIRECT_URI` | Registered HTTPS callback URL. |
| `SSO_COOKIE_SECRET` | Independent, high-entropy Worker secret. Generate one with `openssl rand -hex 32`. |

| Provider | Issuer format |
| --- | --- |
| [Okta](https://developer.okta.com/docs/concepts/auth-servers/) | `https://<okta-domain>` or `https://<okta-domain>/oauth2/<server-id>` |
| [Microsoft Entra ID](https://learn.microsoft.com/en-us/entra/identity-platform/v2-protocols-oidc) | `https://login.microsoftonline.com/<directory-tenant-id>/v2.0` |
| [Duo Single Sign-On](https://duo.com/docs/sso-oidc-generic) | `https://<sso-host>.sso.duosecurity.com/oidc/<application-id>` |
| [Auth0](https://auth0.com/docs/secure/call-apis-on-users-behalf/xaa/test-xaa-flow) | `https://<tenant-domain>/` including the trailing slash |

Start sign-in at `/api/sso/login`. The session lasts 12 hours. `/api/sso/logout` clears the Debrief session locally. Existing app routes remain public. Tests use a mock provider. Live hospital IdP validation is pending.

## AI model (OpenAI-compatible)

Drafting uses Anthropic's API in the demo. Set `LLM_BASE_URL` (for example `https://llm.hospital.local/v1`), `LLM_MODEL`, and optionally `LLM_API_KEY`, and the Worker sends the same prompt to `{LLM_BASE_URL}/chat/completions` with a strict JSON schema instead. That is the format on-premises servers such as vLLM, Ollama and Text Generation Inference accept, as do most hosted and private-cloud APIs. Tested with a mock server in `app/tests/draft.test.mjs`; not yet run against a hospital deployment.
