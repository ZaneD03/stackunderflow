
import { useEffect, useState } from 'react';
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';
import Card from 'react-bootstrap/Card';
import Row from 'react-bootstrap/Row';
import Col from 'react-bootstrap/Col';
import Alert from 'react-bootstrap/Alert';
import Spinner from 'react-bootstrap/Spinner';
import Modal from 'react-bootstrap/Modal';

import AppHeader from '../components/header';
import { useAuth } from '../context/AuthContext';

import {
    getBudgetSummary,
    saveBudgetReport,
    clearBudget,
    normalizeBudgetSummary
} from '../api/budget';

import {
    centsToDollars,
    dollarsToCents
} from '../api/money';

const EXPENSE_CATEGORIES = [
    'Housing / Rent',
    'Utilities',
    'Gas',
    'Groceries',
    'Entertainment',
    'Other Expenses'
];

const MAX_AMOUNT_CENTS = 100000000000;
const MAX_RECORDS = 100;

// Convert a dollar amount into formatted currency.
function money(amount) {
    return Number(amount || 0).toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD'
    });
}

// Create editable form records from saved database records.
function createDraft(summary) {
    const income = summary.income.map(item => ({
        id: item.incomeId,
        name: item.name,
        amount: centsToDollars(
            item.amountMonthlyCents
        ).toFixed(2)
    }));

    const expenses = summary.expenses.map(item => ({
        id: item.expenseId,
        name: item.name,
        amount: centsToDollars(
            item.amountMonthlyCents
        ).toFixed(2)
    }));

    if (income.length === 0) {
        income.push({
            name: 'Monthly Income',
            amount: ''
        });
    }

    // Include the original six expense categories
    // without removing additional saved records.
    EXPENSE_CATEGORIES.forEach(category => {
        const exists = expenses.some(item =>
            item.name.toLowerCase() ===
            category.toLowerCase()
        );

        if (!exists && expenses.length < MAX_RECORDS) {
            expenses.push({
                name: category,
                amount: ''
            });
        }
    });

    return { income, expenses };
}

// Validate and convert editable records into API DTOs.
function prepareRecords(records, type) {
    const result = [];

    if (records.length > MAX_RECORDS) {
        throw new Error(
            `A maximum of ${MAX_RECORDS} ${type} records is allowed.`
        );
    }

    for (const record of records) {
        const name = record.name.trim();
        const amount = record.amount.trim();

        // Blank new expense fields are optional.
        if (
            type === 'expense' &&
            !record.id &&
            amount === ''
        ) {
            continue;
        }

        if (!name || name.length > 100) {
            throw new Error(
                'Record names must contain 1–100 characters.'
            );
        }

        if (
            amount === '' ||
            !/^\d+(\.\d{1,2})?$/.test(amount)
        ) {
            throw new Error(
                `Enter a valid amount for ${name}.`
            );
        }

        const cents = dollarsToCents(amount);

        if (
            !Number.isSafeInteger(cents) ||
            cents < 0 ||
            cents > MAX_AMOUNT_CENTS
        ) {
            throw new Error(
                `The amount for ${name} is outside the allowed range.`
            );
        }

        const item = {
            name,
            amountMonthlyCents: cents
        };

        if (record.id != null) {
            item.id = record.id;
        }

        result.push(item);
    }

    return result;
}

function calculateDraftTotal(records) {
    return records.reduce((total, record) => {
        const amount = Number(record.amount);

        if (!Number.isFinite(amount) || amount < 0) {
            return total;
        }

        return total + dollarsToCents(amount);
    }, 0);
}

function getErrorMessage(error) {
    const validationErrors = error.data?.errors;

    if (validationErrors) {
        return Object.values(validationErrors)
            .flat()
            .join(' ');
    }

    return error.message || 'An unexpected error occurred.';
}

function BudgetPage() {
    const { user, logout } = useAuth();

    const [screen, setScreen] = useState(0);
    const [summary, setSummary] = useState(null);

    const [income, setIncome] = useState([]);
    const [expenses, setExpenses] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const [showReset, setShowReset] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);

    const userId = user?.userId;

    // ==========================================
    // LOAD EXISTING BUDGET
    // ==========================================

    useEffect(() => {
        const controller = new AbortController();
        let active = true;

        async function loadBudget() {
            setLoading(true);
            setError('');
            setSummary(null);
            setIncome([]);
            setExpenses([]);

            try {
                const data = await getBudgetSummary({
                    signal: controller.signal
                });

                if (!active) return;

                setSummary(data);

                const draft = createDraft(data);

                setIncome(draft.income);
                setExpenses(draft.expenses);

                setScreen(data.hasBudget ? 2 : 0);
            }
            catch (err) {
                if (!active) return;

                if (err.status === 401) {
                    logout();
                    return;
                }

                setError(getErrorMessage(err));
            }
            finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        if (userId) {
            loadBudget();
        }

        return () => {
            active = false;
            controller.abort();
        };
    }, [userId, logout, reloadKey]);

    // ==========================================
    // FORM MANAGEMENT
    // ==========================================

    function updateRecord(setRecords, index, field, value) {
        setRecords(previous =>
            previous.map((record, position) =>
                position === index
                    ? { ...record, [field]: value }
                    : record
            )
        );
    }

    function addRecord(setRecords, name) {
        setRecords(previous => {
            if (previous.length >= MAX_RECORDS) {
                return previous;
            }

            return [
                ...previous,
                { name, amount: '' }
            ];
        });
    }

    function removeRecord(setRecords, index) {
        setRecords(previous =>
            previous.filter((_, position) =>
                position !== index
            )
        );
    }

    function handleEdit() {
        if (!summary) return;

        const draft = createDraft(summary);

        setIncome(draft.income);
        setExpenses(draft.expenses);
        setError('');
        setScreen(1);
    }

    function handleCancel() {
        const draft = createDraft(summary);

        setIncome(draft.income);
        setExpenses(draft.expenses);
        setError('');

        setScreen(summary.hasBudget ? 2 : 0);
    }

    // ==========================================
    // SAVE COMPLETE BUDGET REPORT
    // ==========================================

    async function handleSubmit(event) {
        event.preventDefault();

        if (saving) return;

        setError('');

        let report;

        try {
            report = {
                income: prepareRecords(income, 'income'),
                expenses: prepareRecords(expenses, 'expense')
            };

            if (report.income.length === 0) {
                throw new Error(
                    'Please enter at least one income record.'
                );
            }
        }
        catch (err) {
            setError(err.message);
            return;
        }

        setSaving(true);

        try {
            const response = await saveBudgetReport(report);
            const data = normalizeBudgetSummary(response);

            setSummary(data);

            const draft = createDraft(data);

            setIncome(draft.income);
            setExpenses(draft.expenses);
            setScreen(2);
        }
        catch (err) {
            if (err.status === 401) {
                logout();
                return;
            }

            setError(getErrorMessage(err));
        }
        finally {
            setSaving(false);
        }
    }

    // ==========================================
    // CLEAR SAVED BUDGET
    // ==========================================

    async function handleReset() {
        if (saving) return;

        setSaving(true);
        setError('');

        try {
            await clearBudget();

            setShowReset(false);
            setLoading(true);

            // Retrieve the authoritative empty budget.
            setReloadKey(previous => previous + 1);
        }
        catch (err) {
            if (err.status === 401) {
                logout();
                return;
            }

            setShowReset(false);
            setError(getErrorMessage(err));
        }
        finally {
            setSaving(false);
        }
    }

    // ==========================================
    // EDITABLE FORM RECORD
    // ==========================================

    function renderRecord(
        record,
        index,
        setRecords,
        type
    ) {
        return (
            <Col md={6} key={index}>
                <Card className="mb-3">
                    <Card.Body>
                        <Form.Group
                            className="mb-3"
                            controlId={`${type}-name-${index}`}
                        >
                            <Form.Label>Name</Form.Label>

                            <Form.Control
                                type="text"
                                maxLength={100}
                                value={record.name}
                                onChange={event =>
                                    updateRecord(
                                        setRecords,
                                        index,
                                        'name',
                                        event.target.value
                                    )
                                }
                            />
                        </Form.Group>

                        <Form.Group
                            className="mb-3"
                            controlId={`${type}-amount-${index}`}
                        >
                            <Form.Label>
                                {record.name || 'Monthly amount'} ($)
                            </Form.Label>

                            <Form.Control
                                type="number"
                                min="0"
                                max="1000000000"
                                step="0.01"
                                placeholder="0.00"
                                required={
                                    type === 'income' ||
                                    record.id != null
                                }
                                value={record.amount}
                                onChange={event =>
                                    updateRecord(
                                        setRecords,
                                        index,
                                        'amount',
                                        event.target.value
                                    )
                                }
                            />
                        </Form.Group>

                        <Button
                            type="button"
                            size="sm"
                            variant="outline-danger"
                            onClick={() =>
                                removeRecord(setRecords, index)
                            }
                            disabled={
                                type === 'income' &&
                                income.length === 1
                            }
                        >
                            Remove
                        </Button>
                    </Card.Body>
                </Card>
            </Col>
        );
    }

    // ==========================================
    // LOADING SCREEN
    // ==========================================

    if (loading) {
        return (
            <div>
                <AppHeader />

                <div className="container py-5 text-center">
                    <Spinner
                        animation="border"
                        role="status"
                    />

                    <p className="mt-3">
                        Loading your budget...
                    </p>
                </div>
            </div>
        );
    }

    // ==========================================
    // INITIAL REQUEST FAILURE
    // ==========================================

    if (!summary) {
        return (
            <div>
                <AppHeader />

                <div className="container py-4">
                    <h2>Manage Your Budget</h2>

                    <Alert variant="danger">
                        {error || 'Unable to load your budget.'}
                    </Alert>

                    <Button
                        onClick={() =>
                            setReloadKey(previous => previous + 1)
                        }
                    >
                        Try Again
                    </Button>
                </div>
            </div>
        );
    }

    // ==========================================
    // SCREEN 0: NO EXISTING REPORT
    // ==========================================

    if (screen === 0) {
        return (
            <div>
                <AppHeader />

                <div className="container py-5">
                    <Card
                        className="text-center mx-auto p-4"
                        style={{ maxWidth: '750px' }}
                    >
                        <Card.Body>
                            <h2>Manage Your Budget</h2>

                            <p className="mt-4">
                                Click below to report your
                                income and expense information.
                            </p>

                            <Button
                                variant="success"
                                className="mt-3 px-5"
                                onClick={handleEdit}
                            >
                                Start
                            </Button>
                        </Card.Body>
                    </Card>
                </div>
            </div>
        );
    }

    // ==========================================
    // SCREEN 1: INCOME AND EXPENSE FORM
    // ==========================================

    if (screen === 1) {
    const draftIncome = calculateDraftTotal(income);
    const draftExpenses = calculateDraftTotal(expenses);

    const draftRemaining = draftIncome - draftExpenses;

    const draftExpensePercentage =
        draftIncome > 0
            ? (draftExpenses / draftIncome) * 100
            : null;

    const draftRemainingPercentage =
        draftIncome > 0
            ? (draftRemaining / draftIncome) * 100
            : null;

    const hasDeficit = draftRemaining < 0;

        return (
            <div>
                <AppHeader />

                <div className="container py-4">
                    <h2>Report Your Income and Expenses</h2>

                    <p className="text-muted">
                        Enter your monthly income and
                        spending below.
                    </p>

                    {error && (
                        <Alert variant="danger">
                            {error}
                        </Alert>
                    )}

                    <Form onSubmit={handleSubmit}>
                        <fieldset disabled={saving}>
                            <Card className="mb-4">
                                <Card.Body>
                                    <h5>Monthly Income</h5>

                                    <Row>
                                        {income.map((record, index) =>
                                            renderRecord(
                                                record,
                                                index,
                                                setIncome,
                                                'income'
                                            )
                                        )}
                                    </Row>

                                    <Button
                                        type="button"
                                        variant="outline-success"
                                        onClick={() =>
                                            addRecord(
                                                setIncome,
                                                'Additional Income'
                                            )
                                        }
                                        disabled={
                                            income.length >= MAX_RECORDS
                                        }
                                    >
                                        Add Income Source
                                    </Button>

                                    <hr />

                                    <div className="d-flex justify-content-between">
                                        <strong>Total Monthly Income</strong>

                                        <strong>
                                            {money(centsToDollars(draftIncome))}
                                        </strong>
                                    </div>
                                </Card.Body>
                            </Card>

                            <Card className="mb-4">
                                <Card.Body>
                                    <h5>Monthly Expenses</h5>

                                    <Row>
                                        {expenses.map((record, index) =>
                                            renderRecord(
                                                record,
                                                index,
                                                setExpenses,
                                                'expense'
                                            )
                                        )}
                                    </Row>

                                    <Button
                                        type="button"
                                        variant="outline-success"
                                        onClick={() =>
                                            addRecord(
                                                setExpenses,
                                                'Additional Expense'
                                            )
                                        }
                                        disabled={
                                            expenses.length >= MAX_RECORDS
                                        }
                                    >
                                        Add Expense
                                    </Button>

                                    <hr />

                                    <div className="d-flex justify-content-between">
                                        <strong>Current Expense Total</strong>

                                        <strong>
                                            {money(centsToDollars(draftExpenses))}
                                        </strong>
                                    </div>
                                </Card.Body>
                            </Card>

                            
<Card className="mb-4">
    <Card.Body>
        <h5>Budget Preview</h5>

        <p className="text-muted">
            Review your estimated monthly finances
            before submitting your report.
        </p>

        <Row className="g-3 mb-4">
            <Col md={4}>
                <Card className="h-100">
                    <Card.Body>
                        <h6>Monthly Income</h6>

                        <h4 className="text-success">
                            {money(
                                centsToDollars(draftIncome)
                            )}
                        </h4>
                    </Card.Body>
                </Card>
            </Col>

            <Col md={4}>
                <Card className="h-100">
                    <Card.Body>
                        <h6>Monthly Expenses</h6>

                        <h4>
                            {money(
                                centsToDollars(draftExpenses)
                            )}
                        </h4>
                    </Card.Body>
                </Card>
            </Col>

            <Col md={4}>
                <Card className="h-100">
                    <Card.Body>
                        <h6>Remaining Money</h6>

                        <h4 className={
                            hasDeficit
                                ? 'text-danger'
                                : 'text-success'
                        }>
                            {money(
                                centsToDollars(draftRemaining)
                            )}
                        </h4>
                    </Card.Body>
                </Card>
            </Col>
        </Row>

        <div className="d-flex justify-content-between py-2">
            <span>Expense-to-Income Ratio</span>

            <strong>
                {draftExpensePercentage === null
                    ? 'N/A'
                    : `${draftExpensePercentage.toFixed(2)}%`}
            </strong>
        </div>

        <div className="d-flex justify-content-between py-2">
            <span>Remaining Income Percentage</span>

            <strong className={
                hasDeficit
                    ? 'text-danger'
                    : 'text-success'
            }>
                {draftRemainingPercentage === null
                    ? 'N/A'
                    : `${draftRemainingPercentage.toFixed(2)}%`}
            </strong>
        </div>

        <hr />

        {hasDeficit ? (
            <Alert variant="warning" className="mb-0">
                Your monthly expenses exceed your
                income by{' '}
                {money(
                    centsToDollars(
                        Math.abs(draftRemaining)
                    )
                )}.
            </Alert>
        ) : draftIncome === 0 ? (
            <Alert variant="secondary" className="mb-0">
                Enter your monthly income to calculate
                your budget percentages.
            </Alert>
        ) : (
            <Alert variant="success" className="mb-0">
                You have{' '}
                {money(
                    centsToDollars(draftRemaining)
                )}{' '}
                remaining after monthly expenses.
            </Alert>
        )}
    </Card.Body>
</Card>

                            <div className="d-flex gap-2">
                                <Button
                                    type="button"
                                    variant="outline-secondary"
                                    onClick={handleCancel}
                                >
                                    Cancel
                                </Button>

                                <Button
                                    type="submit"
                                    variant="success"
                                >
                                    {saving
                                        ? 'Saving Report...'
                                        : 'Submit Report'}
                                </Button>
                            </div>
                        </fieldset>
                    </Form>
                </div>
            </div>
        );
    }

    // ==========================================
    // SCREEN 2: SAVED BUDGET SUMMARY
    // ==========================================

    return (
        <div>
            <AppHeader />

            <div className="container py-4">
                <h2>Income and Expense Summary</h2>

                <p className="text-muted">
                    Here is your saved financial information.
                </p>

                {error && (
                    <Alert variant="danger">
                        {error}
                    </Alert>
                )}

                <Row className="g-3 mb-4">
                    <Col md={4}>
                        <Card className="h-100">
                            <Card.Body>
                                <h6>Total Income</h6>

                                <h3 className="text-success">
                                    {money(summary.totalIncome)}
                                </h3>
                            </Card.Body>
                        </Card>
                    </Col>

                    <Col md={4}>
                        <Card className="h-100">
                            <Card.Body>
                                <h6>Total Expenses</h6>

                                <h3>
                                    {money(summary.totalExpenses)}
                                </h3>
                            </Card.Body>
                        </Card>
                    </Col>

                    <Col md={4}>
                        <Card className="h-100">
                            <Card.Body>
                                <h6>Remaining Money</h6>

                                <h3 className={
                                    summary.remaining < 0
                                        ? 'text-danger'
                                        : 'text-success'
                                }>
                                    {money(summary.remaining)}
                                </h3>
                            </Card.Body>
                        </Card>
                    </Col>
                </Row>

                <Card className="mb-4">
                    <Card.Body>
                        <h5>Income Breakdown</h5>

                        {summary.income.map(record => (
                            <div
                                key={record.incomeId}
                                className="d-flex justify-content-between py-2"
                            >
                                <span>{record.name}</span>

                                <span>
                                    {money(centsToDollars(
                                        record.amountMonthlyCents
                                    ))}
                                </span>
                            </div>
                        ))}

                        <hr />

                        <div className="d-flex justify-content-between">
                            <strong>Total Income</strong>

                            <strong>
                                {money(summary.totalIncome)}
                            </strong>
                        </div>
                    </Card.Body>
                </Card>

                <Card className="mb-4">
                    <Card.Body>
                        <h5>Expense Breakdown</h5>

                        {summary.expenses.length === 0 && (
                            <p className="text-muted">
                                No expenses reported.
                            </p>
                        )}

                        {summary.expenses.map(record => (
                            <div
                                key={record.expenseId}
                                className="d-flex justify-content-between py-2"
                            >
                                <span>{record.name}</span>

                                <span>
                                    {money(centsToDollars(
                                        record.amountMonthlyCents
                                    ))}
                                </span>
                            </div>
                        ))}

                        <hr />

                        <div className="d-flex justify-content-between">
                            <strong>Total Expenses</strong>

                            <strong>
                                {money(summary.totalExpenses)}
                            </strong>
                        </div>
                    </Card.Body>
                </Card>

                <Card className="mb-4">
                    <Card.Body>
                        <h5>Expense-to-Income Ratio</h5>

                        <h3>
                            {summary.expensePercentage === null
                                ? 'N/A'
                                : `${Number(
                                    summary.expensePercentage
                                ).toFixed(2)}%`}
                        </h3>

                        <p className="text-muted mb-0">
                            Percentage of monthly income
                            allocated to expenses.
                        </p>
                    </Card.Body>
                </Card>

                <Alert variant={
                    summary.remaining < 0
                        ? 'warning'
                        : 'success'
                }>
                    {summary.remaining < 0
                        ? `Your expenses exceed your income by ${
                            money(Math.abs(summary.remaining))
                        }.`
                        : `You have ${
                            money(summary.remaining)
                        } remaining after expenses.`}
                </Alert>

                <div className="d-flex gap-2">
                    <Button
                        variant="success"
                        onClick={handleEdit}
                        disabled={saving}
                    >
                        Edit Report
                    </Button>

                    <Button
                        variant="outline-secondary"
                        onClick={() => setShowReset(true)}
                        disabled={saving}
                    >
                        Start Over
                    </Button>
                </div>
            </div>

            <Modal
                show={showReset}
                onHide={() => {
                    if (!saving) setShowReset(false);
                }}
                backdrop={saving ? 'static' : true}
                keyboard={!saving}
                centered
            >
                <Modal.Header closeButton={!saving}>
                    <Modal.Title>
                        Clear Your Budget?
                    </Modal.Title>
                </Modal.Header>

                <Modal.Body>
                    This will permanently delete your saved
                    monthly income and expense records.
                    This action cannot be undone.
                </Modal.Body>

                <Modal.Footer>
                    <Button
                        variant="secondary"
                        onClick={() => setShowReset(false)}
                        disabled={saving}
                    >
                        Cancel
                    </Button>

                    <Button
                        variant="danger"
                        onClick={handleReset}
                        disabled={saving}
                    >
                        {saving
                            ? 'Clearing...'
                            : 'Clear Budget'}
                    </Button>
                </Modal.Footer>
            </Modal>
        </div>
    );
}

export default BudgetPage;
