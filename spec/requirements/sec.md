# SEC – Security and privacy

[All requirements](README.md) · Architecture and decisions: [sw-architecture.md](../sw-architecture.md), [24.1 Requirements](../sw-architecture.md#241-requirements)

| ID | Requirement | Prio |
|---|---|---|
| SEC-01 | State-changing requests that rely on cookie authentication are protected against CSRF. | Must |
| SEC-02 | Login, password reset, invitation redemption and contribution upload are rate-limited. | Must |
| SEC-03 | All API inputs are validated on the server against a schema; invalid input is rejected. | Must |
| SEC-04 | Only personal data needed for operation is stored (Swiss FADP / revDSG). | Must |
| SEC-05 | Markdown content is sanitised before rendering; raw HTML and scripts are not executed. | Must |
| SEC-06 | An admin can export all contributions with their metadata (e.g. as a ZIP archive). | Must |
| SEC-07 | An admin can set a shutdown date; the platform then emails all users that the content is available until that date. | Must |
| SEC-08 | On the shutdown date, all personal data (accounts, profile photos and greetings, accompanying persons, RSVPs, seating plan, contributions, minigame results, treasure hunt finds, audit logs) is deleted automatically. | Must |
| SEC-09 | A privacy notice is reachable from every page, also without sign-in. | Must |
| SEC-10 | The whole site is excluded from search engine indexing (`robots.txt` disallowing all, and an `X-Robots-Tag: noindex` header on every response). | Must |
| SEC-11 | Allergies and dietary requirements, and the RSVP's "Anmerkungen" (RSVP-20, added 2026-11-18), are visible only to admins (not to staff or other guests), are named in the privacy notice, and are deleted at shutdown. | Must |
| SEC-12 | Setting a password with a one-time link (the admin's reset link ACC-10, the CLI's ACC-15, the emailed link ACC-03, a setup link ACC-20) clears the account's login lockout of SEC-02, so the guest can log in with the new password at once; the lockout per IP address stays (added 2026-12-11, epic 7.2, decision 3). | Must |
