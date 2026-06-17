import sqlite3
import os
from flask import Flask, jsonify, request, render_template
from datetime import datetime

app = Flask(__name__)
DB_FILE = 'finance.db'

def get_db_connection():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    # Create tables
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            amount REAL NOT NULL,
            category TEXT NOT NULL,
            type TEXT NOT NULL, -- 'income' or 'expense'
            date TEXT NOT NULL, -- YYYY-MM-DD
            description TEXT
        )
    ''')
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS budgets (
            category TEXT PRIMARY KEY,
            limit_amount REAL NOT NULL
        )
    ''')
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS savings_goals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            target_amount REAL NOT NULL,
            current_amount REAL NOT NULL DEFAULT 0.0,
            target_date TEXT NOT NULL -- YYYY-MM-DD
        )
    ''')
    
    conn.commit()
    
    # Check if we need to seed initial data for demonstration
    cursor.execute('SELECT COUNT(*) FROM transactions')
    if cursor.fetchone()[0] == 0:
        # Seed default budgets
        default_budgets = [
            ('Housing', 1200.0),
            ('Groceries', 500.0),
            ('Entertainment', 300.0),
            ('Transport', 200.0),
            ('Utilities', 250.0),
            ('Dining Out', 400.0),
            ('Other Expense', 300.0)
        ]
        cursor.executemany(
            'INSERT OR IGNORE INTO budgets (category, limit_amount) VALUES (?, ?)',
            default_budgets
        )
        
        # Seed default transactions for the past 30 days
        # We'll use current year and month for seeding to make it look active today
        curr_year = datetime.now().strftime('%Y')
        curr_month = datetime.now().strftime('%m')
        
        sample_transactions = [
            (3200.00, 'Salary', 'income', f'{curr_year}-{curr_month}-01', 'Monthly Salary paycheck'),
            (450.00, 'Freelance', 'income', f'{curr_year}-{curr_month}-10', 'Web Design Project'),
            (1000.00, 'Housing', 'expense', f'{curr_year}-{curr_month}-02', 'Monthly Rent payment'),
            (124.50, 'Groceries', 'expense', f'{curr_year}-{curr_month}-03', 'Weekly grocery shopping'),
            (89.20, 'Utilities', 'expense', f'{curr_year}-{curr_month}-04', 'Electricity & Gas bill'),
            (45.00, 'Transport', 'expense', f'{curr_year}-{curr_month}-05', 'Gas refill'),
            (65.00, 'Dining Out', 'expense', f'{curr_year}-{curr_month}-06', 'Dinner with team'),
            (150.00, 'Entertainment', 'expense', f'{curr_year}-{curr_month}-08', 'Concert tickets'),
            (115.30, 'Groceries', 'expense', f'{curr_year}-{curr_month}-10', 'Supermarket visit'),
            (45.00, 'Transport', 'expense', f'{curr_year}-{curr_month}-12', 'Uber rides'),
            (35.00, 'Utilities', 'expense', f'{curr_year}-{curr_month}-15', 'Water bill'),
            (78.90, 'Dining Out', 'expense', f'{curr_year}-{curr_month}-18', 'Friday night sushi'),
            (210.00, 'Groceries', 'expense', f'{curr_year}-{curr_month}-20', 'Organic food market'),
            (120.00, 'Entertainment', 'expense', f'{curr_year}-{curr_month}-22', 'Streaming services and gaming'),
            (50.00, 'Transport', 'expense', f'{curr_year}-{curr_month}-24', 'Train pass renewal'),
            (110.00, 'Utilities', 'expense', f'{curr_year}-{curr_month}-25', 'Internet & Phone bill'),
            (145.00, 'Dining Out', 'expense', f'{curr_year}-{curr_month}-26', 'Birthday celebration dinner'),
            (85.00, 'Investments', 'income', f'{curr_year}-{curr_month}-15', 'Stock dividends')
        ]
        cursor.executemany(
            'INSERT INTO transactions (amount, category, type, date, description) VALUES (?, ?, ?, ?, ?)',
            sample_transactions
        )
        
        conn.commit()
        
    # Seed default savings goals independently if savings_goals is empty
    cursor.execute('SELECT COUNT(*) FROM savings_goals')
    if cursor.fetchone()[0] == 0:
        curr_year = datetime.now().strftime('%Y')
        default_goals = [
            ('Emergency Fund', 5000.0, 2500.0, f'{curr_year}-12-31'),
            ('New Laptop', 1500.0, 600.0, f'{curr_year}-10-15'),
            ('Summer Vacation', 3000.0, 1200.0, f'{curr_year}-08-15')
        ]
        cursor.executemany(
            'INSERT INTO savings_goals (name, target_amount, current_amount, target_date) VALUES (?, ?, ?, ?)',
            default_goals
        )
        conn.commit()
        
    conn.close()

# Initialize the DB before starting Flask
init_db()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/transactions', methods=['GET'])
def get_transactions():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM transactions ORDER BY date DESC, id DESC')
    rows = cursor.fetchall()
    transactions = [dict(row) for row in rows]
    conn.close()
    return jsonify(transactions)

@app.route('/api/transactions', methods=['POST'])
def add_transaction():
    data = request.get_json()
    
    # Validation
    if not data or 'amount' not in data or 'category' not in data or 'type' not in data or 'date' not in data:
        return jsonify({'error': 'Missing required fields'}), 400
        
    try:
        amount = float(data['amount'])
        if amount <= 0:
            return jsonify({'error': 'Amount must be positive'}), 400
    except ValueError:
        return jsonify({'error': 'Invalid amount value'}), 400
        
    category = data['category'].strip()
    trans_type = data['type'].lower().strip()
    date_str = data['date'].strip()
    description = data.get('description', '').strip()
    
    if trans_type not in ['income', 'expense']:
        return jsonify({'error': 'Type must be either income or expense'}), 400
        
    try:
        datetime.strptime(date_str, '%Y-%m-%d')
    except ValueError:
        return jsonify({'error': 'Date must be in YYYY-MM-DD format'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        'INSERT INTO transactions (amount, category, type, date, description) VALUES (?, ?, ?, ?, ?)',
        (amount, category, trans_type, date_str, description)
    )
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    
    return jsonify({
        'id': new_id,
        'amount': amount,
        'category': category,
        'type': trans_type,
        'date': date_str,
        'description': description
    }), 201

@app.route('/api/transactions/<int:item_id>', methods=['DELETE'])
def delete_transaction(item_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM transactions WHERE id = ?', (item_id,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return jsonify({'error': 'Transaction not found'}), 404
        
    cursor.execute('DELETE FROM transactions WHERE id = ?', (item_id,))
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'message': f'Transaction {item_id} deleted.'})

@app.route('/api/budgets', methods=['GET'])
def get_budgets():
    # Calculate spending per category for the current month
    curr_year_month = datetime.now().strftime('%Y-%m')
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Get all limits
    cursor.execute('SELECT category, limit_amount FROM budgets')
    budgets_dict = {row['category']: {'limit': row['limit_amount'], 'spent': 0.0} for row in cursor.fetchall()}
    
    # Get spending for current month grouped by category
    cursor.execute('''
        SELECT category, SUM(amount) as total_spent 
        FROM transactions 
        WHERE type = 'expense' AND date LIKE ? 
        GROUP BY category
    ''', (f'{curr_year_month}%',))
    
    for row in cursor.fetchall():
        cat = row['category']
        if cat in budgets_dict:
            budgets_dict[cat]['spent'] = row['total_spent']
        else:
            # We have spending on a category that doesn't have a specific limit in the budgets table yet
            # We can create a default budget limit of 0 (unlimited/not set) or skip/add it
            budgets_dict[cat] = {'limit': 0.0, 'spent': row['total_spent']}
            
    conn.close()
    return jsonify(budgets_dict)

@app.route('/api/budgets', methods=['POST'])
def set_budget():
    data = request.get_json()
    if not data or 'category' not in data or 'limit_amount' not in data:
        return jsonify({'error': 'Missing required fields'}), 400
        
    try:
        limit_amount = float(data['limit_amount'])
        if limit_amount < 0:
            return jsonify({'error': 'Limit amount cannot be negative'}), 400
    except ValueError:
        return jsonify({'error': 'Invalid limit amount'}), 400
        
    category = data['category'].strip()
    
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        'INSERT OR REPLACE INTO budgets (category, limit_amount) VALUES (?, ?)',
        (category, limit_amount)
    )
    conn.commit()
    conn.close()
    
    return jsonify({'category': category, 'limit_amount': limit_amount})

@app.route('/api/summary', methods=['GET'])
def get_summary():
    curr_year_month = datetime.now().strftime('%Y-%m')
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # 1. Total income, expense, and balance (All-time or overall summary)
    cursor.execute("SELECT SUM(amount) FROM transactions WHERE type = 'income'")
    total_income = cursor.fetchone()[0] or 0.0
    
    cursor.execute("SELECT SUM(amount) FROM transactions WHERE type = 'expense'")
    total_expense = cursor.fetchone()[0] or 0.0
    
    total_balance = total_income - total_expense
    
    # 2. Current Month specific totals
    cursor.execute("SELECT SUM(amount) FROM transactions WHERE type = 'income' AND date LIKE ?", (f'{curr_year_month}%',))
    month_income = cursor.fetchone()[0] or 0.0
    
    cursor.execute("SELECT SUM(amount) FROM transactions WHERE type = 'expense' AND date LIKE ?", (f'{curr_year_month}%',))
    month_expense = cursor.fetchone()[0] or 0.0
    
    # Savings rate for current month
    savings_rate = 0.0
    if month_income > 0:
        savings_rate = ((month_income - month_expense) / month_income) * 100
        if savings_rate < 0:
            savings_rate = 0.0
            
    # 3. Expense Breakdown by Category (Current month)
    cursor.execute('''
        SELECT category, SUM(amount) as value 
        FROM transactions 
        WHERE type = 'expense' AND date LIKE ? 
        GROUP BY category
    ''', (f'{curr_year_month}%',))
    category_expenses = [dict(row) for row in cursor.fetchall()]
    
    # 4. Timeline (daily sum for last 30 days)
    # We want a list of dates and the corresponding daily income and daily expense
    cursor.execute('''
        SELECT date, 
               SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income,
               SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expense
        FROM transactions 
        GROUP BY date 
        ORDER BY date DESC 
        LIMIT 30
    ''')
    timeline_rows = cursor.fetchall()
    # Reverse to make it chronological (ASC) for Chart.js
    timeline_rows = list(reversed(timeline_rows))
    timeline = {
        'dates': [row['date'] for row in timeline_rows],
        'income': [row['income'] for row in timeline_rows],
        'expense': [row['expense'] for row in timeline_rows]
    }
    
    conn.close()
    
    return jsonify({
        'total_balance': total_balance,
        'total_income': total_income,
        'total_expense': total_expense,
        'month_income': month_income,
        'month_expense': month_expense,
        'savings_rate': round(savings_rate, 2),
        'category_expenses': category_expenses,
        'timeline': timeline
    })

@app.route('/api/transactions/<int:item_id>', methods=['PUT'])
def update_transaction(item_id):
    data = request.get_json()
    
    # Validation
    if not data or 'amount' not in data or 'category' not in data or 'type' not in data or 'date' not in data:
        return jsonify({'error': 'Missing required fields'}), 400
        
    try:
        amount = float(data['amount'])
        if amount <= 0:
            return jsonify({'error': 'Amount must be positive'}), 400
    except ValueError:
        return jsonify({'error': 'Invalid amount value'}), 400
        
    category = data['category'].strip()
    trans_type = data['type'].lower().strip()
    date_str = data['date'].strip()
    description = data.get('description', '').strip()
    
    if trans_type not in ['income', 'expense']:
        return jsonify({'error': 'Type must be either income or expense'}), 400
        
    try:
        datetime.strptime(date_str, '%Y-%m-%d')
    except ValueError:
        return jsonify({'error': 'Date must be in YYYY-MM-DD format'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM transactions WHERE id = ?', (item_id,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return jsonify({'error': 'Transaction not found'}), 404
        
    cursor.execute('''
        UPDATE transactions 
        SET amount = ?, category = ?, type = ?, date = ?, description = ? 
        WHERE id = ?
    ''', (amount, category, trans_type, date_str, description, item_id))
    conn.commit()
    conn.close()
    
    return jsonify({
        'id': item_id,
        'amount': amount,
        'category': category,
        'type': trans_type,
        'date': date_str,
        'description': description
    })

@app.route('/api/savings_goals', methods=['GET'])
def get_savings_goals():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM savings_goals ORDER BY target_date ASC')
    rows = cursor.fetchall()
    goals = [dict(row) for row in rows]
    conn.close()
    return jsonify(goals)

@app.route('/api/savings_goals', methods=['POST'])
def add_savings_goal():
    data = request.get_json()
    if not data or 'name' not in data or 'target_amount' not in data or 'target_date' not in data:
        return jsonify({'error': 'Missing required fields'}), 400
        
    try:
        target_amount = float(data['target_amount'])
        if target_amount <= 0:
            return jsonify({'error': 'Target amount must be positive'}), 400
    except ValueError:
        return jsonify({'error': 'Invalid target amount'}), 400
        
    try:
        current_amount = float(data.get('current_amount', 0.0))
        if current_amount < 0:
            return jsonify({'error': 'Current amount cannot be negative'}), 400
    except ValueError:
        return jsonify({'error': 'Invalid current amount'}), 400
        
    name = data['name'].strip()
    target_date = data['target_date'].strip()
    
    try:
        datetime.strptime(target_date, '%Y-%m-%d')
    except ValueError:
        return jsonify({'error': 'Date must be in YYYY-MM-DD format'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO savings_goals (name, target_amount, current_amount, target_date)
        VALUES (?, ?, ?, ?)
    ''', (name, target_amount, current_amount, target_date))
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    
    return jsonify({
        'id': new_id,
        'name': name,
        'target_amount': target_amount,
        'current_amount': current_amount,
        'target_date': target_date
    }), 201

@app.route('/api/savings_goals/<int:goal_id>', methods=['PUT'])
def update_savings_goal(goal_id):
    data = request.get_json()
    if not data or 'name' not in data or 'target_amount' not in data or 'target_date' not in data:
        return jsonify({'error': 'Missing required fields'}), 400
        
    try:
        target_amount = float(data['target_amount'])
        if target_amount <= 0:
            return jsonify({'error': 'Target amount must be positive'}), 400
    except ValueError:
        return jsonify({'error': 'Invalid target amount'}), 400
        
    try:
        current_amount = float(data.get('current_amount', 0.0))
        if current_amount < 0:
            return jsonify({'error': 'Current amount cannot be negative'}), 400
    except ValueError:
        return jsonify({'error': 'Invalid current amount'}), 400
        
    name = data['name'].strip()
    target_date = data['target_date'].strip()
    
    try:
        datetime.strptime(target_date, '%Y-%m-%d')
    except ValueError:
        return jsonify({'error': 'Date must be in YYYY-MM-DD format'}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute('SELECT * FROM savings_goals WHERE id = ?', (goal_id,))
    if not cursor.fetchone():
        conn.close()
        return jsonify({'error': 'Savings goal not found'}), 404
        
    cursor.execute('''
        UPDATE savings_goals 
        SET name = ?, target_amount = ?, current_amount = ?, target_date = ?
        WHERE id = ?
    ''', (name, target_amount, current_amount, target_date, goal_id))
    conn.commit()
    conn.close()
    
    return jsonify({
        'id': goal_id,
        'name': name,
        'target_amount': target_amount,
        'current_amount': current_amount,
        'target_date': target_date
    })

@app.route('/api/savings_goals/<int:goal_id>', methods=['DELETE'])
def delete_savings_goal(goal_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM savings_goals WHERE id = ?', (goal_id,))
    if not cursor.fetchone():
        conn.close()
        return jsonify({'error': 'Savings goal not found'}), 404
        
    cursor.execute('DELETE FROM savings_goals WHERE id = ?', (goal_id,))
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'message': f'Savings goal {goal_id} deleted.'})

if __name__ == '__main__':
    app.run(debug=True, port=5000)
