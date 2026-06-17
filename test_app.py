import unittest
import os
import tempfile
import sqlite3
import json
from datetime import datetime
import app  # Import our Flask app

class FinanceTrackerTestCase(unittest.TestCase):
    def setUp(self):
        # Configure a temporary database file
        self.db_fd, self.db_path = tempfile.mkstemp()
        app.DB_FILE = self.db_path
        
        # Enable testing mode in Flask
        app.app.config['TESTING'] = True
        self.client = app.app.test_client()
        
        # Initialize the test database schema
        app.init_db()

    def tearDown(self):
        # Close and unlink the temporary database file
        os.close(self.db_fd)
        os.unlink(self.db_path)

    def test_index_route(self):
        """Test that index route returns 200 and loads HTML template."""
        response = self.client.get('/')
        self.assertEqual(response.status_code, 200)
        self.assertIn(b'AuraFinance', response.data)

    def test_get_transactions(self):
        """Test GET /api/transactions returns seeded transactions."""
        response = self.client.get('/api/transactions')
        self.assertEqual(response.status_code, 200)
        data = json.loads(response.data.decode('utf-8'))
        self.assertIsInstance(data, list)
        self.assertGreater(len(data), 0)
        # Check keys of transaction
        tx = data[0]
        self.assertIn('amount', tx)
        self.assertIn('category', tx)
        self.assertIn('type', tx)
        self.assertIn('date', tx)
        self.assertIn('description', tx)

    def test_add_transaction_success(self):
        """Test POST /api/transactions creates a transaction successfully."""
        payload = {
            'amount': 150.50,
            'category': 'Groceries',
            'type': 'expense',
            'date': '2026-06-17',
            'description': 'Weekly market shopping'
        }
        response = self.client.post('/api/transactions', 
                                   data=json.dumps(payload),
                                   content_type='application/json')
        self.assertEqual(response.status_code, 201)
        data = json.loads(response.data.decode('utf-8'))
        self.assertIn('id', data)
        self.assertEqual(data['amount'], 150.50)
        self.assertEqual(data['category'], 'Groceries')
        self.assertEqual(data['type'], 'expense')
        self.assertEqual(data['date'], '2026-06-17')
        self.assertEqual(data['description'], 'Weekly market shopping')

    def test_add_transaction_validation(self):
        """Test validation checks on adding transactions."""
        # 1. Missing fields
        payload = {'amount': 100}
        response = self.client.post('/api/transactions', 
                                   data=json.dumps(payload),
                                   content_type='application/json')
        self.assertEqual(response.status_code, 400)
        
        # 2. Negative amount
        payload = {
            'amount': -10.0,
            'category': 'Dining Out',
            'type': 'expense',
            'date': '2026-06-17'
        }
        response = self.client.post('/api/transactions', 
                                   data=json.dumps(payload),
                                   content_type='application/json')
        self.assertEqual(response.status_code, 400)

        # 3. Invalid date format
        payload = {
            'amount': 50.0,
            'category': 'Dining Out',
            'type': 'expense',
            'date': '17-06-2026'
        }
        response = self.client.post('/api/transactions', 
                                   data=json.dumps(payload),
                                   content_type='application/json')
        self.assertEqual(response.status_code, 400)

        # 4. Invalid transaction type
        payload = {
            'amount': 50.0,
            'category': 'Dining Out',
            'type': 'investment',
            'date': '2026-06-17'
        }
        response = self.client.post('/api/transactions', 
                                   data=json.dumps(payload),
                                   content_type='application/json')
        self.assertEqual(response.status_code, 400)

    def test_update_transaction_success(self):
        """Test PUT /api/transactions/<id> updates fields successfully."""
        # Create a transaction to update
        payload = {
            'amount': 100.0,
            'category': 'Entertainment',
            'type': 'expense',
            'date': '2026-06-17',
            'description': 'Movie night'
        }
        post_response = self.client.post('/api/transactions', 
                                        data=json.dumps(payload),
                                        content_type='application/json')
        tx_id = json.loads(post_response.data.decode('utf-8'))['id']
        
        # Update details
        update_payload = {
            'amount': 120.0,
            'category': 'Entertainment',
            'type': 'expense',
            'date': '2026-06-18',
            'description': 'IMAX Movie night'
        }
        put_response = self.client.put(f'/api/transactions/{tx_id}', 
                                      data=json.dumps(update_payload),
                                      content_type='application/json')
        self.assertEqual(put_response.status_code, 200)
        data = json.loads(put_response.data.decode('utf-8'))
        self.assertEqual(data['amount'], 120.0)
        self.assertEqual(data['date'], '2026-06-18')
        self.assertEqual(data['description'], 'IMAX Movie night')

    def test_delete_transaction(self):
        """Test DELETE /api/transactions/<id> removes the entry."""
        # Create a transaction
        payload = {
            'amount': 30.0,
            'category': 'Transport',
            'type': 'expense',
            'date': '2026-06-17'
        }
        post_response = self.client.post('/api/transactions', 
                                        data=json.dumps(payload),
                                        content_type='application/json')
        tx_id = json.loads(post_response.data.decode('utf-8'))['id']
        
        # Delete it
        del_response = self.client.delete(f'/api/transactions/{tx_id}')
        self.assertEqual(del_response.status_code, 200)
        
        # Verify it is deleted (404 on subsequent deletes)
        del_response_again = self.client.delete(f'/api/transactions/{tx_id}')
        self.assertEqual(del_response_again.status_code, 404)

    def test_get_and_set_budgets(self):
        """Test GET /api/budgets and POST /api/budgets endpoints."""
        # Update a category budget
        payload = {
            'category': 'Groceries',
            'limit_amount': 750.0
        }
        post_response = self.client.post('/api/budgets', 
                                        data=json.dumps(payload),
                                        content_type='application/json')
        self.assertEqual(post_response.status_code, 200)
        
        # Retrieve budgets
        get_response = self.client.get('/api/budgets')
        self.assertEqual(get_response.status_code, 200)
        data = json.loads(get_response.data.decode('utf-8'))
        self.assertIn('Groceries', data)
        self.assertEqual(data['Groceries']['limit'], 750.0)

    def test_savings_goals_crud(self):
        """Test full CRUD cycle for savings goals."""
        # 1. Create a goal (POST)
        payload = {
            'name': 'Tesla Roadster',
            'target_amount': 200000.0,
            'current_amount': 50000.0,
            'target_date': '2030-12-31'
        }
        post_response = self.client.post('/api/savings_goals', 
                                        data=json.dumps(payload),
                                        content_type='application/json')
        self.assertEqual(post_response.status_code, 201)
        goal_id = json.loads(post_response.data.decode('utf-8'))['id']
        
        # 2. Get goals (GET)
        get_response = self.client.get('/api/savings_goals')
        self.assertEqual(get_response.status_code, 200)
        goals = json.loads(get_response.data.decode('utf-8'))
        goal_names = [g['name'] for g in goals]
        self.assertIn('Tesla Roadster', goal_names)
        
        # 3. Update goal (PUT)
        update_payload = {
            'name': 'Tesla Roadster Model S',
            'target_amount': 220000.0,
            'current_amount': 60000.0,
            'target_date': '2030-12-31'
        }
        put_response = self.client.put(f'/api/savings_goals/{goal_id}', 
                                      data=json.dumps(update_payload),
                                      content_type='application/json')
        self.assertEqual(put_response.status_code, 200)
        updated_goal = json.loads(put_response.data.decode('utf-8'))
        self.assertEqual(updated_goal['name'], 'Tesla Roadster Model S')
        self.assertEqual(updated_goal['target_amount'], 220000.0)
        self.assertEqual(updated_goal['current_amount'], 60000.0)
        
        # 4. Delete goal (DELETE)
        del_response = self.client.delete(f'/api/savings_goals/{goal_id}')
        self.assertEqual(del_response.status_code, 200)

    def test_summary_data(self):
        """Test GET /api/summary computes fields correctly."""
        response = self.client.get('/api/summary')
        self.assertEqual(response.status_code, 200)
        data = json.loads(response.data.decode('utf-8'))
        
        self.assertIn('total_balance', data)
        self.assertIn('total_income', data)
        self.assertIn('total_expense', data)
        self.assertIn('month_income', data)
        self.assertIn('month_expense', data)
        self.assertIn('savings_rate', data)
        self.assertIn('category_expenses', data)
        self.assertIn('timeline', data)
        
        # Check timeline list lengths
        self.assertEqual(len(data['timeline']['dates']), len(data['timeline']['income']))
        self.assertEqual(len(data['timeline']['dates']), len(data['timeline']['expense']))

if __name__ == '__main__':
    unittest.main()
