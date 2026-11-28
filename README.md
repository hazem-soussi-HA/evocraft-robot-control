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

- **Open interactive demo**: no passkey required — visitors can explore the emulation directly.
- **Mobile-style emulation UI**: phone frame, status bar, robot visualization, controls, telemetry.
- **Live mock robot service**: simulated Bluetooth pairing, command dispatch, telemetry updates, and command acknowledgments.
- **Command controls**: forward/backward/left/right/stop, scan, light, beep, home, and console commands.
- **Contact / Collaborate form**: simple mailto-based form for professional inquiries.
- **Protection & attribution**:
  - Visible copyright watermark and ownership notices
  - All Rights Reserved license
  - Lead developer attribution: Hazem Soussi
  - Command allowlist + input validation + rate limiting
  - Basic UI deterrents (context-menu/copy shortcut restrictions)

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