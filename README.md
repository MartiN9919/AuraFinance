# AuraFinance — Premium Personal Finance & Budget Tracker

AuraFinance is a sleek, modern, single-page application (SPA) designed to help individuals monitor their financial health, manage budgets, track transactions, and fund their savings goals in real-time. Built with a Flask backend, SQLite database, and vanilla CSS/JS styling, the project balances rich aesthetics (glassmorphism, subtle glows) with reliable analytics.

---
<img width="974" height="536" alt="image" src="https://github.com/user-attachments/assets/44c82a8c-3231-441d-aff7-8335b60b4103" />

## ✨ Features

### 1. Unified Dashboard
* **KPI Metrics**: Real-time summary of net balance, monthly income, monthly expenses, and overall savings rate.
* **Interactive Visualization**: Line charts for income vs. expense trend lines (last 30 active days) and category spending doughnut charts powered by Chart.js.
* **Snapshots**: Live previews of recent activity and budget thresholds.

### 2. Transaction Management (SPA Pane)
* **Comprehensive Tracking**: Complete record history with custom category badges and description support.
* **Full CRUD Operations**: Create new records, delete entries, and inline edit existing transactions directly through modal transitions.
* **Advanced Filters**: Search records instantly by text descriptions, entry type (income vs. expense), categories, or start/end date ranges.
* **Data Exporters**: Instantly download filtered transaction lists into **CSV** (UTF-8 formatted with BOM to support multi-language characters) or **JSON** files.

### 3. Category Budgets & Financial Advisor
* **Budget Limits**: Define monthly caps on expenses per category (Housing, Groceries, Entertainment, Transport, Utilities, Dining Out, Other Expense).
* **Threshold Bars**: Color-changing progress indicators (Green < 75%, Orange < 100%, Pink/Red >= 100%).
* **Budget Advisor**: Built-in intelligence summarizing budget standings, alerting you on overdrawn categories, and warning you when limits are approaching.

### 4. Savings Goals Tracker
* **Milestone Meters**: Track specific target sums (e.g., *Emergency Fund*, *New Laptop*, *Summer Vacation*).
* **Dynamic Analytics**: Automated percentage completion displays and remaining balance tallies.

---

## 🛠️ Technology Stack
* **Backend**: Python 3, Flask (REST APIs, SQLite Client, hot-reloading)
* **Database**: SQLite3 (automatically initialized and seeded with 30-day sandbox transactions, budgets, and savings goals)
* **Frontend**: HTML5, Vanilla CSS3 (custom variables, keyframe animations, glassmorphism, responsive grids), Vanilla JS, Chart.js (CDN), FontAwesome (Iconsets)

---

## 🚀 Setup and Installation

### Prerequisites
Make sure you have Python 3 installed on your system.

### 1. Clone or Extract Project
Navigate to the directory containing the project:
```bash
cd agy-cli-projects
```

### 2. Install Dependencies
Install Flask (SQLite is included with Python's standard library):
```bash
pip install flask
```

### 3. Run the Server
Launch the Flask development server:
```bash
python app.py
```

### 4. Open in Your Browser
Visit the application local address:
```text
http://127.0.0.1:5000
```

---

## 📊 Database Schema

SQLite databases (`finance.db`) are automatically created and initialized with the following structure:

### `transactions`
| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | INTEGER | Primary Key (Autoincrement) |
| `amount` | REAL | Transaction value (must be positive) |
| `category` | TEXT | Category name |
| `type` | TEXT | Type of flow (`income` or `expense`) |
| `date` | TEXT | Record date (`YYYY-MM-DD` format) |
| `description`| TEXT | Description (Optional) |

### `budgets`
| Field | Type | Description |
| :--- | :--- | :--- |
| `category` | TEXT | Primary Key (Category name) |
| `limit_amount`| REAL | Monthly cap value |

### `savings_goals`
| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | INTEGER | Primary Key (Autoincrement) |
| `name` | TEXT | Goal name |
| `target_amount`| REAL | Goal amount target |
| `current_amount`| REAL | Currently saved amount |
| `target_date` | TEXT | Goal date (`YYYY-MM-DD` format) |

---

## ⚙️ REST API Reference

| Endpoint | Method | Description |
| :--- | :---: | :--- |
| `/` | GET | Serves the HTML frontend interface. |
| `/api/summary` | GET | Returns balance counters, savings rates, doughnut breakdown, and trend coordinates. |
| `/api/transactions` | GET | Retrieves list of all transactions ordered by latest date. |
| `/api/transactions` | POST | Inserts a new transaction record. |
| `/api/transactions/<id>` | PUT | Edits an existing transaction's details. |
| `/api/transactions/<id>` | DELETE| Removes a transaction record. |
| `/api/budgets` | GET | Retrieves monthly budget limits and total spending per category. |
| `/api/budgets` | POST | Creates or updates a budget cap limit. |
| `/api/savings_goals` | GET | Retrieves list of all savings goals ordered by target date. |
| `/api/savings_goals` | POST | Inserts a new savings goal. |
| `/api/savings_goals/<id>`| PUT | Updates an existing savings goal. |
| `/api/savings_goals/<id>`| DELETE| Deletes a savings goal record. |

---

## 🧪 Testing Suite
A comprehensive unit test suite is included to verify all backend API operations, database initialization, and validation criteria.

Run the test suite:
```bash
python test_app.py
```

You should see output similar to this:
```text
Ran 9 tests in 0.625s

OK
```
