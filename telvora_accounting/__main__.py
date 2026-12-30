import argparse
import csv
import json
from pathlib import Path
from .core import load_csv, reconcile, INVOICE_FIELDS, PAYMENT_FIELDS

def safe_cell(value):
    # Protect spreadsheet users from formula injection in imported identifiers.
    return "'" + value if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@", "\t", "\r")) and not _number(value) else value

def _number(value):
    from decimal import Decimal, InvalidOperation
    try:
        return Decimal(value).is_finite()
    except InvalidOperation:
        return False

def write_csv(path, fields, rows):
    with path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fields)
        writer.writeheader()
        for row in rows:
            writer.writerow({k: safe_cell(row[k]) for k in fields})

def main(argv=None):
    parser = argparse.ArgumentParser(description="Local invoice/payment reconciliation")
    parser.add_argument("--invoices", required=True)
    parser.add_argument("--payments", required=True)
    parser.add_argument("--out", required=True, help="New output directory (must not exist)")
    args = parser.parse_args(argv)
    try:
        results, findings = reconcile(load_csv(args.invoices, INVOICE_FIELDS), load_csv(args.payments, PAYMENT_FIELDS))
        out = Path(args.out)
        out.mkdir(parents=True, exist_ok=False)
        write_csv(out / "reconciliation.csv", ("party","invoice_id","currency","gross","paid","balance","status"), results)
        write_csv(out / "findings.csv", ("code","source","party","reference","currency","detail"), findings)
        summary = {"invoices_reconciled": len(results), "findings": len(findings),
                   "statuses": {s: sum(r["status"] == s for r in results) for s in ("PAID","PARTIAL","UNPAID","OVERPAID")}}
        (out / "summary.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
        print(json.dumps(summary, indent=2))
        return 0
    except (ValueError, OSError) as exc:
        parser.exit(2, f"Error: {exc}\n")

if __name__ == "__main__":
    raise SystemExit(main())
