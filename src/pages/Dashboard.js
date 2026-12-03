
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import {
    Alert,
    Badge,
    Button,
    Card,
    Col,
    Container,
    ProgressBar,
    Row,
    Spinner,
    Table
} from 'react-bootstrap';

import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    PieChart,
    Pie,
    Cell,
    Legend
} from 'recharts';

import AppHeader from '../components/header';

import { useAuth } from '../context/AuthContext';

import { getDashboardData } from '../api/dashboard';

import './Dashboard.css';

// ==========================================
// Formatting helpers
// ==========================================

const COLORS = [
    '#2764e7',
    '#16845b',
    '#f59e0b',
    '#8b5cf6',
    '#d45151',
    '#0891b2',
    '#64748b',
    '#db2777'
];

const currencyFormatter = new Intl.NumberFormat(
    'en-US',
    {
        style: 'currency',
        currency: 'USD'
    }
);

const percentageFormatter = new Intl.NumberFormat(
    'en-US',
    {
        maximumFractionDigits: 2
    }
);

const formatCurrency = value =>
    currencyFormatter.format(value ?? 0);

const formatPercentage = value =>
    value === null || value === undefined
        ? 'N/A'
        : `${percentageFormatter.format(value)}%`;

function formatDate(value) {
    if (!value) {
        return 'Unavailable';
    }

    const date = new Date(
        `${value.slice(0, 10)}T12:00:00`
    );

    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    });
}

function formatMonth(value) {
    if (!value) {
        return '';
    }

    const date = new Date(
        `${value}-01T12:00:00`
    );

    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return date.toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric'
    });
}

function getErrorMessage(error) {
    if (error?.status === 0) {
        return (
            'Unable to connect to the server. ' +
            'Check your connection and try again.'
        );
    }

    return error?.message ||
        'Unable to load your Dashboard.';
}

// ==========================================
// Reusable summary card
// ==========================================

function SummaryCard({
    label,
    value,
    description,
    valueClassName = '',
    children
}) {
    return (
        <Card className="dashboard-card summary-card h-100">
            <Card.Body>
                <Card.Text className="summary-label">
                    {label}
                </Card.Text>

                <Card.Title
                    className={
                        `summary-value ${valueClassName}`
                    }
                >
                    {value}
                </Card.Title>

                {description && (
                    <Card.Text className="text-muted small mt-2">
                        {description}
                    </Card.Text>
                )}

                {children}
            </Card.Body>
        </Card>
    );
}

// ==========================================
// Dashboard page
// ==========================================

function Dashboard() {
    const { user, logout } = useAuth();

    const userId = user?.userId;

    const [data, setData] = useState(null);

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState('');

    const [reloadKey, setReloadKey] = useState(0);

    // ======================================
    // Retrieve authenticated Dashboard data
    // ======================================

    useEffect(() => {
        if (!userId) {
            setData(null);
            setLoading(false);
            return;
        }

        const controller = new AbortController();

        let active = true;

        async function loadDashboard() {
            setLoading(true);
            setError('');
            setData(null);

            try {
                const response =
                    await getDashboardData({
                        signal: controller.signal
                    });

                if (!active) {
                    return;
                }

                // Prevent displaying an unexpected
                // authenticated user response.

                if (response.user.userId !== userId) {
                    throw new Error(
                        'Dashboard user identity mismatch.'
                    );
                }

                setData(response);
            }
            catch (requestError) {
                if (
                    !active ||
                    controller.signal.aborted
                ) {
                    return;
                }

                if (requestError.status === 401) {
                    logout();
                    return;
                }

                setError(
                    getErrorMessage(requestError)
                );
            }
            finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        loadDashboard();

        return () => {
            active = false;
            controller.abort();
        };
    }, [userId, reloadKey, logout]);

    const refreshDashboard = () => {
        setReloadKey(previous => previous + 1);
    };

    // ======================================
    // Loading and error states
    // ======================================

    if (loading) {
        return (
            <Container
                fluid
                className="dashboard-page px-4 py-4"
            >
                <AppHeader />

                <div
                    className="dashboard-loading"
                    role="status"
                >
                    <Spinner
                        animation="border"
                        variant="primary"
                    />

                    <p className="text-muted mt-3">
                        Loading your Dashboard...
                    </p>
                </div>
            </Container>
        );
    }

    if (error || !data) {
        return (
            <Container
                fluid
                className="dashboard-page px-4 py-4"
            >
                <AppHeader />

                <Alert variant="danger" className="mt-4">
                    <Alert.Heading>
                        Dashboard unavailable
                    </Alert.Heading>

                    <p>
                        {error ||
                            'Dashboard data is unavailable.'}
                    </p>

                    <Button
                        variant="outline-danger"
                        onClick={refreshDashboard}
                    >
                        Try Again
                    </Button>
                </Alert>
            </Container>
        );
    }

    // ======================================
    // Extract normalized Dashboard data
    // ======================================

    const {
        budget,
        accounts,
        emergencyFund,
        wishlists,
        monthlyGoals,
        recentTransactions,
        monthlyTotals,
        accountProgress,
        additionalAccountsUnlocked
    } = data;

    const firstName =
        data.user.firstName ||
        data.user.username ||
        'User';

    const expenseBreakdown =
        budget.breakdown.filter(
            expense => expense.value > 0
        );

    const budgetUtilization =
        budget.expensePercentage === null
            ? 0
            : Math.min(
                100,
                Math.max(
                    0,
                    budget.expensePercentage
                )
            );

    const hasDeficit =
        budget.remainingCents < 0;

    const totalWishlistItems = wishlists.reduce(
        (total, wishlist) =>
            total + wishlist.itemCount,
        0
    );

    // ======================================
    // Step 88: User and account progression
    // ======================================

    const renderAccountProgression = () => {
        if (accountProgress === 0) {
            return (
                <Alert variant="info" className="mb-4">
                    <Alert.Heading className="fs-6">
                        Start building your financial plan
                    </Alert.Heading>

                    <p className="mb-3">
                        Create a budget and establish an
                        emergency savings goal to begin
                        tracking your financial progress.
                    </p>

                    <div className="d-flex flex-wrap gap-2">
                        <Button
                            as={Link}
                            to="/budget"
                            size="sm"
                            variant="primary"
                        >
                            {budget.hasBudget
                                ? 'View Budget'
                                : 'Set Up Budget'}
                        </Button>

                        <Button
                            as={Link}
                            to="/accounts"
                            size="sm"
                            variant="outline-primary"
                        >
                            Create Emergency Fund
                        </Button>
                    </div>
                </Alert>
            );
        }

        if (accountProgress === 1) {
            return (
                <Alert variant="info" className="mb-4">
                    <strong>
                        Emergency savings goal in progress.
                    </strong>

                    <div className="mt-1">
                        Reach your emergency savings goal
                        to unlock new wishlist creation.
                        Existing wishlists remain accessible.
                    </div>
                </Alert>
            );
        }

        if (accountProgress === 2) {
            return (
                <Alert variant="success" className="mb-4">
                    <strong>
                        Emergency savings goal reached!
                    </strong>

                    <div className="mt-1">
                        You are eligible to create
                        additional wishlist accounts.
                    </div>
                </Alert>
            );
        }

        return null;
    };

    // ======================================
    // Step 89: Budget summary cards
    // ======================================

    const renderBudgetSummary = () => (
        <Row className="g-4 mb-4">
            <Col xl={3} md={6}>
                <SummaryCard
                    label="Monthly Income"
                    value={formatCurrency(
                        budget.totalIncome
                    )}
                    valueClassName="income-value"
                    description="Reported recurring income"
                >
                    <Button
                        as={Link}
                        to="/budget"
                        variant="outline-primary"
                        size="sm"
                    >
                        View Budget
                    </Button>
                </SummaryCard>
            </Col>

            <Col xl={3} md={6}>
                <SummaryCard
                    label="Monthly Expenses"
                    value={formatCurrency(
                        budget.totalExpenses
                    )}
                    valueClassName="expense-value"
                    description="Reported recurring expenses"
                />
            </Col>

            <Col xl={3} md={6}>
                <SummaryCard
                    label="Remaining Budget"
                    value={formatCurrency(
                        budget.remaining
                    )}
                    valueClassName={
                        hasDeficit
                            ? 'expense-value'
                            : 'income-value'
                    }
                    description={
                        hasDeficit
                            ? 'Expenses exceed reported income'
                            : 'Income remaining after expenses'
                    }
                >
                    {hasDeficit && (
                        <Badge bg="danger">
                            Budget Deficit
                        </Badge>
                    )}
                </SummaryCard>
            </Col>

            <Col xl={3} md={6}>
                <SummaryCard
                    label="Monthly Financial Targets"
                    value={formatCurrency(
                        monthlyGoals.totalAmount
                    )}
                    description={
                        monthlyGoals.hasGoals
                            ? `${monthlyGoals.goalCount} recorded goal(s)`
                            : 'No monthly goals established'
                    }
                />
            </Col>
        </Row>
    );

    // ======================================
    // Step 89: Budget breakdown chart
    // ======================================

    const renderBudgetBreakdown = () => (
        <Card className="dashboard-card h-100">
            <Card.Body>
                <div className="dashboard-section-header">
                    <h3 className="section-heading">
                        Budget Breakdown
                    </h3>

                    <Button
                        as={Link}
                        to="/budget"
                        variant="outline-primary"
                        size="sm"
                    >
                        Manage Budget
                    </Button>
                </div>

                <p className="text-muted small">
                    Monthly expenses reported in your budget.
                </p>

                {!budget.hasBudget && (
                    <Alert variant="light">
                        You have not established a budget.
                    </Alert>
                )}

                {expenseBreakdown.length > 0 ? (
                    <div className="dashboard-chart">
                        <ResponsiveContainer
                            width="100%"
                            height="100%"
                        >
                            <PieChart>
                                <Pie
                                    data={expenseBreakdown}
                                    dataKey="value"
                                    nameKey="name"
                                    cx="50%"
                                    cy="45%"
                                    innerRadius={55}
                                    outerRadius={90}
                                    paddingAngle={2}
                                >
                                    {expenseBreakdown.map(
                                        (expense, index) => (
                                            <Cell
                                                key={
                                                    expense.expenseId
                                                }
                                                fill={
                                                    COLORS[
                                                        index %
                                                        COLORS.length
                                                    ]
                                                }
                                            />
                                        )
                                    )}
                                </Pie>

                                <Tooltip
                                    formatter={value =>
                                        formatCurrency(value)
                                    }
                                />

                                <Legend
                                    verticalAlign="bottom"
                                    wrapperStyle={{
                                        fontSize: '12px'
                                    }}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                ) : (
                    <div className="dashboard-empty-state">
                        No positive expense amounts
                        are available to chart.
                    </div>
                )}

                <div className="border-top pt-3 mt-3">
                    <div className="d-flex justify-content-between mb-2">
                        <span className="small fw-semibold">
                            Budget Utilization
                        </span>

                        <span className="fw-bold">
                            {formatPercentage(
                                budget.expensePercentage
                            )}
                        </span>
                    </div>

                    {budget.expensePercentage !== null ? (
                        <ProgressBar
                            now={budgetUtilization}
                            variant={
                                hasDeficit
                                    ? 'danger'
                                    : 'success'
                            }
                            className="savings-progress"
                            aria-label="Budget utilization"
                        />
                    ) : (
                        <p className="text-muted small mb-0">
                            Budget utilization cannot be
                            calculated without positive income.
                        </p>
                    )}
                </div>
            </Card.Body>
        </Card>
    );

    // ======================================
    // Step 90: Emergency savings
    // ======================================

    const renderEmergencySavings = () => (
        <Card className="dashboard-card h-100">
            <Card.Body>
                <div className="dashboard-section-header">
                    <h3 className="section-heading">
                        Emergency Savings
                    </h3>

                    {emergencyFund.fund && (
                        <Badge
                            bg={
                                emergencyFund.goalReached
                                    ? 'success'
                                    : 'primary'
                            }
                            className="status-badge"
                        >
                            {emergencyFund.goalReached
                                ? 'Goal Reached'
                                : 'In Progress'}
                        </Badge>
                    )}
                </div>

                {!emergencyFund.fund ? (
                    <>
                        <div className="dashboard-empty-state">
                            No emergency savings account
                            has been created.
                        </div>

                        <Button
                            as={Link}
                            to="/accounts"
                            variant="primary"
                        >
                            Create Emergency Fund
                        </Button>
                    </>
                ) : (
                    <>
                        <div className="summary-value income-value mt-3">
                            {formatCurrency(
                                emergencyFund.current
                            )}

                            <span className="text-muted fs-6">
                                {' / '}
                                {formatCurrency(
                                    emergencyFund.goal
                                )}
                            </span>
                        </div>

                        <ProgressBar
                            now={
                                emergencyFund.displayPercent ?? 0
                            }
                            variant={
                                emergencyFund.goalReached
                                    ? 'success'
                                    : 'primary'
                            }
                            className="savings-progress my-3"
                            aria-label="Emergency savings progress"
                        />

                        <div className="d-flex justify-content-between flex-wrap gap-2">
                            <span className="small text-muted">
                                {formatPercentage(
                                    emergencyFund.percent
                                )} completed
                            </span>

                            <span className="small fw-semibold">
                                {formatCurrency(
                                    emergencyFund.remaining
                                )} remaining
                            </span>
                        </div>

                        <div className="border-top mt-3 pt-3">
                            <p className="small mb-2">
                                <strong>
                                    Additional Accounts:
                                </strong>
                                {' '}
                                {additionalAccountsUnlocked
                                    ? 'Unlocked'
                                    : 'Locked'}
                            </p>

                            <p className="text-muted small">
                                {additionalAccountsUnlocked
                                    ? 'Your savings goal has been met.'
                                    : 'Meet your savings goal to unlock new wishlists.'}
                            </p>
                        </div>

                        <Button
                            as={Link}
                            to={
                                `/account/${emergencyFund.fund.accountId}`
                            }
                            variant="outline-primary"
                        >
                            Manage Emergency Savings
                        </Button>
                    </>
                )}
            </Card.Body>
        </Card>
    );

    // ======================================
    // Step 91: Accounts overview
    // ======================================

    const renderAccounts = () => (
        <Card className="dashboard-card h-100">
            <Card.Body>
                <div className="dashboard-section-header">
                    <h3 className="section-heading">
                        Your Accounts
                    </h3>

                    <Badge bg="secondary">
                        {accounts.accountCount}
                    </Badge>
                </div>

                <p className="text-muted small mb-1">
                    Total recorded savings
                </p>

                <div className="summary-value income-value">
                    {formatCurrency(
                        accounts.totalSavings
                    )}
                </div>

                {accounts.accounts.length === 0 ? (
                    <div className="dashboard-empty-state">
                        No accounts have been created.
                    </div>
                ) : (
                    accounts.accounts.map(account => (
                        <div
                            className="account-item"
                            key={account.accountId}
                        >
                            <div className="dashboard-account-name">
                                <Link
                                    to={
                                        `/account/${account.accountId}`
                                    }
                                    className="fw-bold text-decoration-none"
                                >
                                    {account.name}
                                </Link>

                                <div className="text-muted small">
                                    {account.accountType ===
                                        'emergency'
                                        ? 'Emergency savings'
                                        : 'Wishlist'}
                                </div>
                            </div>

                            <div className="text-end">
                                {account.accountType ===
                                    'emergency' ? (
                                    <span className="fw-bold income-value">
                                        {formatCurrency(
                                            account.current
                                        )}
                                    </span>
                                ) : (
                                    <span className="small fw-semibold">
                                        {account.itemCount}
                                        {' '}
                                        {account.itemCount === 1
                                            ? 'item'
                                            : 'items'}
                                    </span>
                                )}
                            </div>
                        </div>
                    ))
                )}

                <Button
                    as={Link}
                    to="/accounts"
                    variant="outline-primary"
                    className="w-100 mt-3"
                >
                    View All Accounts
                </Button>
            </Card.Body>
        </Card>
    );

    // ======================================
    // Step 91: Wishlist overview
    // ======================================

    const renderWishlists = () => (
        <Card className="dashboard-card h-100">
            <Card.Body>
                <div className="dashboard-section-header">
                    <h3 className="section-heading">
                        Your Wishlists
                    </h3>

                    <Badge bg="secondary">
                        {wishlists.length}
                    </Badge>
                </div>

                <p className="text-muted small">
                    {totalWishlistItems} saved item(s)
                    across your wishlists.
                </p>

                {wishlists.length === 0 ? (
                    <div className="dashboard-empty-state">
                        No wishlists have been created.
                    </div>
                ) : (
                    wishlists.map(wishlist => (
                        <div
                            className="account-item"
                            key={wishlist.wishlistId}
                        >
                            <div className="dashboard-account-name">
                                <Link
                                    to={
                                        `/account/${wishlist.accountId}`
                                    }
                                    className="fw-semibold text-decoration-none"
                                >
                                    {wishlist.name}
                                </Link>
                            </div>

                            <span className="small text-muted">
                                {wishlist.itemCount}
                                {' '}
                                {wishlist.itemCount === 1
                                    ? 'item'
                                    : 'items'}
                            </span>
                        </div>
                    ))
                )}

                {!additionalAccountsUnlocked && (
                    <Alert
                        variant="light"
                        className="small mt-3 mb-0"
                    >
                        New wishlist creation is locked
                        until your emergency savings
                        goal is reached.
                    </Alert>
                )}

                <Button
                    as={Link}
                    to="/accounts"
                    variant="outline-primary"
                    className="w-100 mt-3"
                >
                    {additionalAccountsUnlocked
                        ? 'Manage Wishlists'
                        : 'View Accounts'}
                </Button>
            </Card.Body>
        </Card>
    );

    // ======================================
    // Step 91: Monthly financial goals
    // ======================================

    const renderMonthlyGoals = () => (
        <Card className="dashboard-card h-100">
            <Card.Body>
                <h3 className="section-heading">
                    Monthly Financial Goals
                </h3>

                <p className="text-muted small">
                    Combined recorded financial targets.
                </p>

                <div className="summary-value">
                    {formatCurrency(
                        monthlyGoals.totalAmount
                    )}
                </div>

                {!monthlyGoals.hasGoals ? (
                    <div className="dashboard-empty-state">
                        No monthly financial goals
                        have been established.
                    </div>
                ) : (
                    monthlyGoals.goals.map(
                        (goal, index) => (
                            <div
                                className="account-item"
                                key={goal.monthlyGoalId}
                            >
                                <span className="fw-semibold">
                                    Monthly Goal {index + 1}
                                </span>

                                <span className="fw-bold">
                                    {formatCurrency(
                                        goal.amount
                                    )}
                                </span>
                            </div>
                        )
                    )
                )}

                <p className="text-muted small mt-3 mb-0">
                    These amounts represent financial
                    targets, not completed savings.
                </p>
            </Card.Body>
        </Card>
    );

    // ======================================
    // Step 92: Recent transactions
    // ======================================

    const renderRecentTransactions = () => (
        <Card className="dashboard-card h-100">
            <Card.Body>
                <div className="dashboard-section-header">
                    <h3 className="section-heading">
                        Recent Transactions
                    </h3>

                    <Button
                        as={Link}
                        to="/financial-summary"
                        variant="outline-primary"
                        size="sm"
                    >
                        View History
                    </Button>
                </div>

                <p className="text-muted small">
                    Up to five most recent recorded
                    transactions.
                </p>

                {recentTransactions.length === 0 ? (
                    <div className="dashboard-empty-state">
                        No transactions have been recorded.
                    </div>
                ) : (
                    <Table
                        responsive
                        hover
                        className="dashboard-table mt-3"
                    >
                        <thead>
                            <tr>
                                <th>Date</th>

                                <th>Transaction ID</th>

                                <th className="text-end">
                                    Amount
                                </th>
                            </tr>
                        </thead>

                        <tbody>
                            {recentTransactions.map(
                                transaction => (
                                    <tr
                                        key={
                                            transaction.transactionId
                                        }
                                    >
                                        <td>
                                            {formatDate(
                                                transaction.calendarDate
                                            )}
                                        </td>

                                        <td>
                                            #
                                            {transaction.transactionId}
                                        </td>

                                        <td className="text-end fw-bold">
                                            {formatCurrency(
                                                transaction.amount
                                            )}
                                        </td>
                                    </tr>
                                )
                            )}
                        </tbody>
                    </Table>
                )}

                <Button
                    as={Link}
                    to="/financial-summary"
                    variant="outline-primary"
                    className="mt-2"
                >
                    Manage Transactions
                </Button>
            </Card.Body>
        </Card>
    );

    // ======================================
    // Step 92: Monthly transaction chart
    // ======================================

    const renderMonthlyTransactions = () => (
        <Card className="dashboard-card h-100">
            <Card.Body>
                <h3 className="section-heading">
                    Monthly Transaction Totals
                </h3>

                <p className="text-muted small">
                    Total recorded transaction amounts
                    grouped by calendar month.
                </p>

                {monthlyTotals.length === 0 ? (
                    <div className="dashboard-empty-state">
                        No monthly transaction data
                        is available.
                    </div>
                ) : (
                    <div className="dashboard-chart">
                        <ResponsiveContainer
                            width="100%"
                            height="100%"
                        >
                            <BarChart
                                data={monthlyTotals}
                                margin={{
                                    top: 10,
                                    right: 15,
                                    left: 10,
                                    bottom: 10
                                }}
                            >
                                <CartesianGrid
                                    strokeDasharray="3 3"
                                    vertical={false}
                                    stroke="#edf0f5"
                                />

                                <XAxis
                                    dataKey="month"
                                    tickFormatter={formatMonth}
                                    fontSize={12}
                                    stroke="#64748b"
                                />

                                <YAxis
                                    fontSize={12}
                                    stroke="#64748b"
                                    tickFormatter={value =>
                                        `$${value.toLocaleString(
                                            'en-US'
                                        )}`
                                    }
                                />

                                <Tooltip
                                    labelFormatter={formatMonth}
                                    formatter={value => [
                                        formatCurrency(value),
                                        'Transaction Total'
                                    ]}
                                />

                                <Bar
                                    dataKey="totalAmount"
                                    fill="#2764e7"
                                    radius={[6, 6, 0, 0]}
                                />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                )}

                <p className="text-muted small mb-0">
                    Transaction totals do not represent
                    net income or historical savings balances.
                </p>
            </Card.Body>
        </Card>
    );

    // ======================================
    // Unified Dashboard layout
    // ======================================

    return (
        <Container
            fluid
            className="dashboard-page px-4 py-4"
        >
            <AppHeader />

            <Row className="align-items-center mb-4">
                <Col>
                    <h1 className="dashboard-heading">
                        Welcome back, {firstName}!
                    </h1>

                    <p className="text-muted mb-0">
                        Here is an overview of your
                        financial progress.
                    </p>
                </Col>

                <Col xs="auto" className="d-flex gap-2">
                    <Button
                        as={Link}
                        to="/ai-chat"
                        variant="primary"
                    >
                        ✦ Ask AI Assistant
                    </Button>

                    <Button
                        variant="outline-primary"
                        onClick={refreshDashboard}
                    >
                        Refresh Dashboard
                    </Button>
                </Col>
            </Row>

            {renderAccountProgression()}

            {renderBudgetSummary()}

            <Row className="g-4 mb-4">
                <Col lg={6}>
                    {renderEmergencySavings()}
                </Col>

                <Col lg={6}>
                    {renderBudgetBreakdown()}
                </Col>
            </Row>

            <Row className="g-4 mb-4">
                <Col xl={4} md={6}>
                    {renderAccounts()}
                </Col>

                <Col xl={4} md={6}>
                    {renderWishlists()}
                </Col>

                <Col xl={4} md={12}>
                    {renderMonthlyGoals()}
                </Col>
            </Row>

            <Row className="g-4 mb-4">
                <Col lg={6}>
                    {renderRecentTransactions()}
                </Col>

                <Col lg={6}>
                    {renderMonthlyTransactions()}
                </Col>
            </Row>
        </Container>
    );
}

export default Dashboard;
