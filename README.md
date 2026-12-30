# Telvora Open Accounting Toolkit

A local-first, dependency-free Python toolkit for small businesses to reconcile invoice balances and review VAT arithmetic. It generates review reports instead of silently changing accounting records.

## Quick start

Requires Python 3.10+. No account, API key or network connection is needed to run from source.

```bash
python -m telvora_accounting --invoices examples/invoices.csv --payments examples/payments.csv --out demo-output
```

On Windows, use `py -3` instead of `python` if needed. Choose a new output directory on every run. Open reconciliation.csv and findings.csv in a spreadsheet application. The examples are entirely fictional.

Optional installation from this source directory (requires packaging tools):

```bash
python -m pip install .
telvora-reconcile --invoices examples/invoices.csv --payments examples/payments.csv --out demo-output-2
```

## Input format

UTF-8 CSV with a header. Amounts are nonnegative decimal numbers with up to two decimal places; don't include symbols or thousands separators. Use separate files for receivables and payables. The toolkit assumes one ledger and one unique invoice per party, invoice reference and currency.

**Invoices**: party, invoice_id, currency, net, vat_rate, vat, gross.

**Payments**: payment_id, party, invoice_id, currency, amount.

Multiple payments can target the same invoice. A payment that covers several invoices must first be split into uniquely identified allocations in the input. Duplicate invoice or payment keys are held out entirely, not arbitrarily deduplicated. Exact matching is case-insensitive; no fuzzy matching or automatic allocation.

The VAT rate is explicit, as a percentage (e.g. 5 means 5%, 0 means 0%). Arithmetic uses Decimal and rounds half-up to two decimals. A discrepancy does not itself prove a tax error: transaction-specific, line-level or jurisdiction-specific rounding may differ. The tool does not determine tax rates or eligibility, validate tax registration, prepare returns or provide tax advice. Verify flagged rows with source documents.

## Outputs

- **reconciliation.csv** — original invoice gross, matched payments, outstanding balance, and status (PAID, PARTIAL, UNPAID, OVERPAID).
- **findings.csv** — duplicate, invalid, unmatched, overpayment and arithmetic exceptions. Invoice totals with VAT findings still appear in the reconciliation; review findings before relying on balances.
- **summary.json** — reconciliation and exception counts, not a financial statement.

The original input files are not modified. No data is uploaded or sent to a server. Treat output files as confidential if you use real records.

## Tests

```bash
python -m unittest discover -s tests -v
```

## Limitations and roadmap

This is an early version, not a complete accounting system. Credit notes, negative payments, multi-currency conversion, bank statement imports, multi-invoice allocation, multiple ledger entities and fuzzy matching are not supported. A CLI is the only interface at present. Potential future improvements: explicit allocation mapping, a browser-based local interface, configurable currencies/rounding, and anonymized real-world test fixtures. Contributions and bug reports are welcome.

See CONTRIBUTING.md, SECURITY.md and LICENSE. No adoption or usage metrics are claimed for this initial release.
