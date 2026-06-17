// Global state
let trendChart = null;
let categoryChart = null;
let allTransactions = [];
let savingsGoals = [];
let activeTab = 'dashboard';
let editingTransactionId = null;
let editingGoalId = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    // Set default date in transaction form to today
    document.getElementById('date').value = new Date().toISOString().split('T')[0];
    document.getElementById('goal-date').value = new Date().toISOString().split('T')[0];
    
    // Setup Navigation Tabs
    setupTabNavigation();
    
    // Load Data
    loadDashboardData();
    
    // Setup Modal Event Listeners
    setupModals();
    
    // Setup Event Listeners for Forms, Filters, Exports
    setupForms();
    setupFilters();
    setupExports();
});

// Toast Notifications Helper
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    const icon = type === 'success' 
        ? '<i class="fa-solid fa-circle-check"></i>' 
        : '<i class="fa-solid fa-circle-exclamation"></i>';
        
    toast.innerHTML = `
        ${icon}
        <span>${message}</span>
    `;
    
    container.appendChild(toast);
    
    // Trigger animation
    setTimeout(() => toast.classList.add('show'), 10);
    
    // Remove after 4 seconds
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400);
    }, 4000);
}

// Fetch all dashboard data
async function loadDashboardData() {
    try {
        await Promise.all([
            fetchSummary(),
            fetchTransactions(),
            fetchBudgets(),
            fetchSavingsGoals()
        ]);
    } catch (error) {
        console.error('Error loading dashboard:', error);
        showToast('Failed to sync financial data', 'error');
    }
}

// Fetch summary metrics & update charts
async function fetchSummary() {
    const response = await fetch('/api/summary');
    if (!response.ok) throw new Error('Failed to fetch summary');
    
    const data = await response.json();
    
    // Update Stats Cards
    updateCounter('stat-balance', data.total_balance);
    updateCounter('stat-income', data.month_income);
    updateCounter('stat-expense', data.month_expense);
    
    // Update Savings Rate
    const savingsRate = data.savings_rate;
    document.getElementById('stat-savings-rate').innerText = `${savingsRate}%`;
    document.getElementById('savings-rate-bar').style.width = `${Math.min(savingsRate, 100)}%`;
    
    // Update charts
    renderTrendChart(data.timeline);
    renderCategoryChart(data.category_expenses);
}

// Fetch transactions and update lists
async function fetchTransactions() {
    const response = await fetch('/api/transactions');
    if (!response.ok) throw new Error('Failed to fetch transactions');
    
    allTransactions = await response.json();
    filterAndRenderTransactions();
}

// Fetch budgets and render lists
async function fetchBudgets() {
    const response = await fetch('/api/budgets');
    if (!response.ok) throw new Error('Failed to fetch budgets');
    
    const budgets = await response.json();
    renderBudgets(budgets);
}

// Fetch savings goals
async function fetchSavingsGoals() {
    try {
        const response = await fetch('/api/savings_goals');
        if (!response.ok) throw new Error('Failed to fetch goals');
        savingsGoals = await response.json();
        renderSavingsGoals();
    } catch (e) {
        console.error('Error fetching savings goals:', e);
    }
}

// Counter UI helper
function updateCounter(elementId, targetValue) {
    const el = document.getElementById(elementId);
    if (!el) return;
    
    const formatted = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(targetValue);
    
    el.innerText = formatted;
}

// Render line chart with gradient fills
function renderTrendChart(timeline) {
    const ctx = document.getElementById('trendChart').getContext('2d');
    
    if (trendChart) {
        trendChart.destroy();
    }
    
    const incomeGrad = ctx.createLinearGradient(0, 0, 0, 300);
    incomeGrad.addColorStop(0, 'rgba(16, 185, 129, 0.25)');
    incomeGrad.addColorStop(1, 'rgba(16, 185, 129, 0.0)');
    
    const expenseGrad = ctx.createLinearGradient(0, 0, 0, 300);
    expenseGrad.addColorStop(0, 'rgba(244, 63, 94, 0.25)');
    expenseGrad.addColorStop(1, 'rgba(244, 63, 94, 0.0)');
    
    const labels = timeline.dates.map(dateStr => {
        const d = new Date(dateStr);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    });
    
    trendChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Income',
                    data: timeline.income,
                    borderColor: '#10b981',
                    borderWidth: 3,
                    backgroundColor: incomeGrad,
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#10b981',
                    pointHoverRadius: 6
                },
                {
                    label: 'Expenses',
                    data: timeline.expense,
                    borderColor: '#f43f5e',
                    borderWidth: 3,
                    backgroundColor: expenseGrad,
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#f43f5e',
                    pointHoverRadius: 6
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: {
                        color: '#94a3b8',
                        font: { family: 'Outfit', size: 12 }
                    }
                },
                tooltip: {
                    backgroundColor: '#0f172a',
                    titleColor: '#f8fafc',
                    bodyColor: '#94a3b8',
                    borderColor: 'rgba(255,255,255,0.08)',
                    borderWidth: 1,
                    padding: 10,
                    bodyFont: { family: 'Outfit' },
                    titleFont: { family: 'Outfit', weight: 'bold' }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255,255,255,0.03)' },
                    ticks: { color: '#94a3b8', font: { family: 'Outfit' } }
                },
                y: {
                    grid: { color: 'rgba(255,255,255,0.03)' },
                    ticks: {
                        color: '#94a3b8',
                        font: { family: 'Outfit' },
                        callback: function(value) {
                            return '$' + value;
                        }
                    }
                }
            }
        }
    });
}

// Render category spending doughnut chart
function renderCategoryChart(categories) {
    const ctx = document.getElementById('categoryChart').getContext('2d');
    
    if (categoryChart) {
        categoryChart.destroy();
    }
    
    if (categories.length === 0) {
        categoryChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['No Expenses'],
                datasets: [{
                    data: [1],
                    backgroundColor: ['rgba(255,255,255,0.05)'],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                }
            }
        });
        return;
    }
    
    const labels = categories.map(c => c.category);
    const dataValues = categories.map(c => c.value);
    
    const colors = [
        '#6366f1', // Indigo
        '#a855f7', // Purple
        '#ec4899', // Pink
        '#f59e0b', // Orange
        '#3b82f6', // Blue
        '#06b6d4', // Cyan
        '#10b981'  // Green
    ];
    
    categoryChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: dataValues,
                backgroundColor: colors.slice(0, labels.length),
                borderWidth: 2,
                borderColor: '#0f162a',
                hoverOffset: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '65%',
            plugins: {
                legend: {
                    position: 'right',
                    labels: {
                        color: '#94a3b8',
                        font: { family: 'Outfit', size: 12 },
                        padding: 15
                    }
                },
                tooltip: {
                    backgroundColor: '#0f172a',
                    bodyColor: '#f8fafc',
                    borderColor: 'rgba(255,255,255,0.08)',
                    borderWidth: 1,
                    padding: 10,
                    bodyFont: { family: 'Outfit', size: 13 },
                    callbacks: {
                        label: function(context) {
                            let label = context.label || '';
                            if (label) label += ': ';
                            if (context.raw !== null) {
                                label += new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(context.raw);
                            }
                            return label;
                        }
                    }
                }
            }
        }
    });
}

// Render dynamic budgets lists and advisor content
function renderBudgets(budgets) {
    const dashContainer = document.getElementById('dash-budget-list-container');
    const fullContainer = document.getElementById('full-budget-list-container');
    const advisorContainer = document.getElementById('budget-advisor-content');
    
    dashContainer.innerHTML = '';
    fullContainer.innerHTML = '';
    
    const sortedCategories = Object.keys(budgets).sort();
    const expenseCategories = ['Housing', 'Groceries', 'Entertainment', 'Transport', 'Utilities', 'Dining Out', 'Other Expense'];
    
    let renderedCount = 0;
    let warnings = [];
    let onTrack = [];
    
    sortedCategories.forEach(cat => {
        if (!expenseCategories.includes(cat)) return;
        
        const limit = budgets[cat].limit;
        const spent = budgets[cat].spent;
        
        if (limit === 0 && spent === 0) return;
        
        renderedCount++;
        
        let pct = 0;
        if (limit > 0) {
            pct = Math.round((spent / limit) * 100);
        }
        
        let barClass = 'bar-green';
        let statusClass = 'green';
        
        if (pct >= 100) {
            barClass = 'bar-red';
            statusClass = 'pink';
            warnings.push({ cat, limit, spent, diff: spent - limit, severity: 'exceeded' });
        } else if (pct >= 75) {
            barClass = 'bar-orange';
            statusClass = 'orange';
            warnings.push({ cat, limit, spent, rem: limit - spent, severity: 'warning', pct });
        } else {
            onTrack.push({ cat, pct });
        }
        
        const formattedSpent = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(spent);
        const formattedLimit = limit > 0 
            ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(limit)
            : 'No Limit';
            
        // Budget item HTML
        const budgetItemHTML = `
            <div class="budget-info">
                <span class="budget-cat-name">${cat}</span>
                <span class="budget-amt-desc">${formattedSpent} / ${formattedLimit}</span>
                <span class="budget-percent text-${statusClass}">${pct}%</span>
            </div>
            <div class="progress-bar-large">
                <div class="progress-bar-large-fill ${barClass}" style="width: ${Math.min(pct, 100)}%"></div>
            </div>
        `;
        
        // 1. Dashboard snapshot (render all limits)
        const dashItem = document.createElement('div');
        dashItem.className = 'budget-item';
        dashItem.innerHTML = budgetItemHTML;
        dashContainer.appendChild(dashItem);
        
        // 2. Full Budget page list
        const fullItem = document.createElement('div');
        fullItem.className = 'budget-item';
        fullItem.innerHTML = budgetItemHTML;
        fullContainer.appendChild(fullItem);
    });
    
    // Fallbacks for empty layouts
    if (renderedCount === 0) {
        const fallbackHTML = `<p class="text-muted text-center py-4">No active budgets configured. Set limits to monitor spending!</p>`;
        dashContainer.innerHTML = fallbackHTML;
        fullContainer.innerHTML = fallbackHTML;
        advisorContainer.innerHTML = `
            <div class="advisor-item">
                <i class="fa-solid fa-circle-info text-blue"></i>
                <div>
                    <strong>No Budgets Defined</strong>
                    <p>Setting up monthly limits for categories like Food, Transport, and Entertainment helps keep your expenses under control.</p>
                </div>
            </div>
        `;
        return;
    }
    
    // 3. Dynamic Budget Advisor recommendations
    let advisorHTML = '';
    
    if (warnings.length > 0) {
        warnings.forEach(w => {
            if (w.severity === 'exceeded') {
                advisorHTML += `
                    <div class="advisor-item">
                        <i class="fa-solid fa-circle-xmark text-pink"></i>
                        <div>
                            <strong>${w.cat} Budget Overdrawn</strong>
                            <p>You have exceeded your limit by <strong>$${Math.round(w.diff).toLocaleString()}</strong>. Consider pausing optional expenses in this category for the rest of the month.</p>
                        </div>
                    </div>
                `;
            } else {
                advisorHTML += `
                    <div class="advisor-item">
                        <i class="fa-solid fa-triangle-exclamation text-orange"></i>
                        <div>
                            <strong>${w.cat} Budget Close to Limit</strong>
                            <p>You have spent <strong>${w.pct}%</strong> of your limit. Only <strong>$${Math.round(w.rem).toLocaleString()}</strong> is left. Try to postpone non-essential purchases.</p>
                        </div>
                    </div>
                `;
            }
        });
    }
    
    if (onTrack.length > 0) {
        const topOnTrack = onTrack.slice(0, 3).map(o => o.cat).join(', ');
        advisorHTML += `
            <div class="advisor-item">
                <i class="fa-solid fa-circle-check text-green"></i>
                <div>
                    <strong>Categories On Track</strong>
                    <p>Good job! Spending in <strong>${topOnTrack}</strong> is currently well within your limits.</p>
                </div>
            </div>
        `;
    } else if (warnings.length === 0) {
        advisorHTML += `
            <div class="advisor-item">
                <i class="fa-solid fa-face-smile text-green"></i>
                <div>
                    <strong>Perfect Standing!</strong>
                    <p>All your category budgets are well under control this month. Keep up the disciplined spending!</p>
                </div>
            </div>
        `;
    }
    
    advisorContainer.innerHTML = advisorHTML;
}

// Filter and Render transactions
function filterAndRenderTransactions() {
    // 1. Sort all transactions chronologically (latest first)
    allTransactions.sort((a, b) => {
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
        if (dateB - dateA !== 0) return dateB - dateA;
        return b.id - a.id;
    });
    
    // 2. Render Dashboard Recent Activity snapshot (max 5 rows)
    const dashTbody = document.getElementById('dash-transaction-list-body');
    dashTbody.innerHTML = '';
    
    const recentSnapshot = allTransactions.slice(0, 5);
    if (recentSnapshot.length === 0) {
        dashTbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted py-3">No transactions recorded yet</td></tr>';
    } else {
        recentSnapshot.forEach(t => {
            const tr = document.createElement('tr');
            const dateObj = new Date(t.date);
            const formattedDate = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
            const amtFormatted = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(t.amount);
            const isIncome = t.type === 'income';
            
            tr.innerHTML = `
                <td>${formattedDate}</td>
                <td><strong>${escapeHTML(t.description || 'No Description')}</strong></td>
                <td>
                    <span class="category-badge ${isIncome ? 'badge-income' : 'badge-expense'}">
                        <i class="${getCategoryIcon(t.category)}"></i> ${t.category}
                    </span>
                </td>
                <td class="${isIncome ? 'amount-income' : 'amount-expense'} text-right">
                    ${isIncome ? '+' : '-'}${amtFormatted}
                </td>
            `;
            dashTbody.appendChild(tr);
        });
    }
    
    // 3. Render Transactions Tab table with full filters
    const fullTbody = document.getElementById('full-transaction-list-body');
    const emptyState = document.getElementById('tx-no-transactions');
    fullTbody.innerHTML = '';
    
    // Read filter values
    const searchVal = document.getElementById('tx-search').value.toLowerCase().trim();
    const typeVal = document.getElementById('tx-filter-type').value;
    const catVal = document.getElementById('tx-filter-category').value;
    const startDateVal = document.getElementById('tx-start-date').value;
    const endDateVal = document.getElementById('tx-end-date').value;
    
    const filtered = allTransactions.filter(t => {
        const matchesSearch = t.description.toLowerCase().includes(searchVal) || 
                              t.category.toLowerCase().includes(searchVal);
        const matchesType = typeVal === 'all' || t.type === typeVal;
        const matchesCategory = catVal === 'all' || t.category === catVal;
        
        let matchesStartDate = true;
        if (startDateVal) {
            matchesStartDate = t.date >= startDateVal;
        }
        
        let matchesEndDate = true;
        if (endDateVal) {
            matchesEndDate = t.date <= endDateVal;
        }
        
        return matchesSearch && matchesType && matchesCategory && matchesStartDate && matchesEndDate;
    });
    
    if (filtered.length === 0) {
        emptyState.classList.remove('hidden');
    } else {
        emptyState.classList.add('hidden');
        
        filtered.forEach(t => {
            const tr = document.createElement('tr');
            
            const dateObj = new Date(t.date);
            const formattedDate = dateObj.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                timeZone: 'UTC'
            });
            
            const amtFormatted = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(t.amount);
            const isIncome = t.type === 'income';
            
            tr.innerHTML = `
                <td>${formattedDate}</td>
                <td><strong>${escapeHTML(t.description || 'No Description')}</strong></td>
                <td>
                    <span class="category-badge ${isIncome ? 'badge-income' : 'badge-expense'}">
                        <i class="${getCategoryIcon(t.category)}"></i> ${t.category}
                    </span>
                </td>
                <td class="${isIncome ? 'amount-income' : 'amount-expense'} text-right">
                    ${isIncome ? '+' : '-'}${amtFormatted}
                </td>
                <td class="text-center">
                    <button class="btn-delete" style="color: var(--text-muted); margin-right: 0.5rem;" onclick="openTransactionModal(${t.id})" title="Edit Transaction">
                        <i class="fa-regular fa-pen-to-square"></i>
                    </button>
                    <button class="btn-delete" onclick="deleteTransaction(${t.id})" title="Delete Transaction">
                        <i class="fa-regular fa-trash-can"></i>
                    </button>
                </td>
            `;
            fullTbody.appendChild(tr);
        });
    }
}

// Render savings goals cards
function renderSavingsGoals() {
    const container = document.getElementById('goals-list-container');
    const emptyState = document.getElementById('goals-empty-state');
    
    container.innerHTML = '';
    
    if (savingsGoals.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    
    savingsGoals.forEach(g => {
        const pct = Math.min(Math.round((g.current_amount / g.target_amount) * 100), 100);
        const remaining = Math.max(g.target_amount - g.current_amount, 0);
        
        const card = document.createElement('div');
        card.className = 'goal-card';
        
        const dateObj = new Date(g.target_date);
        const formattedDate = dateObj.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            timeZone: 'UTC'
        });
        
        const targetFormatted = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(g.target_amount);
        const currentFormatted = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(g.current_amount);
        
        let colorClass = 'text-green';
        let barClass = 'bar-green';
        if (pct < 30) {
            colorClass = 'text-pink';
            barClass = 'bar-red';
        } else if (pct < 75) {
            colorClass = 'text-orange';
            barClass = 'bar-orange';
        }
        
        card.innerHTML = `
            <div class="goal-card-header">
                <div>
                    <div class="goal-name-text">${escapeHTML(g.name)}</div>
                    <div class="goal-date-text"><i class="fa-regular fa-calendar"></i> Target: ${formattedDate}</div>
                </div>
                <div class="goal-actions">
                    <button class="btn-edit-goal" onclick="openGoalModal(${g.id})" title="Edit Goal">
                        <i class="fa-regular fa-pen-to-square"></i>
                    </button>
                    <button class="btn-delete-goal" onclick="deleteSavingsGoal(${g.id})" title="Delete Goal">
                        <i class="fa-regular fa-trash-can"></i>
                    </button>
                </div>
            </div>
            
            <div class="goal-progress-section">
                <div class="goal-amounts">
                    <div>Saved: <span class="goal-saved-val">${currentFormatted}</span></div>
                    <div class="goal-target-val">Target: ${targetFormatted}</div>
                </div>
                <div class="progress-bar-large">
                    <div class="progress-bar-large-fill ${barClass}" style="width: ${pct}%"></div>
                </div>
                <div style="display: flex; justify-content: space-between; font-size: 0.8rem; margin-top: 0.25rem;">
                    <span class="text-muted">${pct}% Complete</span>
                    <span class="${colorClass} font-weight-bold">${remaining > 0 ? `$${Math.round(remaining).toLocaleString()} left` : 'Goal Reached! 🥳'}</span>
                </div>
            </div>
        `;
        container.appendChild(card);
    });
}

// Get Icon based on Category
function getCategoryIcon(category) {
    const icons = {
        'Housing': 'fa-solid fa-house-chimney',
        'Groceries': 'fa-solid fa-basket-shopping',
        'Entertainment': 'fa-solid fa-gamepad',
        'Transport': 'fa-solid fa-car',
        'Utilities': 'fa-solid fa-bolt',
        'Dining Out': 'fa-solid fa-utensils',
        'Salary': 'fa-solid fa-briefcase',
        'Freelance': 'fa-solid fa-laptop-code',
        'Investments': 'fa-solid fa-chart-line',
        'Other Expense': 'fa-solid fa-receipt',
        'Other Income': 'fa-solid fa-wallet'
    };
    return icons[category] || 'fa-solid fa-tag';
}

// Delete Transaction
async function deleteTransaction(id) {
    if (!confirm('Are you sure you want to delete this transaction?')) return;
    
    try {
        const response = await fetch(`/api/transactions/${id}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            showToast('Transaction deleted successfully');
            loadDashboardData();
        } else {
            showToast('Failed to delete transaction', 'error');
        }
    } catch (e) {
        showToast('Connection error', 'error');
    }
}

// Delete Savings Goal
async function deleteSavingsGoal(id) {
    if (!confirm('Are you sure you want to delete this savings goal?')) return;
    
    try {
        const response = await fetch(`/api/savings_goals/${id}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            showToast('Goal deleted successfully');
            loadDashboardData();
        } else {
            showToast('Failed to delete goal', 'error');
        }
    } catch (e) {
        showToast('Connection error', 'error');
    }
}

// SPA tab switching logic
function setupTabNavigation() {
    const navItems = document.querySelectorAll('.nav-menu .nav-item');
    
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const tabName = item.getAttribute('data-tab');
            switchTab(tabName);
        });
    });
    
    // Quick links from Dashboard cards / links
    document.getElementById('dash-view-all-transactions').addEventListener('click', (e) => {
        e.preventDefault();
        switchTab('transactions');
    });
    document.getElementById('dash-manage-budgets').addEventListener('click', (e) => {
        e.preventDefault();
        switchTab('budgets');
    });
    
    // Wire main header action button
    const headerBtn = document.getElementById('header-action-btn');
    headerBtn.addEventListener('click', () => {
        if (activeTab === 'savings-goals') {
            openGoalModal();
        } else {
            openTransactionModal();
        }
    });
}

function switchTab(tabName) {
    activeTab = tabName;
    
    // Update menu classes
    const navItems = document.querySelectorAll('.nav-menu .nav-item');
    navItems.forEach(i => {
        if (i.getAttribute('data-tab') === tabName) {
            i.classList.add('active');
        } else {
            i.classList.remove('active');
        }
    });
    
    // Toggle content visible states
    const tabContents = document.querySelectorAll('.tab-content');
    tabContents.forEach(c => {
        if (c.id === `tab-${tabName}`) {
            c.classList.remove('hidden');
        } else {
            c.classList.add('hidden');
        }
    });
    
    // Update texts and buttons
    const mainTitle = document.getElementById('main-title');
    const mainSubtitle = document.getElementById('main-subtitle');
    const headerBtn = document.getElementById('header-action-btn');
    
    if (tabName === 'dashboard') {
        mainTitle.innerText = 'Financial Dashboard';
        mainSubtitle.innerText = 'Real-time breakdown of your capital & budgets';
        headerBtn.innerHTML = '<i class="fa-solid fa-plus"></i> Add Transaction';
        headerBtn.className = 'btn btn-primary btn-glow';
    } else if (tabName === 'transactions') {
        mainTitle.innerText = 'Transactions History';
        mainSubtitle.innerText = 'Explore and filter your cash flow records';
        headerBtn.innerHTML = '<i class="fa-solid fa-plus"></i> Add Transaction';
        headerBtn.className = 'btn btn-primary btn-glow';
    } else if (tabName === 'budgets') {
        mainTitle.innerText = 'Monthly Budgets';
        mainSubtitle.innerText = 'Define limits and monitor category spending';
        headerBtn.innerHTML = '<i class="fa-solid fa-plus"></i> Add Transaction';
        headerBtn.className = 'btn btn-primary btn-glow';
    } else if (tabName === 'savings-goals') {
        mainTitle.innerText = 'Savings Goals';
        mainSubtitle.innerText = 'Track and fund your long-term financial targets';
        headerBtn.innerHTML = '<i class="fa-solid fa-plus"></i> Add Savings Goal';
        headerBtn.className = 'btn btn-primary btn-glow';
    }
}

// Modals controller
function setupModals() {
    // Transaction Modal
    const transModal = document.getElementById('transaction-modal');
    const closeTransBtn = document.getElementById('close-transaction-modal');
    closeTransBtn.addEventListener('click', () => transModal.classList.remove('active'));
    transModal.addEventListener('click', (e) => {
        if (e.target === transModal) transModal.classList.remove('active');
    });
    
    // Budget Modal
    const budgetModal = document.getElementById('budget-modal');
    const openBudgetBtn = document.getElementById('open-budget-modal-btn');
    const closeBudgetBtn = document.getElementById('close-budget-modal');
    
    openBudgetBtn.addEventListener('click', () => {
        document.getElementById('budget-form').reset();
        budgetModal.classList.add('active');
    });
    
    closeBudgetBtn.addEventListener('click', () => budgetModal.classList.remove('active'));
    budgetModal.addEventListener('click', (e) => {
        if (e.target === budgetModal) budgetModal.classList.remove('active');
    });
    
    // Savings Goal Modal
    const goalModal = document.getElementById('goal-modal');
    const closeGoalBtn = document.getElementById('close-goal-modal');
    
    // Hook up goals empty state button
    document.getElementById('empty-state-add-goal-btn').addEventListener('click', () => openGoalModal());
    
    closeGoalBtn.addEventListener('click', () => goalModal.classList.remove('active'));
    goalModal.addEventListener('click', (e) => {
        if (e.target === goalModal) goalModal.classList.remove('active');
    });
}

// Open Transaction Modal in either Add or Edit Mode
function openTransactionModal(editId = null) {
    const modal = document.getElementById('transaction-modal');
    const form = document.getElementById('transaction-form');
    const modalTitle = document.getElementById('transaction-modal-title');
    const submitBtn = document.getElementById('transaction-submit-btn');
    
    form.reset();
    document.getElementById('date').value = new Date().toISOString().split('T')[0];
    
    if (editId) {
        editingTransactionId = editId;
        modalTitle.innerText = 'Edit Transaction';
        submitBtn.innerText = 'Update Transaction';
        
        const tx = allTransactions.find(t => t.id === editId);
        if (tx) {
            if (tx.type === 'income') {
                document.getElementById('type-income').checked = true;
            } else {
                document.getElementById('type-expense').checked = true;
            }
            document.getElementById('amount').value = tx.amount;
            document.getElementById('date').value = tx.date;
            document.getElementById('category').value = tx.category;
            document.getElementById('description').value = tx.description || '';
        }
    } else {
        editingTransactionId = null;
        modalTitle.innerText = 'Add Transaction';
        submitBtn.innerText = 'Save Transaction';
    }
    
    modal.classList.add('active');
}

// Open Savings Goal Modal in either Add or Edit Mode
function openGoalModal(editId = null) {
    const modal = document.getElementById('goal-modal');
    const form = document.getElementById('goal-form');
    const modalTitle = document.getElementById('goal-modal-title');
    const submitBtn = document.getElementById('goal-submit-btn');
    
    form.reset();
    document.getElementById('goal-date').value = new Date().toISOString().split('T')[0];
    
    if (editId) {
        editingGoalId = editId;
        modalTitle.innerText = 'Edit Savings Goal';
        submitBtn.innerText = 'Update Goal';
        
        const goal = savingsGoals.find(g => g.id === editId);
        if (goal) {
            document.getElementById('goal-name').value = goal.name;
            document.getElementById('goal-target').value = goal.target_amount;
            document.getElementById('goal-current').value = goal.current_amount;
            document.getElementById('goal-date').value = goal.target_date;
        }
    } else {
        editingGoalId = null;
        modalTitle.innerText = 'Add Savings Goal';
        submitBtn.innerText = 'Save Goal';
    }
    
    modal.classList.add('active');
}

// Setup Forms Submit
function setupForms() {
    // Transaction Form Submit
    const transactionForm = document.getElementById('transaction-form');
    transactionForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const type = document.querySelector('input[name="type"]:checked').value;
        const amount = document.getElementById('amount').value;
        const date = document.getElementById('date').value;
        const category = document.getElementById('category').value;
        const description = document.getElementById('description').value;
        
        if (!category) {
            showToast('Please select a category', 'error');
            return;
        }
        
        const payload = { type, amount, date, category, description };
        const url = editingTransactionId 
            ? `/api/transactions/${editingTransactionId}` 
            : '/api/transactions';
        const method = editingTransactionId ? 'PUT' : 'POST';
        
        try {
            const response = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            
            if (response.ok) {
                showToast(editingTransactionId ? 'Transaction updated successfully!' : 'Transaction added successfully!');
                document.getElementById('transaction-modal').classList.remove('active');
                editingTransactionId = null;
                loadDashboardData();
            } else {
                const err = await response.json();
                showToast(err.error || 'Failed to save transaction', 'error');
            }
        } catch (err) {
            showToast('Network error, please try again', 'error');
        }
    });
    
    // Budget Form Submit
    const budgetForm = document.getElementById('budget-form');
    budgetForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const category = document.getElementById('budget-category').value;
        const limit_amount = document.getElementById('budget-limit').value;
        
        const payload = { category, limit_amount };
        
        try {
            const response = await fetch('/api/budgets', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            
            if (response.ok) {
                showToast(`Budget limit updated for ${category}!`);
                document.getElementById('budget-modal').classList.remove('active');
                loadDashboardData();
            } else {
                const err = await response.json();
                showToast(err.error || 'Failed to update budget', 'error');
            }
        } catch (err) {
            showToast('Network error, please try again', 'error');
        }
    });
    
    // Savings Goal Form Submit
    const goalForm = document.getElementById('goal-form');
    goalForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const name = document.getElementById('goal-name').value;
        const target_amount = document.getElementById('goal-target').value;
        const current_amount = document.getElementById('goal-current').value || 0;
        const target_date = document.getElementById('goal-date').value;
        
        const payload = { name, target_amount, current_amount, target_date };
        const url = editingGoalId 
            ? `/api/savings_goals/${editingGoalId}` 
            : '/api/savings_goals';
        const method = editingGoalId ? 'PUT' : 'POST';
        
        try {
            const response = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            
            if (response.ok) {
                showToast(editingGoalId ? 'Savings goal updated successfully!' : 'Savings goal added successfully!');
                document.getElementById('goal-modal').classList.remove('active');
                editingGoalId = null;
                loadDashboardData();
            } else {
                const err = await response.json();
                showToast(err.error || 'Failed to save savings goal', 'error');
            }
        } catch (err) {
            showToast('Network error, please try again', 'error');
        }
    });
}

// Setup Filters
function setupFilters() {
    const fullSearch = document.getElementById('tx-search');
    const fullType = document.getElementById('tx-filter-type');
    const fullCat = document.getElementById('tx-filter-category');
    const fullStart = document.getElementById('tx-start-date');
    const fullEnd = document.getElementById('tx-end-date');
    const clearBtn = document.getElementById('clear-filters-btn');
    
    // Listen to filter updates
    const filterHandler = () => filterAndRenderTransactions();
    
    fullSearch.addEventListener('input', filterHandler);
    fullType.addEventListener('change', filterHandler);
    fullCat.addEventListener('change', filterHandler);
    fullStart.addEventListener('change', filterHandler);
    fullEnd.addEventListener('change', filterHandler);
    
    // Reset filters action
    clearBtn.addEventListener('click', () => {
        fullSearch.value = '';
        fullType.value = 'all';
        fullCat.value = 'all';
        fullStart.value = '';
        fullEnd.value = '';
        filterAndRenderTransactions();
        showToast('Filters cleared');
    });
}

// Setup Data Exporting
function setupExports() {
    document.getElementById('export-csv-btn').addEventListener('click', () => exportToCSV());
    document.getElementById('export-json-btn').addEventListener('click', () => exportToJSON());
}

// Export filtered data to UTF-8 CSV
function exportToCSV() {
    if (allTransactions.length === 0) {
        showToast('No transactions to export', 'error');
        return;
    }
    
    const headers = ['Date', 'Type', 'Category', 'Amount', 'Description'];
    const rows = allTransactions.map(t => [
        t.date,
        t.type,
        t.category,
        t.amount,
        t.description || ''
    ]);
    
    const csvRows = [headers.join(','), ...rows.map(e => e.map(val => `"${val.toString().replace(/"/g, '""')}"`).join(","))];
    const csvContent = "\ufeff" + csvRows.join("\n");
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `AuraFinance_Export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Transactions exported to CSV!');
}

// Export filtered data to formatted JSON file
function exportToJSON() {
    if (allTransactions.length === 0) {
        showToast('No transactions to export', 'error');
        return;
    }
    
    const blob = new Blob([JSON.stringify(allTransactions, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `AuraFinance_Export_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Transactions exported to JSON!');
}

// XSS Prevention Utility
function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
}
