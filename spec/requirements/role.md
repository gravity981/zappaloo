# ROLE – Roles and permissions

[All requirements](README.md) · Architecture and decisions: [sw-architecture.md](../sw-architecture.md), [8.6 Requirements](../sw-architecture.md#86-requirements)

| ID | Requirement | Prio |
|---|---|---|
| ROLE-01 | There are exactly three fixed roles — `vip`, `staff`, `admin` — assigned per event and freely combinable; there is no role editor and no custom permission. | Must |
| ROLE-02 | ~~A self-registered user gets the `visitor` role.~~ (withdrawn: no self-registration, see 7.2) | – |
| ROLE-03 | `vip` is the role of every guest: every account created by redeeming an invitation gets it, and it grants access to all guest functions and areas. | Must |
| ROLE-04 | VIP status persists until an admin explicitly revokes it. | Must |
| ROLE-05 | `staff` grants access to staff-only areas and does not imply `vip`. | Must |
| ROLE-06 | An admin can enable or disable the fixed capabilities `editWebsiteContent` (website content) and `moderateContributions` (contributions) per staff member; only staff members with the capability can use the corresponding function. | Must |
| ROLE-07 | `admin` grants all event administration functions, including users, roles, invitations and accompanying-person requests, guest groups, event settings and features, website content, RSVP overview and program items, seating plan, profile removal, maps (map importer), contributions and gallery, upload links, event screen links, treasure hunt, data export and shutdown. | Must |
| ROLE-08 | `admin` does not imply `vip` or `staff`; an admin without those roles has no access to VIP or staff areas. Exception (2026-12-11, epic 7.2, decision 4): the game world counts as admin management too (MAP-19), so an admin without `vip` enters it, also while guest access is off, with a figure of their own, so that hosts can test the world; they never appear to others as a figure (PRES-01). | Must |
| ROLE-09 | Revoking one role leaves all other roles of the user unchanged; a user whose VIP is revoked loses access to guest functions. | Must |
| ROLE-10 | ~~A separate platform administrator, distinct from the event `admin` role, can manage all events and installations.~~ (withdrawn: out of scope, see section 30) | – |
| ROLE-11 | The account table shows the roles and the capabilities as one letter each (V, S, A; I, M) with the full names in a tooltip; roles are changed in the account's panel, not in the table (added 2026-11-18, epic 5.4). | Should |
