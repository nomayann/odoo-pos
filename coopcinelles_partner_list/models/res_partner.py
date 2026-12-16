import logging
from datetime import date

from odoo import api, models
from odoo.osv import expression

_logger = logging.getLogger(__name__)

DEFAULT_MEMBERSHIP_STATES = ["invoiced", "paid", "free"]
DEFAULT_PAST_MEMBERSHIP_YEAR = 1
DEFAULT_PAST_MEMBERSHIP_MONTH = 3  # March


class ResPartner(models.Model):
    _inherit = "res.partner"

    def _get_int_param(self, icp, key, default, min_val=None, max_val=None):
        raw = icp.get_param(key, str(default))
        try:
            value = int(raw)
            if (min_val is not None and value < min_val) or (
                max_val is not None and value > max_val
            ):
                raise ValueError("out of range")
            return value
        except (ValueError, TypeError):
            _logger.warning(
                "Invalid value for %s (%r), using default (%s).",
                key,
                raw,
                default,
            )
            return default

    def _get_pos_past_member_search_config(self):
        """Returns (states, cutoff_date) from ir.config_parameter."""
        icp = self.env["ir.config_parameter"].sudo()

        raw_states = icp.get_param("coopcinelles.pos_membership_states", "")
        states = [
            s.strip() for s in raw_states.split(",") if s.strip()
        ] or DEFAULT_MEMBERSHIP_STATES

        month = self._get_int_param(
            icp,
            "coopcinelles.pos_past_membership_month",
            DEFAULT_PAST_MEMBERSHIP_MONTH,
            min_val=1,
            max_val=12,
        )
        years_back = self._get_int_param(
            icp,
            "coopcinelles.pos_past_membership_years",
            DEFAULT_PAST_MEMBERSHIP_YEAR,
            min_val=0,
        )

        today = date.today()
        cutoff_date = date(max(1, today.year - years_back), month, 1)
        return states, cutoff_date

    @api.model
    def _load_pos_data_domain(self, data):
        domain = super()._load_pos_data_domain(data)
        if not isinstance(domain, list):
            domain = []
        states, _ = self._get_pos_past_member_search_config()
        _logger.debug(
            "ResPartner._load_pos_data_domain: states=%s, domain=%s", states, domain
        )
        return expression.AND([domain, [("membership_state", "in", states)]])

    @api.model
    def _load_pos_data_fields(self, config_id):
        fields = super()._load_pos_data_fields(config_id)
        for fname in ("membership_stop", "membership_state"):
            if fname not in fields:
                fields.append(fname)
        return fields

    @api.model
    def search_read(
        self, domain=None, fields=None, offset=0, limit=None, order=None, **kwargs
    ):
        kw_ctx = kwargs.get("context") or {}

        has_coopcinelles_flag = bool(
            self.env.context.get("coopcinelles_pos_search_more")
            or kw_ctx.get("coopcinelles_pos_search_more")
        )
        if not has_coopcinelles_flag:
            return super().search_read(
                domain=domain,
                fields=fields,
                offset=offset,
                limit=limit,
                order=order,
                **kwargs,
            )

        domain = list(domain or [])
        _, cutoff_date = self._get_pos_past_member_search_config()
        if cutoff_date:
            past_domain = [("member_lines.date", ">=", cutoff_date)]
            domain = expression.AND([domain, past_domain]) if domain else past_domain

        _logger.debug(
            "ResPartner.search_read (search_more): cutoff_date=%s, domain=%s",
            cutoff_date,
            domain,
        )
        return super().search_read(
            domain=domain,
            fields=fields,
            offset=offset,
            limit=limit,
            order=order,
            **kwargs,
        )
