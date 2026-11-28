/** @odoo-module **/

import {_t} from "@web/core/l10n/translation";
import {deserializeDate, formatDate} from "@web/core/l10n/dates";
import {PartnerLine} from "@point_of_sale/app/screens/partner_list/partner_line/partner_line";
import {patch} from "@web/core/utils/patch";

function formatMembershipStopDate(value) {
    if (!value) {
        return "";
    }
    const dt = typeof value === "string" ? deserializeDate(value) : value;
    return dt && dt.isValid ? formatDate(dt) : "";
}

function getMembershipStateLabel(state) {
    const labels = {
        none: _t("Non Member"),
        free: _t("Free Member"),
        paid: _t("Paid Member"),
        invoiced: _t("Invoiced Member"),
        waiting: _t("Waiting Member"),
        old: _t("Expired Member"),
        expired: _t("Expired Member"),
        canceled: _t("Cancelled Member"),
    };
    return labels[state] || _t("Unknown");
}

patch(PartnerLine.prototype, {
    getMembershipBadge(partner) {
        const state = partner?.membership_state || "none";
        const formattedStop = formatMembershipStopDate(partner?.membership_stop);
        const badgeClass =
            state === "free" || state === "paid"
                ? "text-bg-success"
                : "text-bg-warning";

        let tooltip;
        switch (state) {
            case "none":
                tooltip = _t("Non Member");
                break;
            case "old":
            case "expired":
                tooltip = formattedStop
                    ? _t("Membership expired (ended on %s)").replace(
                          "%s",
                          formattedStop,
                      )
                    : _t("Membership expired");
                break;
            case "waiting":
                tooltip = formattedStop
                    ? _t("Membership waiting (due on %s)").replace("%s", formattedStop)
                    : _t("Membership waiting");
                break;
            case "invoiced":
                tooltip = formattedStop
                    ? _t("Membership invoiced (due on %s)").replace("%s", formattedStop)
                    : _t("Membership invoiced");
                break;
            case "canceled":
                tooltip = formattedStop
                    ? _t("Membership canceled (ended on %s)").replace(
                          "%s",
                          formattedStop,
                      )
                    : _t("Membership canceled");
                break;
            case "paid":
                tooltip = formattedStop
                    ? _t("Membership paid (valid until %s)").replace(
                          "%s",
                          formattedStop,
                      )
                    : _t("Membership paid");
                break;
            case "free":
                tooltip = formattedStop
                    ? _t("Membership free (valid until %s)").replace(
                          "%s",
                          formattedStop,
                      )
                    : _t("Membership free");
                break;
            default: {
                const stateLabel = getMembershipStateLabel(state);
                tooltip = formattedStop
                    ? _t("Membership status: %s (date: %s)")
                          .replace("%s", stateLabel)
                          .replace("%s", formattedStop)
                    : _t("Membership status: %s").replace("%s", stateLabel);
            }
        }

        return {
            tooltip,
            badgeClass,
        };
    },
});
