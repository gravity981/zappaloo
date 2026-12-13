# ACC – User accounts

[All requirements](README.md) · Architecture and decisions: [sw-architecture.md](../sw-architecture.md), [7.5 Requirements](../sw-architecture.md#75-requirements)

| ID | Requirement | Prio |
|---|---|---|
| ACC-01 | Users get an account by redeeming an invitation or from an admin, and can log in and log out. | Must |
| ACC-02 | ~~Self-registered accounts must verify their email address.~~ (withdrawn: no self-registration, see 7.2) | – |
| ACC-03 | Users with a verified email address can reset a forgotten password by email; no reset email is sent to unverified addresses. | Must |
| ACC-04 | Users have a profile they can view and edit. | Must |
| ACC-05 | Authentication uses server-side sessions with secure session cookies. | Must |
| ACC-06 | Passwords are stored only as hashes produced by a suitable password-hashing algorithm. | Must |
| ACC-07 | A user who already has an account and redeems an invitation keeps that account; no second account is created. | Must |
| ACC-08 | An admin can create user accounts. | Must |
| ACC-09 | Accounts created by redeeming an invitation need no email verification; their email status is `unverified` until the user verifies it from the profile. | Must |
| ACC-10 | An admin can create a one-time password-reset link for a user and hand it over. | Must |
| ACC-11 | Emails are sent through an SMTP provider configured per installation (host, port, credentials, sender address); Infomaniak mail is the first provider. | Must |
| ACC-12 | Users can delete their own account and their own contributions at any time. | Must |
| ACC-13 | Sessions stay valid for a long time (until the user logs out or the platform shuts down), so guests rarely need to sign in again. | Should |
| ACC-14 | The CLI command `create-admin USERNAME` (optionally with `--vip`) creates an admin account and prints a one-time setup link, valid for 24 hours, where the new admin sets the password; this is how the first admin of an installation is created (23.8). | Must |
| ACC-15 | The CLI command `reset-password USERNAME` prints a one-time password-reset link for the user, so an admin who is locked out can get back in (23.8). | Must |
| ACC-16 | Users sign in with their username or with a verified email address; an email address can be verified by one account only, and an unverified address never signs anyone in (decided 2026-11-10). | Must |
| ACC-17 | Every account is `active`, `inactive` or `blocked`; creating an invitation creates an inactive account for the invited person (no username, no password, cannot sign in), which is on the guest list and in the RSVP overview right away; redeeming the invitation activates it (decided 2026-11-12, 7.1.2). | Must |
| ACC-18 | An admin can block and unblock an active account; a blocked account cannot sign in, its sessions and open links end, it gets no new link and no email, and its data stays and keeps counting. | Must |
| ACC-19 | An admin can delete an account together with its RSVP, accompanying persons and invitations. | Must |
| ACC-20 | An account an admin creates stays inactive until its setup link is used; when it gets `vip`, the admin chooses its invited program items in the same form. | Must |
