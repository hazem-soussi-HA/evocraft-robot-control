# EvoControl — Secure Robot Command Demo

A modern, security-layered web emulation inspired by the **Evocraft Startup (2021)** internship project: a Flutter mobile application for interfacing with robots via Bluetooth.

**Lead Developer:** Hazem Soussi  
**Status:** Protected portfolio demonstration  
**Live demo:** intended for GitHub Pages deployment

## Project Origin

This project is a modernized portfolio demonstration based on the archived Evocraft internship work:

| Date | Task |
|---|---|
| 19/07 | Study and design of the mobile application (Evoapp) |
| 09/08 | Development environment preparation |
| 16/08 | Mobile application development |
| 06/09 – 17/09 | Bug fixes, testing, and validation |

Original concept: **Developed a Flutter mobile application to interface with robots via Bluetooth, enhancing control capabilities and user experience.**

## What This Demo Includes

- **Mobile-style emulation UI**: phone frame, status bar, robot visualization, controls, telemetry.
- **Live mock robot service**: simulated Bluetooth pairing, command dispatch, telemetry updates, and command acknowledgments.
- **Command controls**: forward/backward/left/right/stop, scan, light, beep, home, and console commands.
- **Request-based access flow**:
  - Visitors submit an access request (name, username/profile, email, message)
  - The app automatically generates a personal passkey and its SHA-256 hash
  - The request opens a prefilled GitHub Issue for Hazem to review
  - Hazem approves by adding the hash to `ALLOWED_PASSKEY_HASHES` and redeploying
  - The passkey remains inactive until Hazem activates it
  - Copy button for generated passkey
  - Optional owner notification on successful unlock via ntfy.sh
- **Security layers (demo)**:
  - Request-access gate + personal passkey verification
  - Session token with expiry (sessionStorage)
  - Simulated secure pairing checks (identity, session, encrypted channel, command integrity)
  - Command allowlist + input validation
  - Command rate limiting
  - Mock command integrity checksum
  - Basic UI deterrents (context-menu/copy shortcut restrictions)
  - Visible copyright watermark and ownership notices

## Access Management

- Owner/dev passkey hash is stored in `ALLOWED_PASSKEY_HASHES` in `app.js`.
- Access requests generate a passkey + SHA-256 hash automatically and include them in a GitHub Issue.
- To approve a request, copy the hash from the issue into `ALLOWED_PASSKEY_HASHES` in `app.js`, commit, push, and send the passkey to the requester.
- Manual hash generation (if needed):

```bash
python3 - <<'PY'
import hashlib
print(hashlib.sha256("YOUR_PASSKEY_HERE".encode()).hexdigest())
PY
```

## Notifications

- Set `NOTIFY_URL` in `app.js` to your ntfy topic, e.g. `https://ntfy.sh/<your-private-topic>`.
- Subscribe on your phone/desktop: https://ntfy.sh
- When a passkey is used successfully, the demo sends a notification (hash prefix + timestamp, no passkey).

## Important Security Note

This repository may be publicly visible, but **visibility does not grant reuse rights**. 

Client-side access controls in a static web app are **deterrents**, not absolute security. Determined users can inspect public front-end code. For strong protection of proprietary logic or sensitive services, use server-side authentication, private APIs, and private repositories.

## Local Preview

```bash
cd evocraft-robot-control
python3 -m http.server 8081
```

Open `http://localhost:8081`.

## Deploy

A GitHub Actions workflow is included at `.github/workflows/deploy-pages.yml` for GitHub Pages deployment.

## Copyright

© 2026 Hazem Soussi. All rights reserved.  
See [LICENSE](./LICENSE). Unauthorized copying, redistribution, modification, or commercial/non-commercial reuse is prohibited without explicit written permission from Hazem Soussi.