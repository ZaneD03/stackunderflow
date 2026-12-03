
import { useEffect, useState } from 'react';

import { Link } from 'react-router-dom';

import {
    Alert,
    Button,
    Card,
    Col,
    ProgressBar,
    Row,
    Spinner,
    Table
} from 'react-bootstrap';

import {
    ResponsiveContainer,
    BarChart,
    Bar,
    CartesianGrid,
    XAxis,
    YAxis,
    Tooltip
} from 'recharts';

import { useAuth } from '../context/AuthContext';

import {
    getFinancialSummaryData
} from '../api/financialSummary';

import './FinancialReport.css';

// ==========================================
// Formatting helpers
// ==========================================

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

const currency = value =>
    value == null
        ? 'N/A'
        : currencyFormatter.format(value);

const percentage = value =>
    value == null
        ? 'N/A'
        : `${percentageFormatter.format(value)}%`;

const clampPercentage = value =>
    Math.min(100, Math.max(0, value ?? 0));

function formatMonth(month) {
    const date = new Date(`${month}-01T12:00:00`);

    return Number.isNaN(date.getTime())
        ? month
        : date.toLocaleDateString('en-US', {
            month: 'short',
            year: 'numeric'
        });
}

function getInsightVariant(severity) {
    switch (severity) {
        case 'success':
            return 'success';

        case 'warning':
            return 'warning';

        case 'danger':
            return 'danger';

        default:
            return 'info';
    }
}

// ==========================================
// Reusable metric card
// ==========================================

function MetricCard({
    label,
    value,
    description,
    variant = ''
}) {
    return (
        <Card className="financial-report-card h-100">
            <Card.Body>
                <div className="financial-report-label">
                    {label}
                </div>

                <div
                    className={
                        `financial-report-value ${variant}`
                    }
                >
                    {value}
                </div>

                {description && (
                    <div className="text-muted small mt-2">
                        {description}
                    </div>
                )}
            </Card.Body>
        </Card>
    );
}

// ==========================================
// Financial reporting component
// ==========================================

export default function FinancialReport({
    month,
    reloadKey = 0
}) {
    const { user, logout } = useAuth();

    const userId = user?.userId;

    const [report, setReport] = useState(null);

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState('');

    const [retryKey, setRetryKey] = useState(0);

    // ======================================
    // Retrieve authenticated financial report
    // ======================================

    useEffect(() => {
        if (!userId || !month) {
            setReport(null);
            setLoading(false);
            return;
        }

        const controller = new AbortController();

        let active = true;

        async function loadReport() {
            setLoading(true);
            setError('');
            setReport(null);

            try {
                const response =
                    await getFinancialSummaryData(
                        { month },
                        { signal: controller.signal }
                    );

                if (active) {
                    setReport({
                        ...response,
                        loadedForUserId: userId,
                        loadedForReloadKey: reloadKey
                    });
                }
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
                    requestError.message ||
                    'Unable to load financial analysis.'
                );
            }
            finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        loadReport();

        return () => {
            active = false;
            controller.abort();
        };
    }, [
        userId,
        month,
        reloadKey,
        retryKey,
        logout
    ]);

    // ======================================
    // Loading and error states
    // ======================================

    if (loading) {
        return (
            <div
                className="financial-report-loading"
                role="status"
            >
                <Spinner
                    animation="border"
                    variant="primary"
                    size="sm"
                />

                <span>Loading financial analysis...</span>
            </div>
        );
    }

    if (error) {
        return (
            <Alert variant="danger" className="mb-4">
                <Alert.Heading className="fs-6">
                    Financial analysis unavailable
                </Alert.Heading>

                <p>{error}</p>

                <Button
                    size="sm"
                    variant="outline-danger"
                    onClick={() =>
                        setRetryKey(previous => previous + 1)
                    }
                >
                    Try Again
                </Button>
            </Alert>
        );
    }

    if (
        !report ||
        report.loadedForUserId !== userId ||
        report.loadedForReloadKey !== reloadKey ||
        report.month !== month
    ) {
        return null;
    }

    const {
        budget,
        budgetAnalysis: analysis,
        emergencyFund,
        monthlyGoals,
        transactionReport,
        monthlyTotals,
        insights
    } = report;

    // ======================================
    // Step 101: Current budget metrics
    // ======================================

    const renderBudgetMetrics = () => (
        <Row className="g-3 mb-4">
            <Col xl={3} md={6}>
                <MetricCard
                    label="Monthly Income"
                    value={currency(analysis.totalIncome)}
                    variant="text-success"
                    description="Current recurring income"
                />
            </Col>

            <Col xl={3} md={6}>
                <MetricCard
                    label="Monthly Expenses"
                    value={currency(analysis.totalExpenses)}
                    variant="text-danger"
                    description="Current recurring expenses"
                />
            </Col>

            <Col xl={3} md={6}>
                <MetricCard
                    label="Remaining Budget"
                    value={currency(analysis.remaining)}
                    variant={
                        analysis.hasDeficit
                            ? 'text-danger'
                            : 'text-success'
                    }
                    description="Income minus recurring expenses"
                />
            </Col>

            <Col xl={3} md={6}>
                <MetricCard
                    label="Monthly Financial Targets"
                    value={currency(analysis.monthlyTargets)}
                    description={
                        `${monthlyGoals.goalCount} recorded goal(s)`
                    }
                />
            </Col>
        </Row>
    );

    // ======================================
    // Step 101: Income allocation analysis
    // ======================================

    const renderIncomeAllocation = () => (
        <Card className="financial-report-card h-100">
            <Card.Body>
                <h3 className="financial-report-heading">
                    Monthly Income Allocation
                </h3>

                <p className="text-muted small">
                    Current recurring budget and financial targets.
                </p>

                {!analysis.hasBudget && (
                    <Alert variant="light">
                        No recurring budget has been established.
                    </Alert>
                )}

                {analysis.totalIncome > 0 &&
                 analysis.unallocatedBudget >= 0 &&
                 analysis.totalExpenses >= 0 &&
                 analysis.monthlyTargets >= 0 ? (
                    <ProgressBar
                        className="financial-allocation-bar"
                    >
                        <ProgressBar
                            key="expenses"
                            variant="secondary"
                            now={
                                analysis.totalExpenses /
                                analysis.totalIncome * 100
                            }
                            aria-label="Recurring expenses"
                        />

                        <ProgressBar
                            key="targets"
                            variant="primary"
                            now={
                                analysis.monthlyTargets /
                                analysis.totalIncome * 100
                            }
                            aria-label="Monthly financial targets"
                        />

                        <ProgressBar
                            key="remaining"
                            variant="success"
                            now={
                                analysis.unallocatedBudget /
                                analysis.totalIncome * 100
                            }
                            aria-label="Unallocated budget"
                        />
                    </ProgressBar>
                ) : (
                    <Alert variant="light" className="small">
                        {analysis.totalIncome <= 0
                            ? 'Positive income is required to calculate allocation percentages.'
                            : 'A proportional allocation chart is unavailable for an overallocated budget.'}
                    </Alert>
                )}

                <Table
                    responsive
                    className="financial-report-table mt-3"
                >
                    <thead>
                        <tr>
                            <th>Allocation</th>
                            <th className="text-end">Amount</th>
                            <th className="text-end">Income %</th>
                        </tr>
                    </thead>

                    <tbody>
                        <tr>
                            <td>
                                <span className="allocation-dot bg-secondary" />
                                Recurring expenses
                            </td>

                            <td className="text-end">
                                {currency(analysis.totalExpenses)}
                            </td>

                            <td className="text-end">
                                {percentage(analysis.expensePercentage)}
                            </td>
                        </tr>

                        <tr>
                            <td>
                                <span className="allocation-dot bg-primary" />
                                Monthly targets
                            </td>

                            <td className="text-end">
                                {currency(analysis.monthlyTargets)}
                            </td>

                            <td className="text-end">
                                {percentage(analysis.targetPercentage)}
                            </td>
                        </tr>

                        <tr className="fw-bold">
                            <td>
                                <span
                                    className={
                                        `allocation-dot ${
                                            analysis.unallocatedBudget < 0
                                                ? 'bg-danger'
                                                : 'bg-success'
                                        }`
                                    }
                                />
                                Unallocated budget
                            </td>

                            <td
                                className={
                                    `text-end ${
                                        analysis.unallocatedBudget < 0
                                            ? 'text-danger'
                                            : 'text-success'
                                    }`
                                }
                            >
                                {currency(
                                    analysis.unallocatedBudget
                                )}
                            </td>

                            <td className="text-end">
                                {percentage(
                                    analysis.unallocatedPercentage
                                )}
                            </td>
                        </tr>
                    </tbody>
                </Table>

                {analysis.hasDeficit && (
                    <Alert variant="danger" className="small">
                        Recurring expenses exceed reported income.
                    </Alert>
                )}

                {analysis.targetsExceedBudget && (
                    <Alert variant="warning" className="small">
                        Monthly financial targets exceed
                        the remaining recurring budget.
                    </Alert>
                )}

                <p className="text-muted small">
                    Unallocated budget is a planning estimate,
                    not an actual account balance.
                </p>

                <Button
                    as={Link}
                    to="/budget"
                    variant="outline-primary"
                    size="sm"
                >
                    Manage Budget
                </Button>
            </Card.Body>
        </Card>
    );

    // ======================================
    // Step 101: Emergency savings analysis
    // ======================================

    const renderEmergencySavings = () => (
        <Card className="financial-report-card h-100">
            <Card.Body>
                <h3 className="financial-report-heading">
                    Emergency Savings Analysis
                </h3>

                <p className="text-muted small">
                    Current recorded savings balance and target.
                </p>

                {!emergencyFund.fund ? (
                    <>
                        <Alert variant="light">
                            No emergency savings goal
                            has been established.
                        </Alert>

                        <Button
                            as={Link}
                            to="/accounts"
                            variant="outline-primary"
                            size="sm"
                        >
                            Create Emergency Fund
                        </Button>
                    </>
                ) : (
                    <>
                        <div className="financial-report-value text-success">
                            {currency(emergencyFund.current)}
                        </div>

                        <div className="text-muted small mb-3">
                            Goal: {currency(emergencyFund.goal)}
                        </div>

                        <ProgressBar
                            now={clampPercentage(
                                emergencyFund.percent
                            )}
                            variant={
                                emergencyFund.goalReached
                                    ? 'success'
                                    : 'primary'
                            }
                            className="financial-savings-progress"
                            aria-label="Emergency savings completion"
                        />

                        <div className="d-flex justify-content-between flex-wrap gap-2 mt-2">
                            <span className="small fw-semibold">
                                {percentage(emergencyFund.percent)}
                                {' '}completed
                            </span>

                            <span className="small text-muted">
                                {currency(emergencyFund.remaining)}
                                {' '}remaining
                            </span>
                        </div>

                        <Alert
                            variant={
                                emergencyFund.goalReached
                                    ? 'success'
                                    : 'info'
                            }
                            className="mt-3 small"
                        >
                            {emergencyFund.goalReached
                                ? 'Emergency savings goal reached.'
                                : 'Emergency savings goal in progress.'}
                        </Alert>

                        <Button
                            as={Link}
                            to={
                                `/account/${emergencyFund.fund.accountId}`
                            }
                            variant="outline-primary"
                            size="sm"
                        >
                            Manage Emergency Savings
                        </Button>
                    </>
                )}
            </Card.Body>
        </Card>
    );

    // ======================================
    // Step 101: Detailed recurring expenses
    // ======================================

    const renderExpenseBreakdown = () => (
        <Card className="financial-report-card h-100">
            <Card.Body>
                <h3 className="financial-report-heading">
                    Recurring Expense Breakdown
                </h3>

                {budget.breakdown.length === 0 ? (
                    <p className="text-muted small">
                        No recurring expenses have been recorded.
                    </p>
                ) : (
                    <Table
                        responsive
                        className="financial-report-table"
                    >
                        <thead>
                            <tr>
                                <th>Expense</th>
                                <th className="text-end">
                                    Monthly Amount
                                </th>
                            </tr>
                        </thead>

                        <tbody>
                            {budget.breakdown.map(expense => (
                                <tr key={expense.expenseId}>
                                    <td>{expense.name}</td>

                                    <td className="text-end">
                                        {currency(expense.value)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>

                        <tfoot>
                            <tr className="fw-bold">
                                <td>Total</td>

                                <td className="text-end">
                                    {currency(analysis.totalExpenses)}
                                </td>
                            </tr>
                        </tfoot>
                    </Table>
                )}
            </Card.Body>
        </Card>
    );

    // ======================================
    // Step 101: Monthly financial targets
    // ======================================

    const renderMonthlyGoals = () => (
        <Card className="financial-report-card h-100">
            <Card.Body>
                <h3 className="financial-report-heading">
                    Monthly Financial Targets
                </h3>

                <div className="financial-report-value mb-3">
                    {currency(monthlyGoals.totalAmount)}
                </div>

                {!monthlyGoals.hasGoals ? (
                    <p className="text-muted small">
                        No monthly financial targets
                        have been established.
                    </p>
                ) : (
                    <Table
                        responsive
                        className="financial-report-table"
                    >
                        <thead>
                            <tr>
                                <th>Goal</th>
                                <th className="text-end">
                                    Target Amount
                                </th>
                            </tr>
                        </thead>

                        <tbody>
                            {monthlyGoals.goals.map(
                                (goal, index) => (
                                    <tr key={goal.monthlyGoalId}>
                                        <td>
                                            Monthly Goal {index + 1}
                                        </td>

                                        <td className="text-end">
                                            {currency(goal.amount)}
                                        </td>
                                    </tr>
                                )
                            )}
                        </tbody>
                    </Table>
                )}

                <p className="text-muted small mb-0">
                    Financial targets represent planned amounts,
                    not completed savings contributions.
                </p>
            </Card.Body>
        </Card>
    );

    // ======================================
    // Step 102: Monthly transaction statistics
    // ======================================

    const renderTransactionStatistics = () => (
        <>
            <h2 className="financial-report-section-title">
                Transaction Analysis — {formatMonth(month)}
            </h2>

            <Row className="g-3 mb-4">
                <Col xl={3} md={6}>
                    <MetricCard
                        label="Total Recorded Amount"
                        value={currency(
                            transactionReport.totalAmount
                        )}
                    />
                </Col>

                <Col xl={3} md={6}>
                    <MetricCard
                        label="Transaction Count"
                        value={
                            transactionReport.transactionCount
                        }
                    />
                </Col>

                <Col xl={3} md={6}>
                    <MetricCard
                        label="Average Transaction"
                        value={currency(
                            transactionReport.averageAmount
                        )}
                    />
                </Col>

                <Col xl={3} md={6}>
                    <MetricCard
                        label="Largest Transaction"
                        value={currency(
                            transactionReport.largestAmount
                        )}
                        description={
                            `Smallest: ${
                                currency(
                                    transactionReport.smallestAmount
                                )
                            }`
                        }
                    />
                </Col>
            </Row>
        </>
    );

    // ======================================
    // Step 102: Monthly transaction chart
    // ======================================

    const renderMonthlyChart = () => (
        <Card className="financial-report-card mb-4">
            <Card.Body>
                <h3 className="financial-report-heading">
                    Monthly Transaction Totals
                </h3>

                <p className="text-muted small">
                    Recorded transaction amounts across
                    all available calendar months.
                </p>

                {monthlyTotals.length === 0 ? (
                    <Alert variant="light">
                        No monthly transaction data is available.
                    </Alert>
                ) : (
                    <div className="financial-report-chart">
                        <ResponsiveContainer
                            width="100%"
                            height="100%"
                        >
                            <BarChart
                                data={monthlyTotals}
                                margin={{
                                    top: 10,
                                    right: 20,
                                    left: 20,
                                    bottom: 10
                                }}
                            >
                                <CartesianGrid
                                    strokeDasharray="3 3"
                                    vertical={false}
                                />

                                <XAxis
                                    dataKey="month"
                                    tickFormatter={formatMonth}
                                    fontSize={12}
                                />

                                <YAxis
                                    tickFormatter={value =>
                                        `$${value.toLocaleString('en-US')}`
                                    }
                                    fontSize={12}
                                />

                                <Tooltip
                                    labelFormatter={formatMonth}
                                    formatter={value => [
                                        currency(value),
                                        'Recorded Amount'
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
                    Recorded transaction totals do not
                    represent net income, expenses,
                    or historical savings balances.
                </p>
            </Card.Body>
        </Card>
    );

    // ======================================
    // Step 103: Financial feedback
    // ======================================

    const renderFinancialInsights = () => (
        <Card className="financial-report-card mb-4">
            <Card.Body>
                <h3 className="financial-report-heading">
                    Financial Feedback and Insights
                </h3>

                <p className="text-muted small">
                    Automated observations based on
                    your recorded financial information.
                </p>

                {insights.length === 0 ? (
                    <p className="text-muted small">
                        No financial observations are available.
                    </p>
                ) : (
                    insights.map(insight => (
                        <Alert
                            key={insight.code}
                            variant={
                                getInsightVariant(
                                    insight.severity
                                )
                            }
                            className="financial-insight"
                        >
                            <strong>{insight.title}</strong>

                            <p className="small mb-0 mt-1">
                                {insight.message}
                            </p>
                        </Alert>
                    ))
                )}

                <p className="text-muted small mb-0">
                    Feedback is generated using predefined
                    financial rules and the information
                    you have entered.
                </p>
            </Card.Body>
        </Card>
    );

    // ======================================
    // Consolidated financial report
    // ======================================

    return (
        <section className="financial-report mb-4">
            <h2 className="financial-report-section-title">
                Current Financial Position
            </h2>

            <p className="text-muted small mb-3">
                Budget, savings, and financial targets
                reflect current records. Changing the
                reporting month only filters transaction
                statistics.
            </p>

            {renderBudgetMetrics()}

            <Row className="g-3 mb-4">
                <Col lg={7}>
                    {renderIncomeAllocation()}
                </Col>

                <Col lg={5}>
                    {renderEmergencySavings()}
                </Col>
            </Row>

            <Row className="g-3 mb-4">
                <Col lg={7}>
                    {renderExpenseBreakdown()}
                </Col>

                <Col lg={5}>
                    {renderMonthlyGoals()}
                </Col>
            </Row>

            {renderFinancialInsights()}

            {renderTransactionStatistics()}

            {renderMonthlyChart()}
        </section>
    );
}
