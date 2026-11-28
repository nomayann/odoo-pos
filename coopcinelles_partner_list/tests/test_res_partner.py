from datetime import date

from odoo.tests.common import TransactionCase


class TestResPartnerPosDomain(TransactionCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.partner_model = cls.env["res.partner"]
        cls.pos_config = cls.env["pos.config"].search([], limit=1)
        if not cls.pos_config:
            cls.pos_config = cls.env["pos.config"].create({"name": "POS Test Config"})

        # Produit d'adhésion pour alimenter member_lines
        cls.membership_product = cls.env["product.product"].create(
            {
                "name": "Test Membership Product",
                "type": "service",
                "membership": True,
                "list_price": 10.0,
            }
        )

        current_year = date.today().year
        cls.min_date = date(current_year - 1, 3, 1)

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

        # Membership lines for testing get_pos_search_domain
        # filter on member_lines.date
        MembershipLine = cls.env["membership.membership_line"]
        MembershipLine.create(
            {
                "partner": cls.member_old.id,
                "membership_id": cls.membership_product.id,
                "date": date(current_year - 2, 5, 1),
                "date_from": date(current_year - 2, 3, 1),
                "date_to": date(current_year - 1, 2, 28),
                "state": "old",
                "member_price": 10.0,
            }
        )
        MembershipLine.create(
            {
                "partner": cls.member_prev_year.id,
                "membership_id": cls.membership_product.id,
                "date": date(current_year - 1, 4, 1),
                "date_from": date(current_year - 1, 3, 1),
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

        # États d'adhésion pour tester _load_pos_data_domain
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

    def test_pos_search_domain_filters_since_prev_march(self):
        domain = self.partner_model.get_pos_search_domain()
        self.assertIn(("member_lines.date", ">=", self.min_date), domain)

        matched_ids = self.partner_model.search(domain).ids
        self.assertNotIn(self.member_old.id, matched_ids)
        self.assertNotIn(self.non_member.id, matched_ids)
        self.assertIn(self.member_prev_year.id, matched_ids)
        self.assertIn(self.member_curr_year.id, matched_ids)

    def test_pos_search_domain_filters_by_name_query(self):
        domain = self.partner_model.get_pos_search_domain(query="  Curr  ")
        matched_ids = self.partner_model.search(domain).ids
        self.assertNotIn(self.member_old.id, matched_ids)
        self.assertNotIn(self.member_prev_year.id, matched_ids)
        self.assertNotIn(self.non_member.id, matched_ids)
        self.assertIn(self.member_curr_year.id, matched_ids)
