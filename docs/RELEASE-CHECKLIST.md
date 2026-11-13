# Release checklist — v1.2.0

This checklist separates code validation from production deployment. Completing CI does not mean the site has been deployed or that production configuration is correct.

## 1. Product and content review

- [ ] Populate the real profile, biography, location, statistics, experience, projects, testimonials, articles, and translations through the owner CMS; `data/profile.json` and `data/site.json` are legacy first-boot migration inputs only.
- [ ] Replace placeholder social links and verify every external destination.
- [ ] Verify all public pages: home, work, about, journal, post, contact, privacy, and terms.
- [ ] Review Persian copy, dates, contact details, page titles, descriptions, canonical URLs, and social preview metadata.
- [ ] Confirm that testimonials and project claims are real and approved for publication.
- [ ] Confirm the privacy and terms pages accurately describe the actual operator, retention policy, and hosting setup. Obtain appropriate legal review where required.

## 2. Code and CI gates

- [ ] Review the complete pull-request diff and resolve outstanding review comments.
- [ ] Confirm the final PR head SHA is the SHA tested by CI.
- [ ] Require the Node.js 22 and 24 jobs to complete `npm ci`, `npm run check`, and `npm test` successfully.
- [ ] Run a production build/start smoke test in a staging environment using production-like settings.
- [ ] Verify `/healthz` and `/readyz`, public content APIs, contact form validation, admin login/logout, backup creation, and restore preview.
- [ ] Verify owner-only login (email optional, password required), password change, session listing/revocation, and owner notification delivery; confirm public registration, member login, collaborator management, and legacy editor/member login remain unavailable.
- [ ] Verify English override editing and `/en/…` pages, language switch, locale-aware search, media library preview/selection/usage, rejection of deletion for referenced files, and conditional requests (ETag/304, gzip).
- [ ] Confirm the CI Chromium smoke job passes at 320px, 768px, and 1440px, including public routes, mobile menu/search, English SSR/search, media flows, and axe serious/critical scan.
- [ ] Manually review keyboard navigation, visible focus, reduced-motion behavior, screen-reader flow, Lighthouse performance, and browser console/network errors on desktop and mobile.

## 3. Production configuration

- [ ] Set `NODE_ENV=production` and a valid public `SITE_URL` using the HTTPS origin.
- [ ] Configure a unique, strong `ADMIN_PASSWORD` through the hosting provider's secret manager; never commit it to the repository or expose it in logs.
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
