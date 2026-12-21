# Security

**English** · [简体中文](SECURITY.zh-CN.md)

## Trust boundary

Everleaf is intended for trusted collaborators. Administrator projects compile as the service user. Member workers run in bubblewrap. Use a dedicated Linux account on a separate host or virtual machine. Keep personal SSH keys, unrelated documents and credentials for other services out of the account. Stop installation if the isolation test fails. Only compile projects from trusted sources.

## Operating a site

- Expose the HTTPS proxy only. Bind the application to loopback. Review membership, edit permissions and link sharing regularly. Viewer links can expose source files.
- Use dedicated, narrowly scoped credentials for external integrations. Obtain permission before sending manuscript content to an AI provider. Set spending controls with the provider.
- Restrict access to the installation directory and backups. Keep both out of Git. If a credential leaks, revoke it with the provider, check access logs and replace the credential.

## Reporting a vulnerability

Use the repository’s private vulnerability reporting option under Security if available, or contact the maintainers privately. Include the affected revision and a minimal reproduction with synthetic data. Keep credentials, paper content, raw logs and sensitive reproduction details out of public issues.
