# Release checklist — v1.2.0

This checklist separates code validation from production deployment. Completing CI does not mean the site has been deployed or that production configuration is correct.

## 1. Product and content review

- [ ] Replace the sample identity, biography, location, statistics, experience, projects, testimonials, and article content in `data/profile.json` and `data/site.json`.
- [ ] Replace placeholder social links and verify every external destination.
- [ ] Verify all public pages: home, work, about, journal, post, contact, privacy, and terms.
- [ ] Review Persian copy, dates, contact details, page titles, descriptions, canonical URLs, and social preview metadata.
- [ ] Confirm that testimonials and project claims are real and approved for publication.
- [ ] Confirm the privacy and terms pages accurately describe the actual operator, retention policy, and hosting setup. Obtain appropriate legal review where required.

## 2. Code and CI gates

- [ ] Review the complete pull-request diff and resolve outstanding review comments.
- [ ] Confirm the final PR head SHA is the SHA tested by CI.
- [ ] Require the Node.js 22 and 24 jobs to complete `npm ci`, `npm audit --audit-level=moderate`, `npm run check`, and `npm test` successfully.
- [ ] Run a production build/start smoke test in a staging environment using production-like settings.
- [ ] Verify `/healthz` and `/readyz`, public content APIs, contact form validation, admin login/logout, backup creation, and restore preview.
- [ ] Verify member registration/login, role restrictions (editor vs admin), user disable/delete, and notification delivery.
- [ ] Verify `/en/…` pages, language switch, search, profile image upload, and conditional requests (ETag/304, gzip).
- [ ] Check responsive layouts, keyboard navigation, visible focus, reduced-motion behavior, and browser console/network errors on desktop and mobile.

## 3. Production configuration

- [ ] Set `NODE_ENV=production` and a valid public `SITE_URL` using the HTTPS origin (origin only; no path/query/fragment).
- [ ] Set a real `ADMIN_EMAIL` and `MESSAGE_RETENTION_DAYS`; production startup fails if either is omitted.
- [ ] Keep `ALLOW_REGISTRATION=false` unless public account creation is an explicit product requirement; enabling it is an opt-in.
- [ ] Configure a unique, strong `ADMIN_PASSWORD` through the hosting provider's secret manager; never commit it to the repository or expose it in logs. Production startup fails if it is missing.
- [ ] Ensure HTTPS is active before enabling production admin access.
- [ ] Configure `TRUST_PROXY`, `TRUST_PROXY_ADDRESSES`, and `TRUST_PROXY_HOPS` only when the hosting topology requires a trusted reverse proxy. Keep proxy trust disabled otherwise.
- [ ] Mount a persistent, private volume for the complete `data/` directory, including sessions, messages, audit/application logs, and both backup directories.
- [ ] Restrict access to the volume and verify file permissions. Do not serve, commit, or publicly expose runtime data.
- [ ] Confirm that the selected hosting plan supports the application's single-process/file-store assumptions. Use shared storage or a database before running multiple independent replicas.

## 4. Backup, deploy, and verify

- [ ] Create and verify an off-host backup of required production data before deployment.
- [ ] Record the currently deployed commit and a tested rollback target.
- [ ] Deploy the reviewed release candidate only after explicit release approval.
- [ ] Verify health/readiness, HTTPS, canonical URLs, static assets, PWA behavior, contact delivery/storage, and admin authentication after deployment.
- [ ] Confirm that admin pages and admin APIs are not cached by the browser, CDN, or service worker.
- [ ] Review operational and audit logs for startup errors, failed writes, unexpected authentication failures, or sensitive-data leakage.
- [ ] Verify that a backup can be restored in a controlled staging environment.

## 5. Release record and rollback

- [ ] Merge the approved PR using the repository's agreed merge policy.
- [ ] Create the `v1.2.0` release tag from the exact reviewed commit only after all release gates pass.
- [ ] Record the deployed commit SHA, deployment time, environment, and smoke-test results.
- [ ] If verification fails, roll back to the recorded commit and restore data only from a verified backup when necessary.
- [ ] Re-run health checks and confirm the site is stable after rollback.

## Current status

The v1.2.0 code and documentation are prepared on the feature branch. CI success is evidence for the tested commit only. Production content review, hosting secrets, persistent-volume verification, deployment smoke tests, merge, tagging, and live deployment remain separate release gates. No production deployment is implied by this checklist.
