from datetime import date, timedelta

from odoo.tests import tagged

from odoo.addons.point_of_sale.tests.test_frontend import TestPointOfSaleHttpCommon


@tagged("post_install", "-at_install")
class TestPosPartnerList(TestPointOfSaleHttpCommon):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        today = date.today()
        min_date = date(today.year - 1, 3, 1)

        cls.membership_product = cls.env["product.product"].create(
            {
                "name": "Adhésion Tour POS",
                "type": "service",
                "membership": True,
                "list_price": 15.0,
            }
        )

        # 1. Membre actif -> présent dans le chargement initial du POS
        cls.active_member = cls.env["res.partner"].create(
            {
                "name": "Alice Membre Actif",
                "customer_rank": 1,
                "email": "alice.actif@example.com",
                "phone": "0601020304",
            }
        )
        cls.env["membership.membership_line"].create(
            {
                "partner": cls.active_member.id,
                "membership_id": cls.membership_product.id,
                "date": today,
                "date_from": today - timedelta(days=10),
                "date_to": today + timedelta(days=355),
                "state": "paid",
                "member_price": 15.0,
            }
        )

        # 2. Non membre -> absent du chargement initial et de rechercher plus
        cls.non_member = cls.env["res.partner"].create(
            {
                "name": "Bob Non Membre",
                "customer_rank": 1,
                "email": "bob.nonmembre@example.com",
                "phone": "0605060708",
            }
        )

        # 3. Ancien membre (état 'old', mais ligne d'adhésion >= 1er mars N-1)
        # -> absent du chargement initial, mais retrouvé via "Rechercher plus"
        cls.past_member = cls.env["res.partner"].create(
            {
                "name": "Chloé Ancien Membre",
                "customer_rank": 1,
                "email": "chloe.ancien@example.com",
                "phone": "0609101112",
            }
        )
        cls.env["membership.membership_line"].create(
            {
                "partner": cls.past_member.id,
                "membership_id": cls.membership_product.id,
                "date": max(min_date, date(today.year - 1, 4, 1)),
                "date_from": date(today.year - 1, 3, 1),
                "date_to": date(today.year, 2, 28),
                "state": "old",
                "member_price": 15.0,
            }
        )

        cls.env.flush_all()
        cls.env.cr.execute(
            "UPDATE res_partner SET membership_state = %s WHERE id = %s",
            ("paid", cls.active_member.id),
        )
        cls.env.cr.execute(
            "UPDATE res_partner SET membership_state = %s WHERE id = %s",
            ("none", cls.non_member.id),
        )
        cls.env.cr.execute(
            "UPDATE res_partner SET membership_state = %s WHERE id = %s",
            ("old", cls.past_member.id),
        )
        (cls.active_member | cls.non_member | cls.past_member).invalidate_recordset(
            ["membership_state"]
        )

    def test_partner_list_rgpd_tour(self):
        session = self.main_pos_config.current_session_id
        if not session:
            session = (
                self.env["pos.session"]
                .with_user(self.pos_user)
                .create(
                    {
                        "config_id": self.main_pos_config.id,
                        "user_id": self.pos_user.id,
                    }
                )
            )
        if session.state == "opening_control":
            session.with_user(self.pos_user).action_pos_session_open()

        self.start_tour(
            f"/pos/ui?config_id={self.main_pos_config.id}",
            "CoopcinellesPartnerListRgpdTour",
            login=self.pos_user.login,
        )
