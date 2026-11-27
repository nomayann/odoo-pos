from datetime import date

from odoo import api, models
from odoo.osv import expression


class ResPartner(models.Model):
    _inherit = "res.partner"

    @api.model
    def get_pos_search_domain(self, query=""):
        domain = self._get_pos_partner_extra_domain()
        if query:
            domain = expression.AND([domain, [("name", "ilike", query.strip())]])
        return domain

    @api.model
    def _get_pos_partner_extra_domain(self):
        min_membership_start = date(date.today().year - 1, 3, 1)
        return [("member_lines.date", ">=", min_membership_start)]

    @api.model
    def _load_pos_data_domain(self, data):
        domain = super()._load_pos_data_domain(data)
        if not isinstance(domain, list):
            domain = []
        return expression.AND([domain, self._get_pos_partner_extra_domain()])

    @api.model
    def _load_pos_data_fields(self, config_id):
        fields = super()._load_pos_data_fields(config_id)
        for fname in ("membership_stop", "membership_state"):
            if fname not in fields:
                fields.append(fname)
        return fields
