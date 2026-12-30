import unittest
from pathlib import Path
from telvora_accounting.core import reconcile, load_csv, INVOICE_FIELDS, PAYMENT_FIELDS
from telvora_accounting.__main__ import safe_cell

def inv(**changes):
    return dict(party="Demo", invoice_id="I1", currency="AED", net="100", vat_rate="5", vat="5", gross="105") | changes

def pay(**changes):
    return dict(party="Demo", invoice_id="I1", currency="AED", payment_id="P1", amount="105") | changes

class ReconcileTests(unittest.TestCase):
    def test_split_payment(self):
        r, f = reconcile([inv()], [pay(amount="50"), pay(payment_id="P2", amount="55")])
        self.assertEqual(r[0]["status"], "PAID")
        self.assertEqual(f, [])
    def test_partial(self):
        r, _ = reconcile([inv()], [pay(amount="10")])
        self.assertEqual(r[0]["balance"], "95.00")
    def test_unpaid(self):
        self.assertEqual(reconcile([inv()], [])[0][0]["status"], "UNPAID")
    def test_overpayment(self):
        r, f = reconcile([inv()], [pay(amount="110")])
        self.assertEqual(r[0]["status"], "OVERPAID")
        self.assertEqual(f[0]["code"], "OVERPAYMENT")
    def test_duplicates(self):
        r, f = reconcile([inv(), inv()], [pay()])
        self.assertEqual(r, [])
        self.assertEqual([x["code"] for x in f], ["DUPLICATE_INVOICE","DUPLICATE_INVOICE","UNMATCHED_PAYMENT"])
    def test_duplicate_payments(self):
        r, f = reconcile([inv()], [pay(),pay()])
        self.assertEqual(r[0]["paid"], "0.00")
        self.assertEqual(len(f), 2)
    def test_currency_isolation(self):
        r, f = reconcile([inv()], [pay(currency="USD")])
        self.assertEqual(r[0]["status"], "UNPAID")
        self.assertEqual(f[0]["code"], "UNMATCHED_PAYMENT")
    def test_party_isolation(self):
        r, f = reconcile([inv()], [pay(party="Other")])
        self.assertEqual(r[0]["status"], "UNPAID")
        self.assertEqual(f[0]["code"], "UNMATCHED_PAYMENT")
    def test_vat_and_gross(self):
        _, f = reconcile([inv(vat="4", gross="100")], [])
        self.assertEqual({x["code"] for x in f}, {"VAT_MISMATCH","GROSS_MISMATCH"})
    def test_invalid(self):
        r, f = reconcile([inv(net="NaN")], [pay(amount="-1")])
        self.assertEqual(r, [])
        self.assertEqual({x["code"] for x in f}, {"INVALID_INVOICE","INVALID_PAYMENT"})
    def test_normalization(self):
        r, _ = reconcile([inv()], [pay(party="DEMO", invoice_id="i1", currency="aed")])
        self.assertEqual(r[0]["status"], "PAID")
    def test_examples(self):
        root = Path(__file__).resolve().parents[1] / "examples"
        r, f = reconcile(load_csv(root/"invoices.csv", INVOICE_FIELDS), load_csv(root/"payments.csv", PAYMENT_FIELDS))
        self.assertEqual(len(r), 4)
        self.assertEqual(len(f), 6)
    def test_safe_export(self):
        self.assertEqual(safe_cell("=HYPERLINK(1)"), "'=HYPERLINK(1)")
        self.assertEqual(safe_cell("-5.00"), "-5.00")

if __name__ == "__main__":
    unittest.main()
