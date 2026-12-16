/** @odoo-module */

import {registry} from "@web/core/registry";

const WEIGHTED_PRODUCT_NAME = "Test Weighted Product";
const STANDARD_PRODUCT_NAME = "Test Standard Product";
const PRODUCT_SEARCH_INPUT_SELECTOR =
    ".pos-rightheader .input-container:has(.fa-search) input[type='text']";

const setInputValue = (selector, value) => {
    return {
        content: "Set Input value",
        trigger: selector,
        run: () => {
            const input = document.querySelector(selector);
            const setter = Object.getOwnPropertyDescriptor(
                window.HTMLInputElement.prototype,
                "value"
            )?.set;
            setter?.call(input, value);
            input.dispatchEvent(new Event("input", {bubbles: true}));
            input.dispatchEvent(new Event("change", {bubbles: true}));
        },
    };
};

registry.category("web_tour.tours").add("CoopcinellesScaleScreenTour", {
    steps: () => [
        // 1. Verify that the POS (ProductScreen) is open
        {
            content: "Open register if opening screen is shown",
            trigger: "button.open-register-btn",
            run: "click",
        },
        {
            content: "Set opening cash to 100 and confirm modal",
            trigger: ".modal",
            run: () => {
                const modal = document.querySelector(".modal");
                if (!modal) {
                    return;
                }
                const input = modal.querySelector(
                    ".cash-input-sub-section input[type='text']"
                );
                if (!input) {
                    return;
                }
                input.value = "100";
                input.dispatchEvent(new Event("input", {bubbles: true}));
                input.dispatchEvent(new Event("change", {bubbles: true}));
                const confirmBtn = modal.querySelector(".btn-primary");
                if (confirmBtn) {
                    confirmBtn.click();
                }
            },
        },

        // 2. Search for and click on the weighted product -> ScaleScreen opens
        {
            content: "Search for weighted product",
            trigger: PRODUCT_SEARCH_INPUT_SELECTOR,
            run: `edit ${WEIGHTED_PRODUCT_NAME}`,
        },
        {
            content: "Click on weighted product",
            trigger: `.product:contains("${WEIGHTED_PRODUCT_NAME}")`,
            run: "click",
        },
        {
            content: "Verify ScaleScreen modal is open",
            trigger: ".modal-dialog .modal-content:has(.buy-product)",
        },

        // 3. Enter gross weight, tare, and verify net weight
        setInputValue(".modal-dialog input.scale-weight-input", "1.5"),
        setInputValue(".modal-dialog input.scale-tare-input", "0.25"),
        {
            content: "Check net weight is updated (1.25)",
            trigger:
                ".modal-dialog .form-control-plaintext:contains('1,25'), .modal-dialog .form-control-plaintext:contains('1.25')",
        },
        // 4. Add the product to the cart
        {
            content: "Click Order button to add weighted product to cart",
            trigger: ".modal-dialog .buy-product:not([disabled])",
            run: "click",
        },
        {
            content: "Verify weighted product is added to orderline with net weight",
            trigger: `.order-container li.orderline:has(.product-name:contains("${WEIGHTED_PRODUCT_NAME}")) .price-per-unit .qty:contains("1,25")`,
        },

        // 5. Reopen ScaleScreen, enter weight + tare, then close immediately
        {
            content: "Click weighted product again to reopen ScaleScreen",
            trigger: `.product:contains("${WEIGHTED_PRODUCT_NAME}")`,
            run: "click",
        },
        setInputValue(".modal-dialog input.scale-weight-input", "1.5"),
        {
            content: "Switch to tare via numpad toggle button and enter 0.5",
            trigger: ".modal-dialog .numpad button.btn-coopcinelles-switch",
            run: "click",
        },
        setInputValue(".modal-dialog input.scale-tare-input", "0.5"),
        {
            content: "Close ScaleScreen immediately via close button",
            trigger: ".modal-dialog .btn-close",
            run: "click",
        },
        {
            content: "Verify modal is closed",
            trigger: "body:not(:has(.modal-dialog .buy-product))",
        },

        // 6. Reopen ScaleScreen and verify that weight and tare are reset to 0
        {
            content: "Reopen ScaleScreen for weighted product",
            trigger: `.product:contains("${WEIGHTED_PRODUCT_NAME}")`,
            run: "click",
        },
        {
            content: "Verify gross weight input is reset to 0",
            trigger: ".modal-dialog input.scale-weight-input",
            run() {
                const grossInput = document.querySelector(
                    ".modal-dialog input.scale-weight-input"
                );
                if (parseFloat(grossInput?.value || "0") !== 0) {
                    throw new Error(
                        `Expected gross weight to be 0, got ${grossInput?.value}`
                    );
                }
            },
        },
        {
            content: "Verify tare input is reset to 0",
            trigger: ".modal-dialog input.scale-tare-input",
            run() {
                const tareInput = document.querySelector(
                    ".modal-dialog input.scale-tare-input"
                );
                if (parseFloat(tareInput?.value || "0") !== 0) {
                    throw new Error(`Expected tare to be 0, got ${tareInput?.value}`);
                }
            },
        },
        {
            content: "Close ScaleScreen modal",
            trigger: ".modal-dialog .btn-close",
            run: "click",
        },

        // 7. Search and select a product without weighing -> ScaleScreen does not open
        {
            content: "Search for standard (non-weighted) product",
            trigger: PRODUCT_SEARCH_INPUT_SELECTOR,
            run: `edit ${STANDARD_PRODUCT_NAME}`,
        },
        {
            content: "Click on standard product",
            trigger: `.product:contains("${STANDARD_PRODUCT_NAME}")`,
            run: "click",
        },
        {
            content:
                "Verify standard product is in orderline and ScaleScreen is not open",
            trigger: `.orderline:contains("${STANDARD_PRODUCT_NAME}")`,
            run() {
                if (document.querySelector(".modal-dialog .buy-product")) {
                    throw new Error(
                        "ScaleScreen should not open for a non-weighted product"
                    );
                }
            },
        },
    ],
});
