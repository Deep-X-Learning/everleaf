# Changelog

## 0.1.1

- Default to English and retain the language switch on authentication pages.
- Document public Cloudflare Tunnel and Caddy deployments alongside private access.
- Use port `18473` for new installations. Existing instances keep their configured ports. Keep reverse proxy and tunnel settings consistent with the actual instance.
- Add a locked build for chat dependencies, regression tests for AI and PDF navigation, and a temporary Linux installation test covering browser sign-in, compilation and collaboration.

The installer creates a new instance. Back up an existing site before changing it. See [operations](docs/operations.md).

## 0.1.0

- Initial public source distribution, deployment scripts and self-hosting guides.
