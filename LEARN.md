# Learn coding with Telvora

This hands-on path assumes no programming experience. Use fictional records only. The goal is to understand, test and improve the reconciliation toolkit, not to change official accounting records.

## Start on Windows 11

Install Python 3 and Visual Studio Code from their official websites if you do not already have them. During Python setup, enable the option to add Python to PATH if offered. Open a folder in VS Code, then open Terminal > New Terminal. Run `py --version` to check Python. No paid tools are needed.

For the repository, Git is useful later. Install it from https://git-scm.com/ and use `git clone https://github.com/techh23/telvora-open-accounting.git` in a terminal. Alternatively, download the repository ZIP from GitHub and extract it locally.

## Lesson 1 — Variables and calculations

Create a file named `lesson1.py` outside the source repository, and type:

```python
invoice = 1050
payment = 800
balance = invoice - payment
print("Outstanding (AED):", balance)
```

In the terminal opened in the same folder, run `py lesson1.py`. On macOS or Linux, use `python3 lesson1.py`. Expected output: `Outstanding (AED): 250`.

- Variables store values.
- The equals sign assigns a value to a variable.
- Subtraction calculates the balance.
- print shows the result.

Exercise: change the invoice to 2500 and the payment to 1750. Predict the result before running the program.

## Lesson 2 — Decisions

```python
if balance == 0:
    print("PAID")
elif balance < 0:
    print("OVERPAID")
elif payment == 0:
    print("UNPAID")
else:
    print("PARTIAL")
```

Append this to lesson1.py. Indentation matters in Python. A single equals sign assigns; two equals signs compare. Run the code with fully paid, unpaid, partially paid and overpaid examples. Decide what should happen if the invoice is zero.

## Learning roadmap

| Week | Topic | Practical task |
|---|---|---|
| 1 | Python variables, arithmetic, conditions | Calculate an invoice balance and payment status |
| 2 | Lists, loops, functions | Calculate balances for several fictional invoices |
| 3 | CSV and dictionaries | Read a sample invoice register and validate headers |
| 4 | Tests and debugging | Predict results and write tests for edge cases |
| 5 | Git and GitHub | Create a branch, commit a small change and open a pull request |
| 6 | HTML and CSS | Understand the layout of the browser workspace |
| 7 | JavaScript and DOM events | Connect a button to a calculation |
| 8 | End-to-end workflow | Test a synthetic import and document a small improvement |

Use the Python CLI and browser tests in the README to check your work. The real toolkit uses exact decimal or integer-cent arithmetic, not floating-point money calculations. Never upload real customer records, bank statements, credentials or tax identifiers. The exercises are educational; they are not a substitute for accounting review.

## First contribution

Read [CONTRIBUTING.md](CONTRIBUTING.md), select a genuine task from [open issues](https://github.com/techh23/telvora-open-accounting/issues), explain the intended improvement and test it. A documentation correction or an additional meaningful regression test is an excellent first contribution. Keep pull requests focused and transparent; do not create artificial activity or duplicate submissions.

Official free resources: [Python tutorial](https://docs.python.org/3/tutorial/), [GitHub Skills](https://skills.github.com/), [MDN Learn Web Development](https://developer.mozilla.org/en-US/docs/Learn_web_development).
