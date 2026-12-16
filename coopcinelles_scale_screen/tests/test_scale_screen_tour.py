from odoo.tests import tagged

from odoo.addons.point_of_sale.tests.test_frontend import TestPointOfSaleHttpCommon


@tagged("post_install", "-at_install")
class TestCoopcinellesScaleScreenTour(TestPointOfSaleHttpCommon):
    def setUp(self):
        super().setUp()
        self.main_pos_config.write({"iface_electronic_scale": False})

        self.weighted_product = self.env["product.product"].create(
            {
                "name": "Test Weighted Product",
                "list_price": 4.80,
                "available_in_pos": True,
                "to_weight": True,
            }
        )
        self.standard_product = self.env["product.product"].create(
            {
                "name": "Test Standard Product",
                "list_price": 2.50,
                "available_in_pos": True,
                "to_weight": False,
            }
        )

    def test_coopcinelles_scale_screen_tour(self):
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
            "CoopcinellesScaleScreenTour",
            login=self.pos_user.login,
        )
