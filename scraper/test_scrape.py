import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from scrape import page_text, parse_rate, recommend  # noqa: E402

M = {"hotels-com": "Hotels.com", "accor": "Accor", "marriott": "Marriott"}

# Extraits de texte réellement vus sur les pages (résultats de recherche), pas des pages complètes.
IGRAAL_HOTELS = ("16945 avis • 4.5 sur 5 AliExpress BOOST DU JOUR Sponsorisé AliExpress 15 % de cashback "
                 "4 % de cashbackAu lieu de 2 % EN HAUSSE Jusqu'au 22/11/2026 4 % de cashback")
IGRAAL_ACCOR = ("Jusqu'à 4 % cashback CASHBACK Toute l'année Comment fonctionne le cashback ALL ? "
                "Inscrivez-vous et recevez jusqu'à 12 % de cashback")
WIDILO_HOTELS = "Cashback Hotels.com 6%remboursés sur votre achat +5€ offerts à l'inscription"
WIDILO_MARRIOTT = "Cashback Marriott International 1%remboursés sur votre achat +5€ offerts"


WIDILO_RX = r"(\d+(?:[.,]\d+)?)\s*%\s*rembours\w*\s+sur\s+votre\s+achat"
# Bandeaux d'autres marchands + un « 40 % » parasite AVANT le vrai taux de l'enseigne.
WIDILO_PAGE = ("SUPER CASHBACK : Jusqu'à 40% remboursés chez Temu ! Cashback populaires Temu 28% iHerb 7,2% Boost 40% de cashback "
               "Cashback Hotels.com 5% remboursés sur votre achat +5€ offerts à l'inscription")


class Parse(unittest.TestCase):
    def test_widilo_regex_ignore_les_bandeaux(self):
        r = parse_rate(WIDILO_PAGE, WIDILO_RX)
        self.assertEqual(r["rate"], 5.0)
        self.assertEqual(r["candidates"], [5.0])
        self.assertIn("Cashback Hotels.com", r["context"])

    def test_widilo_regex_sans_taux(self):
        self.assertIsNone(parse_rate("Jusqu'à 40% remboursés chez Temu ! Temu 28% Boost 40% de cashback", WIDILO_RX))

    def test_igraal_ignore_le_bloc_sponsorise(self):
        r = parse_rate(IGRAAL_HOTELS)
        self.assertEqual(r["rate"], 4.0)
        self.assertEqual(r["candidates"], [4.0, 4.0])
        self.assertFalse(r["ambiguous"])

    def test_igraal_jusqua_et_ambiguite(self):
        r = parse_rate(IGRAAL_ACCOR)
        self.assertEqual((r["rate"], r["upto"], r["ambiguous"]), (4.0, True, True))

    def test_widilo(self):
        self.assertEqual(parse_rate(WIDILO_HOTELS)["rate"], 6.0)
        self.assertEqual(parse_rate(WIDILO_MARRIOTT)["rate"], 1.0)

    def test_virgule_decimale(self):
        self.assertEqual(parse_rate("Jusqu'à 4,5 % de cashback")["rate"], 4.5)

    def test_aucun_taux(self):
        self.assertIsNone(parse_rate("-20 % de remise sur votre séjour"))

    def test_html(self):
        self.assertEqual(parse_rate(page_text("<div>4&nbsp;%<b> de cashback</b></div><script>9 % cashback</script>"))["rate"], 4.0)


def row(site, merchant, rate, upto=False):
    return {"site": site, "merchant": merchant, "rate": rate, "upto": upto}


class Recommend(unittest.TestCase):
    def test_meilleur(self):
        rows = [row("iGraal", "hotels-com", 4.0), row("Widilo", "hotels-com", 3.5),
                row("iGraal", "accor", 2.0), row("Widilo", "marriott", 1.0), row("Poulpeo", "accor", None)]
        rec = recommend(rows, M)
        self.assertEqual(rec["best"], {"merchant": "hotels-com", "site": "iGraal", "rate": 4.0})
        self.assertTrue(rec["message"].startswith(
            "Ce soir, il faudrait choisir un hôtel sur Hotels.com : le cashback iGraal de 4 % est le plus intéressant aujourd'hui."))
        self.assertEqual(rec["missing"], ["Accor / Poulpeo"])

    def test_exact_avant_jusqua(self):
        rec = recommend([row("A", "accor", 4.0, True), row("B", "marriott", 4.0, False)], M)
        self.assertEqual(rec["best"]["site"], "B")

    def test_vide(self):
        self.assertIsNone(recommend([row("A", "accor", None)], M)["best"])


POULPEO_RX = r"jusqu['’]à\s*(\d+(?:[.,]\d+)?)\s*%\s*rembours\w*\s+sur\s+vos\s+achats"
# Texte reconstitué à partir de la capture de la page Poulpeo Accor (ordre d'apparition).
POULPEO_ACCOR = ("BON PLAN ALL - Accor Live Limitless vous offre jusqu'à 9% sur vos déplacements professionnels "
                 "Cashback ALL - Accor Live Limitless POULPEO Exclusif membre Jusqu'à 5% remboursés sur vos achats "
                 "CASHBACK SUR BON D'ACHAT Achetez un bon d'achat ALL - Accor Live Limitless et obtenez "
                 "immédiatement 5% de cashback")


class Poulpeo(unittest.TestCase):
    def test_ignore_bon_plan_et_bon_d_achat(self):
        r = parse_rate(POULPEO_ACCOR, POULPEO_RX)
        self.assertEqual((r["rate"], r["candidates"]), (5.0, [5.0]))

    def test_coupons_seulement(self):
        self.assertIsNone(parse_rate("BON PLAN vous offre jusqu'à 9% sur vos déplacements. Code promo -10%", POULPEO_RX))

    def test_apostrophe_typographique(self):
        self.assertEqual(parse_rate("Jusqu’à 4,5% remboursés sur vos achats", POULPEO_RX)["rate"], 4.5)


if __name__ == "__main__":
    unittest.main()
