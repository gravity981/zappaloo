# INV – VIP invitations

[All requirements](README.md) · Architecture and decisions: [sw-architecture.md](../sw-architecture.md), [9.7 Requirements](../sw-architecture.md#97-requirements)

| ID | Requirement | Prio |
|---|---|---|
| INV-01 | An admin can create a personal invitation per guest, each with a unique, randomly generated token usable as code or link. | Must |
| INV-02 | Only a hash of the invitation token is stored; plain-text tokens are never persisted. | Must |
| INV-03 | An invitation code can be redeemed exactly once. | Must |
| INV-04 | An invitation code can have an expiry date after which it cannot be redeemed. | Must |
| INV-05 | An admin can revoke a code, and can replace/regenerate it; the replaced code becomes invalid. | Must |
| INV-06 | Each invitation code has exactly one of the statuses `active`, `redeemed`, `expired`, `revoked`, `replaced`. | Must |
| INV-07 | A code can be redeemed either during registration of a new account or by an already signed-in user without `vip`, who then gets `vip`. | Must |
| INV-08 | Assigning VIP and marking the code as redeemed happen atomically in one database transaction; concurrent redemption of the same code by several users is impossible. | Must |
| INV-09 | Once granted, VIP status is independent of the code: later expiry, revocation or replacement of the code does not remove it. | Must |
| INV-10 | A redeemed code stays permanently recorded as redeemed and cannot be reused. | Must |
| INV-11 | An admin can give `vip` directly to a user without a code; the action is audit-logged, the assignment method (`invitation_code` / `admin_promotion`) is recorded, and no code is created or consumed. | Must |
| INV-12 | Code redemption attempts are rate-limited and validated on the server; uniqueness is enforced by database constraints. | Must |
| INV-13 | ~~A valid personal VIP invitation can be redeemed even when `visitorSelfRegistration` is disabled.~~ (withdrawn: no self-registration setting, see 7.2) | – |
| INV-14 | When invitations are created or regenerated, the admin can export them for printing (code plus QR code with the personal invitation link); the plain token is not available afterwards. | Must |
| INV-15 | ~~A signed-in VIP can request an invitation for another person (name, email address, optional message); the request records which VIP made it, and users without the VIP role cannot submit requests.~~ (withdrawn: replaced by accompanying persons without account, see RSVP-08/09) | – |
| INV-16 | ~~The invitation request form is reachable without sign-in, regardless of `anonymousAccess`, and is rate-limited.~~ (withdrawn: only VIPs can request invitations, see INV-15) | – |
| INV-17 | ~~The admin approves or rejects pending invitation requests; on approval the admin sets the invited event parts, and the platform creates a personal invitation and emails its link to the requested address.~~ (withdrawn: replaced by accompanying persons without account, see RSVP-08/09) | – |
| INV-18 | ~~An account created through an emailed invitation link with the same email address gets the email status `verified`.~~ (withdrawn: replaced by accompanying persons without account, see RSVP-08/09) | – |
| INV-19 | ~~A rejected invitation request sends no email and stays in a list of rejected requests.~~ (withdrawn: replaced by accompanying persons without account, see RSVP-08/09) | – |
| INV-20 | Revoking the last open invitation of an account that was never activated deletes that account, after a confirmation (decided 2026-11-12, 7.1.2). | Must |
| INV-21 | The admin can delete all revoked and replaced invitations in one action; redeemed, active and expired invitations stay. | Should |
| INV-22 | An admin can delete a redeemed invitation whose account is gone (the rows kept from before stage 3.9, with an empty `redeemed_by`). The row, with the guest name and note, is removed and the code answers `404 invalid_invitation`; the audit log records `invitation.delete` with the invitation id only. Redeemed invitations with their account, and active, expired, revoked or replaced ones, cannot be deleted (`409 not_deletable`). | Must |
