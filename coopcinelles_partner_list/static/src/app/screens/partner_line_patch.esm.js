/** @odoo-module **/

import { patch } from "@web/core/utils/patch";
import { _t } from "@web/core/l10n/translation";
import { PartnerLine } from "@point_of_sale/app/screens/partner_list/partner_line/partner_line";

const MEMBERSHIP_BADGE_CLASSES = {
    free: "text-bg-success",
    paid: "text-bg-success",
    invoiced: "text-bg-info",
    waiting: "text-bg-warning",
    old: "text-bg-danger",
    canceled: "text-bg-secondary",
    none: "text-bg-light text-muted border",
};

patch(PartnerLine.prototype, {
    getMembershipBadge(partner) {
        const state = partner?.membership_state;
        if (!state) {
            return null;
        }
        const labels = {
            free: _t("Free Member"),
            paid: _t("Paid Member"),
            invoiced: _t("Invoiced Member"),
            waiting: _t("Waiting Member"),
            old: _t("Expired Member"),
            canceled: _t("Cancelled Member"),
            none: _t("Non Member"),
        };
        return {
            label: labels[state] || state,
            badgeClass: MEMBERSHIP_BADGE_CLASSES[state] || "text-bg-secondary",
        };
    },
});
