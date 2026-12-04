# DEVIGUARD Technologies Ltd

**Every Device. One Identity. Greater Protection.**

Deviguard is a Rwanda-first concept for electronic device identity, ownership verification, and protection. This repository currently contains an early **frontend sample**: a polished public device-check landing page built to evolve into a product backed by a Python FastAPI service.

> **Prototype notice:** Device checks on this sample do not contact a registry. No real device status is returned, and a clean result must never be treated as proof of ownership or legitimacy.

## Frontend sample

The first slice focuses on the public-facing device verification experience:

- Responsive landing page for consumers and potential partners.
- Device identifier input with format checks and a clear demo-only response.
- Product explanation that avoids suggesting the service can live-track devices.
- A FastAPI-ready API boundary for a future device-check endpoint.

Registration, ownership transfers, theft reports, business dashboards, and authority workflows are intentionally not implemented yet.

## Run locally

Requirements: Node.js 20.19+ (or 22.12+) and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To create a production build:

```bash
npm run build
npm run preview
```

## Technology

- React 19 with TypeScript
- Vite 8
- Lucide icons
- Custom responsive CSS

## FastAPI integration boundary

Set `VITE_API_BASE_URL` to the FastAPI origin when a backend is available. The frontend service module is the intended integration point; it is deliberately not called by the demo-only checker yet.

The proposed first endpoint is `POST /api/v1/devices/check`, with a JSON request such as:

```json
{ "identifier": "device IMEI or serial number" }
```

The final request and response schema should be agreed with the backend before enabling live lookups. A public response should reveal only the minimum device status needed for a safe check—never an owner's phone number, address, or sensitive case details. Use server-side validation, rate limiting, access controls for non-public operations, and applicable Rwanda data-protection requirements.

## Product principles

- Device identifiers establish a reference for a device; they do not enable live location by themselves.
- Basic status checks should not disclose the registered owner's identity.
- A “no active report” result is not proof of ownership or a guarantee that a device is legitimate.
- Theft reports need verification and dispute handling before being represented as confirmed.
- Government, retailer, telecom, and law-enforcement participation are future partnership goals, not existing commitments.

## Suggested build sequence

1. Validate the public-check journey and visual direction with this frontend sample.
2. Agree on API schemas and implement account, device registration, and safe public checks in FastAPI.
3. Add verified theft reporting, ownership transfers, and case management.
4. Explore retailer and institutional tools after validating demand and compliance requirements.

## Project structure

```text
src/
  components/       Reusable interface elements
  lib/              Backend integration boundary
  App.tsx           Sample landing page
  main.tsx          React entry point
  styles.css        Design system and responsive styling
```
