/** @odoo-module */

import {PosStore} from "@point_of_sale/app/store/pos_store";
import {patch} from "@web/core/utils/patch";

patch(PosStore.prototype, {
    // Override the addLineToOrder method to handle weighted products and configure the scale interface accordingly.
    async addLineToOrder(vals = {}, configure = true) {
        const product =
            typeof vals.product_id === "number"
                ? this.data.models["product.product"].get(vals.product_id)
                : vals.product_id;

        if (!product?.to_weight || !configure) {
            return await super.addLineToOrder(...arguments);
        }

        const previousIfaceScale = this.config.iface_electronic_scale;
        this.config.iface_electronic_scale = true;
        try {
            return await super.addLineToOrder(...arguments);
        } finally {
            this.config.iface_electronic_scale = previousIfaceScale;
        }
    },
});
