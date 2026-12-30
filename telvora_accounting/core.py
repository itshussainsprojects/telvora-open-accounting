"""Conservative invoice/payment reconciliation; never auto-posts entries."""
from collections import Counter, defaultdict
from csv import DictReader
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from pathlib import Path

CENT = Decimal("0.01")
ZERO = Decimal("0.00")
INVOICE_FIELDS = ("party", "invoice_id", "currency", "net", "vat_rate", "vat", "gross")
PAYMENT_FIELDS = ("payment_id", "party", "invoice_id", "currency", "amount")

def decimal(value):
    try:
        result = Decimal(str(value).strip())
        if not result.is_finite() or result < ZERO:
            raise ValueError("number must be finite and nonnegative")
        return result
    except (InvalidOperation, TypeError):
        raise ValueError("invalid decimal") from None

def money(value):
    result = decimal(value)
    if result != result.quantize(CENT):
        raise ValueError("amount must have at most two decimal places")
    return result.quantize(CENT)

def load_csv(path, fields):
    with Path(path).open(encoding="utf-8-sig", newline="") as f:
        reader = DictReader(f)
        if not reader.fieldnames or not set(fields).issubset(reader.fieldnames):
            raise ValueError(f"{path}: required columns: {', '.join(fields)}")
        rows = []
        for line, row in enumerate(reader, 2):
            if None in row or any(row.get(k) is None for k in fields):
                raise ValueError(f"{path}:{line}: malformed row")
            rows.append({k: row[k].strip() for k in fields})
        return rows

def key(row):
    return (row["party"].casefold(), row["invoice_id"].casefold(), row["currency"].upper())

def reconcile(invoices, payments):
    findings = []
    valid = {}
    totals = defaultdict(lambda: ZERO)
    inv_counts = Counter(key(r) for r in invoices)
    payment_counts = Counter((r["party"].casefold(), r["payment_id"].casefold(), r["currency"].upper()) for r in payments)
    def flag(code, row, detail, source):
        findings.append({"code": code, "source": source, "party": row["party"],
                         "reference": row.get("payment_id", row["invoice_id"]),
                         "currency": row["currency"], "detail": detail})
    for row in invoices:
        k = key(row)
        if not all(k):
            flag("INVALID_INVOICE", row, "Missing party, invoice ID or currency", "invoice")
            continue
        if inv_counts[k] > 1:
            flag("DUPLICATE_INVOICE", row, "All rows sharing this key excluded pending review", "invoice")
            continue
        try:
            net, vat, gross = (money(row[x]) for x in ("net", "vat", "gross"))
            rate = decimal(row["vat_rate"])
            if rate > 100:
                raise ValueError("VAT rate outside 0–100")
            expected = (net * rate / 100).quantize(CENT, rounding=ROUND_HALF_UP)
        except (ValueError, InvalidOperation) as exc:
            flag("INVALID_INVOICE", row, str(exc), "invoice")
            continue
        if expected != vat:
            flag("VAT_MISMATCH", row, f"Expected {expected}; recorded {vat}", "invoice")
        if net + vat != gross:
            flag("GROSS_MISMATCH", row, f"Expected {net + vat}; recorded {gross}", "invoice")
        valid[k] = (row, gross)
    for row in payments:
        pkey = (row["party"].casefold(), row["payment_id"].casefold(), row["currency"].upper())
        if not all(pkey):
            flag("INVALID_PAYMENT", row, "Missing party, payment ID or currency", "payment")
            continue
        if payment_counts[pkey] > 1:
            flag("DUPLICATE_PAYMENT", row, "All rows sharing this key excluded pending review", "payment")
            continue
        try:
            amount = money(row["amount"])
            if amount <= ZERO:
                raise ValueError("payment must be positive")
        except (ValueError, InvalidOperation) as exc:
            flag("INVALID_PAYMENT", row, str(exc), "payment")
            continue
        k = key(row)
        if k not in valid:
            flag("UNMATCHED_PAYMENT", row, "No unique valid invoice for exact party, reference and currency", "payment")
            continue
        totals[k] += amount
    results = []
    for k, (row, gross) in valid.items():
        paid = totals[k]
        balance = gross - paid
        status = ("OVERPAID" if balance < ZERO else "PAID" if balance == ZERO
                  else "UNPAID" if paid == ZERO else "PARTIAL")
        results.append({"party": row["party"], "invoice_id": row["invoice_id"], "currency": k[2],
                        "gross": str(gross), "paid": str(paid), "balance": str(balance), "status": status})
        if status == "OVERPAID":
            flag("OVERPAYMENT", row, f"Excess payment {-balance}", "invoice")
    return results, findings
