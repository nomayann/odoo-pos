/** @odoo-module */

import {PartnerList} from "@point_of_sale/app/screens/partner_list/partner_list";
import {patch} from "@web/core/utils/patch";

patch(PartnerList.prototype, {
    getPartners() {
        const partners = super.getPartners();
        return this.filterPartnersByName(partners);
    },
    async getNewPartners() {
        const orm = this.pos?.data?.orm;
        const originalCall = orm?.call;
        if (orm && typeof originalCall === "function") {
            orm.call = (model, method, args = [], kwargs = {}) => {
                const callKwargs =
                    model === "res.partner" && method === "search_read"
                        ? {
                              ...kwargs,
                              context: {
                                  ...(kwargs.context || {}),
                                  coopcinelles_pos_search_more: true,
                              },
                          }
                        : kwargs;
                return originalCall.call(orm, model, method, args, callKwargs);
            };
        }

        try {
            const partners = await super.getNewPartners();
            return this.filterPartnersByName(partners);
        } finally {
            if (orm && typeof originalCall === "function") {
                orm.call = originalCall;
            }
        }
    },
    filterPartnersByName(partners) {
        const query = (this.state.query || "").trim().toLowerCase();

        if (!query) {
            return partners;
        }
        const searchTerms = query.split(/\s+/).filter(Boolean);

        return partners.filter((partner) => {
            const fullName = (partner.name || "").toLowerCase();
            return searchTerms.every((term) => fullName.includes(term));
        });
    },
});
