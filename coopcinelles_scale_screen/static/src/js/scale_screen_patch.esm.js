/** @odoo-module */

import {useRef, useState} from "@odoo/owl";
import {
    BACKSPACE,
    DECIMAL,
    EMPTY,
    Numpad,
    ZERO,
    getButtons,
} from "@point_of_sale/app/generic_components/numpad/numpad";
import {PosScaleService} from "@point_of_sale/app/screens/scale_screen/scale_service";
import {ScaleScreen} from "@point_of_sale/app/screens/scale_screen/scale_screen";
import {AlertDialog} from "@web/core/confirmation_dialog/confirmation_dialog";
import {_t} from "@web/core/l10n/translation";
import {useService} from "@web/core/utils/hooks";
import {patch} from "@web/core/utils/patch";

const TARE_TARGET = "tare";
const WEIGHT_TARGET = "weight";

/**
 * Patch the PosScaleService and ScaleScreen to add manual input for weight and tare, as well as a numpad for easier input.
 * The manual input state is managed using a reactive state object, and the numpad buttons are defined to allow for quick adjustments.
 * The confirm method is overridden to prevent confirming an order with a non-positive net weight or amount.
 */
patch(PosScaleService.prototype, {
    async _getWeightFromScale() {
        return this.weight ?? 0;
    },

    requestTare() {
        this.tare = this.weight;
        this.tareRequested = false;
    },
});

/**
 * Patch the ScaleScreen to add manual input for weight and tare, as well as a numpad for easier input.
 * The manual input state is managed using a reactive state object, and the numpad buttons are defined to allow for quick adjustments.
 * The confirm method is overridden to prevent confirming an order with a non-positive net weight or amount.
 */
patch(ScaleScreen.prototype, {
    setup() {
        super.setup(...arguments);

        this.numberBuffer = useService("number_buffer");
        this.weightBufferState = {buffer: "", toStartOver: false};
        this.tareBufferState = {buffer: "", toStartOver: false};
        this.manualInputState = useState({
            target: WEIGHT_TARGET,
        });

        this.numberBuffer.use({
            state: this.weightBufferState,
            triggerAtInput: ({buffer}) => {
                this._applyManualValue(buffer ?? "0");
            },
        });

        this.weightInputRef = useRef("weightInput");
        this.tareInputRef = useRef("tareInput");
        this._resetScaleAndManualInput();
    },

    // Reset the scale and manual input state
    _resetScaleAndManualInput() {
        if (this.scale) {
            this.scale.weight = 0;
            this.scale.tare = 0;
            this.scale.tareRequested = false;
            if (typeof this.scale._clearLastWeightIfValid === "function") {
                this.scale._clearLastWeightIfValid();
            }
        }
        if (this.weightBufferState) {
            this.weightBufferState.buffer = "";
            this.weightBufferState.toStartOver = false;
        }
        if (this.tareBufferState) {
            this.tareBufferState.buffer = "";
            this.tareBufferState.toStartOver = false;
        }
        if (this.manualInputState) {
            this.manualInputState.target = WEIGHT_TARGET;
        }
    },

    _setNumberBufferTarget(target) {
        const isTare = target === TARE_TARGET;
        this.manualInputState.target = target;
        const targetState = isTare ? this.tareBufferState : this.weightBufferState;
        this.numberBuffer.state = targetState;
        if (this.numberBuffer._currentBufferHolder) {
            this.numberBuffer._currentBufferHolder.state = targetState;
        }
        this.numberBuffer.trigger("buffer-update", targetState.buffer);
    },

    get istareTarget() {
        return this.manualInputState.target === TARE_TARGET;
    },

    selectWeightTarget() {
        this._setNumberBufferTarget(WEIGHT_TARGET);
        this.weightInputRef.el?.focus();
    },

    selectTareTarget() {
        this._setNumberBufferTarget(TARE_TARGET);
        this.tareInputRef.el?.focus();
    },

    _switchTarget() {
        if (this.manualInputState.target === TARE_TARGET) {
            this.selectWeightTarget();
        } else {
            this.selectTareTarget();
        }
    },

    _syncInputBuffer(target, value) {
        const strVal = String(value ?? "");
        if (target === TARE_TARGET) {
            this.tareBufferState.buffer = strVal;
            this.tareBufferState.toStartOver = false;
        } else {
            this.weightBufferState.buffer = strVal;
            this.weightBufferState.toStartOver = false;
        }
        if (this.numberBuffer && this.manualInputState.target === target) {
            this.numberBuffer.state.buffer = strVal;
            this.numberBuffer.state.toStartOver = false;
        }
    },

    _applyManualValue(rawValue) {
        const normalized = String(rawValue ?? "")
            .trim()
            .replace(",", ".");
        if (!normalized) {
            if (this.manualInputState.target === TARE_TARGET) {
                this.scale.tare = 0;
            } else {
                this.scale.weight = 0;
                if (typeof this.scale._clearLastWeightIfValid === "function") {
                    this.scale._clearLastWeightIfValid();
                }
            }
            return;
        }
        const parsed = parseFloat(normalized);
        const safeValue = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;

        if (this.manualInputState.target === TARE_TARGET) {
            this.scale.tare = safeValue;
        } else {
            this.scale.weight = safeValue;
            if (typeof this.scale._clearLastWeightIfValid === "function") {
                this.scale._clearLastWeightIfValid();
            }
        }
    },

    onManualWeightInput(ev) {
        this.manualInputState.target = WEIGHT_TARGET;
        this._syncInputBuffer(WEIGHT_TARGET, ev.target.value);
        this._applyManualValue(ev.target.value);
    },

    onManualTareInput(ev) {
        this.manualInputState.target = TARE_TARGET;
        this._syncInputBuffer(TARE_TARGET, ev.target.value);
        this._applyManualValue(ev.target.value);
    },

    get confirmButtonLabel() {
        return _t("Add");
    },

    get computedPriceBgClass() {
        if (!this.scale || !this.scale.totalPriceString) {
            return "";
        }
        const totalPrice = Number(
            this.scale.totalPriceString.replace(/[^0-9.-]+/g, "")
        );
        if (totalPrice < 0) {
            return "text-bg-danger";
        }
        if (totalPrice === 0) {
            return "text-bg-warning";
        }
        return "text-bg-info";
    },

    // Prevent the user from confirming an order with a non-positive net weight or amount
    async confirm() {
        const netWeight = (this.scale.weight ?? 0) - (this.scale.tare ?? 0);
        if (netWeight <= 0) {
            this.env.services.dialog.add(AlertDialog, {
                title: _t("Invalid weight or amount"),
                body: _t(
                    "Cannot place an order with a non-positive net weight or amount."
                ),
            });
            return;
        }
        return await super.confirm(...arguments);
    },

    /**
     * Starting here, define the numpad buttons and behaviors
     */
    get numpadButtons() {
        const isWeightTarget = this.manualInputState?.target !== TARE_TARGET;
        const switchButton = {
            value: "⇆ ",
            text: "⇆ " + (isWeightTarget ? _t("weight") : _t("tare")),
            class: "o_colorlist_item_color_transparent_3 btn-coopcinelles-switch",
        };

        const invisibleBtn = {
            disabled: true,
            class: "opacity-0",
        };

        return getButtons(
            [
                {...EMPTY, disabled: true},
                ZERO,
                {...DECIMAL, class: "o_colorlist_item_color_transparent_6"},
            ],
            [
                {...invisibleBtn, value: "unused_1"},
                {...invisibleBtn, value: "unused_2"},
                switchButton,
                {...BACKSPACE, class: "o_colorlist_item_color_transparent_1"},
            ]
        );
    },

    onNumpadClick(buttonValue) {
        if (buttonValue === "⇆ ") {
            this._switchTarget();
            return;
        }
        this.numberBuffer.sendKey(buttonValue);
    },
});

ScaleScreen.components = {
    ...ScaleScreen.components,
    Numpad,
};
