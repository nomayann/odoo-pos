{
    "name": "Scale screen - Tare button",
    "summary": "Enable the scale screen with tare button on point of sale",
    "version": "18.0.1.0.1",
    "category": "Point of Sale",
    "website": "https://git.elabore.coop/elabore/coopcinelles-addons",
    "author": "Elabore, Coop'Cinelles",
    "license": "LGPL-3",
    "installable": True,
    "depends": ["point_of_sale"],
    "assets": {
        "point_of_sale._assets_pos": [
            "coopcinelles_scale_screen/static/src/js/pos_store_patch.esm.js",
            "coopcinelles_scale_screen/static/src/js/scale_screen_patch.esm.js",
            "coopcinelles_scale_screen/static/src/xml/scale_screen_patch.xml",
        ],
        "web.assets_tests": [
            "coopcinelles_scale_screen/static/tests/tours/coopcinelles_scale_screen_tour.esm.js",
        ],
    },
}
