/** @odoo-module */

import {registry} from "@web/core/registry";

const SEARCH_INPUT_SELECTOR =
    "input[placeholder='Recherche des clients...'], .partner-list input, .o_partner_list input";
const PARTNER_ROW_SELECTOR =
    ".partner-list .partner-line, .o_partner_list .partner-line, tr.partner-info";
const SEARCH_MORE_BUTTON_SELECTOR =
    ".modal-dialog .search-more-button button, .partner-list .search-more-button button, .o_partner_list .search-more-button button";

const getPartnerRows = () => [...document.querySelectorAll(PARTNER_ROW_SELECTOR)];

const hasPartnerInRows = (name) =>
    getPartnerRows().some((row) => (row.textContent || "").includes(name));

const sleep = (ms) =>
    new Promise((resolve) => {
        window.setTimeout(resolve, ms);
    });

const waitFor = async (predicate, errorMessage, timeoutMs = 5000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        if (predicate()) {
            return;
        }
        await sleep(100);
    }
    throw new Error(errorMessage);
};

const setInputValue = (input, value, pressEnter = false) => {
    if (!input) {
        throw new Error("Input element not found");
    }
    input.focus();
    const nativeSetter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value"
    )?.set;
    if (nativeSetter) {
        nativeSetter.call(input, value);
    } else {
        input.value = value;
    }
    input.dispatchEvent(new Event("input", {bubbles: true}));
    input.dispatchEvent(new Event("change", {bubbles: true}));
    if (pressEnter) {
        input.dispatchEvent(
            new KeyboardEvent("keyup", {
                key: "Enter",
                code: "Enter",
                keyCode: 13,
                which: 13,
                bubbles: true,
            })
        );
    }
};

const setSearchValue = (value) => {
    const input = document.querySelector(SEARCH_INPUT_SELECTOR);
    if (!input) {
        throw new Error("Partner search input not found");
    }
    setInputValue(input, value, true);
};

registry.category("web_tour.tours").add("CoopcinellesPartnerListRgpdTour", {
    steps: () => [
        {
            content: "Open register if opening screen is shown",
            trigger: "button.open-register-btn, button.set-partner",
            run: (helpers) => {
                const openBtn = document.querySelector("button.open-register-btn");
                if (openBtn) {
                    helpers.click("button.open-register-btn");
                }
            },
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
                    "input[type='number'], input.o_input, input"
                );
                if (input) {
                    setInputValue(input, "100", false);
                }
                const confirmBtn =
                    modal.querySelector(".btn-primary") ||
                    [...modal.querySelectorAll("button")].find((btn) =>
                        /ouvrir|valider|confirmer|open|validate|confirm/i.test(
                            (btn.textContent || "").trim()
                        )
                    );
                if (confirmBtn) {
                    confirmBtn.click();
                }
            },
        },
        {
            content: "Open partner list via 'Client' button",
            trigger: "button.set-partner",
            run: "click",
        },
        {
            content:
                "Verify GDPR address and email/phone elements are hidden with d-none",
            trigger: ".partner-list, .o_partner_list",
            run: () => {
                const hiddenNodes = [
                    ...document.querySelectorAll(
                        ".partner-line-adress.d-none, .partner-line-email.d-none, tr.partner-info td.d-none"
                    ),
                ];
                if (hiddenNodes.length === 0) {
                    throw new Error(
                        "Expected RGPD partner info elements to have d-none class"
                    );
                }
            },
        },
        {
            content:
                "Verify active member is loaded initially and non-member / past member are excluded",
            trigger: PARTNER_ROW_SELECTOR,
            run: async () => {
                await waitFor(
                    () =>
                        hasPartnerInRows("Alice Membre Actif") &&
                        !hasPartnerInRows("Bob Non Membre") &&
                        !hasPartnerInRows("Chloé Ancien Membre"),
                    "Expected 'Alice Membre Actif' in initial list and 'Bob Non Membre' / 'Chloé Ancien Membre' absent"
                );
            },
        },
        {
            content: "Search by hidden email address",
            trigger: SEARCH_INPUT_SELECTOR,
            run: () => {
                setSearchValue("alice.actif@example.com");
            },
        },
        {
            content: "Verify partner is not matched when searching by hidden email",
            trigger: ".partner-list, .o_partner_list",
            run: async () => {
                await waitFor(
                    () => !hasPartnerInRows("Alice Membre Actif"),
                    "Partner 'Alice Membre Actif' still appears when searching by hidden email"
                );
            },
        },
        {
            content: "Search for past member name before clicking 'Rechercher plus'",
            trigger: SEARCH_INPUT_SELECTOR,
            run: () => {
                setSearchValue("Chloé Ancien Membre");
            },
        },
        {
            content:
                "Click 'Rechercher plus' button and wait for past member",
            trigger: SEARCH_MORE_BUTTON_SELECTOR,
            run: async (helpers) => {
                const button = document.querySelector(
                    ".modal-dialog .search-more-button button"
                );
                if (!button) {
                    throw new Error("Bouton 'Rechercher plus' introuvable.");
                }
                button.click();
                await waitFor(
                    () => hasPartnerInRows("Chloé Ancien Membre"),
                    "Expected 'Chloé Ancien Membre' after clicking 'Rechercher plus'",
                    5000
                );
            },
        },
    ],
});
