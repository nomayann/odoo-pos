# POS GDPR & Partner List Updates

Changes to protect personal data in the Point of Sale (POS) partner list, filter members for B2C usage, and extend server searches to recently expired members.

## Summary of Changes

* **GDPR privacy:** Hide personal contact fields in the partner list and exclude hidden data from search matching.
* **Member filtering:** Restrict B2C partner list results to pure members (`membership_state`).
* **"Search more" fallback:** Extend partner search to recently expired members using a configurable cutoff date.

## System Parameters

Three system parameters configure partner filtering and search:

* **Allowed membership states** for `res.partner` search in POS.
* **Years in the past** for the expired-member cutoff date.
* **Month of the year** for the expired-member cutoff date.

## Templates

* **`PartnerList` & `PartnerLine` :**
  * Hide address, email, and phone number in the UI while keeping underlying elements/fields intact to avoid breaking changes.
  * Display a membership indicator based on `membership_stop` and `membership_state`.

## Backend (`res.partner`)

* **`_load_pos_data_domain`:** Patch to filter partners by `membership_state` when loading POS data.
* **`_load_pos_data_fields`:** Patch to include `membership_stop` and `membership_state`.
* **`search_read`:** Patch to apply the expired-member cutoff filter only when the Coop'Cinelles search-more flag is present; otherwise delegate directly to `super()`.

## Frontend

* **`PartnerList`:**
  * Filter search results by matching partner name (avoiding searches on hidden personal fields).
  * Pass the Coop'Cinelles flag in `getNewPartners` when triggering `search_read`.
* **`PartnerLine`:** Render a membership badge with a tooltip reflecting the member's status.

## Screenshot
![screenshot](screenshot.png)
