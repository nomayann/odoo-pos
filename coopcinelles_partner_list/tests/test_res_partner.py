from datetime import date

from odoo.tests.common import TransactionCase


class TestResPartnerPosDomain(TransactionCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.partner_model = cls.env["res.partner"]
        cls.pos_config = cls.env["pos.config"].search([], limit=1)
        if not cls.pos_config:
            company = cls.env.company
            bank_journal = cls.env["account.journal"].search(
                [("company_id", "=", company.id), ("type", "=", "bank")],
                limit=1,
            )
            if not bank_journal:
                account = cls.env["account.account"].search(
                    [("company_ids", "in", company.ids)],
                    limit=1,
                )
                if not account:
                    account = cls.env["account.account"].create(
                        {
                            "name": "Test Bank Account",
                            "code": "512000",
                            "account_type": "asset_cash",
                            "company_ids": [(6, 0, [company.id])],
                        }
                    )
                bank_journal = cls.env["account.journal"].create(
                    {
                        "name": "Bank Test",
                        "code": "BNKT",
                        "type": "bank",
                        "company_id": company.id,
                        "default_account_id": account.id,
                    }
                )
            cls.pos_config = cls.env["pos.config"].create(
                {
                    "name": "POS Test Config",
                    "company_id": company.id,
                    "journal_id": bank_journal.id,
                }
            )
        icp = cls.env["ir.config_parameter"].sudo()
        icp.set_param("coopcinelles.pos_membership_states", "invoiced,paid,free")
        icp.set_param("coopcinelles.pos_past_membership_years", "1")
        icp.set_param("coopcinelles.pos_past_membership_month", "3")

        cls.membership_product = cls.env["product.product"].create(
            {
                "name": "Test Membership Product",
                "type": "service",
                "membership": True,
                "list_price": 10.0,
            }
        )

        current_year = date.today().year
        cls.min_date = date(max(1, current_year - 1), 3, 1)

        cls.member_old = cls.partner_model.create(
            {
                "name": "Member Old",
                "email": "member_old@example.com",
                "phone": "0102030404",
                "customer_rank": 1,
            }
        )
        cls.member_prev_year = cls.partner_model.create(
            {
                "name": "Member Prev Year",
                "email": "member_prev@example.com",
                "phone": "0102030405",
                "customer_rank": 1,
            }
        )
        cls.member_curr_year = cls.partner_model.create(
            {
                "name": "Member Curr Year",
                "customer_rank": 0,
                "email": "member_curr@example.com",
                "phone": "0102030406",
            }
        )
        cls.non_member = cls.partner_model.create(
            {
                "name": "Non Member Partner",
                "customer_rank": 1,
                "email": "non_member@example.com",
                "phone": "0102030407",
            }
        )

        MembershipLine = cls.env["membership.membership_line"]
        MembershipLine.create(
            {
                "partner": cls.member_old.id,
                "membership_id": cls.membership_product.id,
                "date": date(max(1, current_year - 2), 5, 1),
                "date_from": date(max(1, current_year - 2), 3, 1),
                "date_to": date(max(1, current_year - 1), 2, 28),
                "state": "old",
                "member_price": 10.0,
            }
        )
        MembershipLine.create(
            {
                "partner": cls.member_prev_year.id,
                "membership_id": cls.membership_product.id,
                "date": date(max(1, current_year - 1), 4, 1),
                "date_from": date(max(1, current_year - 1), 3, 1),
                "date_to": date(current_year, 2, 28),
                "state": "paid",
                "member_price": 10.0,
            }
        )
        MembershipLine.create(
            {
                "partner": cls.member_curr_year.id,
                "membership_id": cls.membership_product.id,
                "date": date(current_year, 3, 15),
                "date_from": date(current_year, 3, 1),
                "date_to": date(current_year + 1, 2, 28),
                "state": "free",
                "member_price": 10.0,
            }
        )

        cls.env.flush_all()
        state_map = [
            (cls.member_old.id, "old"),
            (cls.member_prev_year.id, "paid"),
            (cls.member_curr_year.id, "free"),
            (cls.non_member.id, "none"),
        ]
        for pid, state in state_map:
            cls.env.cr.execute(
                "UPDATE res_partner SET membership_state = %s WHERE id = %s",
                (state, pid),
            )
        (
            cls.member_old
            | cls.member_prev_year
            | cls.member_curr_year
            | cls.non_member
        ).invalidate_recordset(["membership_state"])

    def test_load_pos_data_domain_filters_active_membership_states(self):
        data = {
            "pos.config": {"data": [{"id": self.pos_config.id}]},
            "pos.order": {"data": []},
        }
        domain = self.partner_model._load_pos_data_domain(data)
        self.assertIn(
            ("membership_state", "in", ["invoiced", "paid", "free"]),
            domain,
        )

        matched_ids = self.partner_model.search(domain).ids
        self.assertIn(self.member_prev_year.id, matched_ids)
        self.assertIn(self.member_curr_year.id, matched_ids)
        self.assertNotIn(self.member_old.id, matched_ids)
        self.assertNotIn(self.non_member.id, matched_ids)

    def test_load_pos_data_fields_includes_membership_fields(self):
        fields = self.partner_model._load_pos_data_fields(self.pos_config.id)
        for field in ("membership_stop", "membership_state"):
            self.assertIn(field, fields)

    def test_search_read_without_flag_does_not_apply_cutoff(self):
        rows = self.partner_model.search_read(
            domain=[("id", "=", self.member_old.id)],
            fields=["id", "name"],
        )
        self.assertEqual([r["id"] for r in rows], [self.member_old.id])

    def test_search_read_with_search_more_context_filters_since_cutoff(self):
        rows = self.partner_model.with_context(
            coopcinelles_pos_search_more=True
        ).search_read(
            domain=[("name", "ilike", "Member")],
            fields=["id", "name"],
        )
        matched_ids = {r["id"] for r in rows}
        self.assertNotIn(self.member_old.id, matched_ids)
        self.assertNotIn(self.non_member.id, matched_ids)
        self.assertIn(self.member_prev_year.id, matched_ids)
        self.assertIn(self.member_curr_year.id, matched_ids)

    def test_config_parameters_and_invalid_values_fallback(self):
        icp = self.env["ir.config_parameter"].sudo()
        icp.set_param("coopcinelles.pos_membership_states", "paid")
        icp.set_param("coopcinelles.pos_past_membership_years", "invalid")
        icp.set_param("coopcinelles.pos_past_membership_month", "15")

        states, cutoff_date = self.partner_model._get_pos_past_member_search_config()
        self.assertEqual(states, ["paid"])
        self.assertEqual(cutoff_date, self.min_date)
