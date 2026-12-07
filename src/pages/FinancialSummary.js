
import { useEffect, useState } from 'react';
import FinancialReport from '../components/FinancialReport';

import {
    Alert,
    Button,
    Card,
    Col,
    Form,
    Modal,
    Row,
    Spinner
} from 'react-bootstrap';

import AppHeader from '../components/header';
import { useAuth } from '../context/AuthContext';

import {
    addTransaction,
    updateTransaction,
    deleteTransaction
} from '../api/transactions';

import {
    getFinancialSummaryData
} from '../api/financialSummary';

import { dollarsToCents } from '../api/money';

import './FinancialSummary.css';

// ==========================================
// Constants and utility functions
// ==========================================

const MAX_AMOUNT_CENTS = 100000000000;

const RECENT_TRANSACTION_LIMIT = 5;

const money = amount =>
    new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(amount);

function getCurrentDate() {
    const now = new Date();

    const year = now.getFullYear();

    const month = String(
        now.getMonth() + 1
    ).padStart(2, '0');

    const day = String(
        now.getDate()
    ).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

function getCurrentMonth() {
    return getCurrentDate().slice(0, 7);
}

function formatDate(date) {
    if (!date) {
        return 'Unavailable';
    }

    const calendarDate = date.slice(0, 10);

    const parsed = new Date(
        `${calendarDate}T12:00:00`
    );

    if (Number.isNaN(parsed.getTime())) {
        return calendarDate;
    }

    return parsed.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function formatMonth(month) {
    const parsed = new Date(
        `${month}-01T12:00:00`
    );

    if (Number.isNaN(parsed.getTime())) {
        return month;
    }

    return parsed.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long'
    });
}

function parseAmount(value) {
    const normalized = String(value).trim();

    if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
        return null;
    }

    const cents = dollarsToCents(normalized);

    if (
        !Number.isSafeInteger(cents) ||
        cents <= 0 ||
        cents > MAX_AMOUNT_CENTS
    ) {
        return null;
    }

    return cents;
}

function isValidDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    if (value.startsWith('0000-')) {
        return false;
    }

    const parsed = new Date(
        `${value}T00:00:00Z`
    );

    return (
        !Number.isNaN(parsed.getTime()) &&
        parsed.toISOString().slice(0, 10) === value
    );
}

function getErrorMessage(error, fallback) {
    const validationErrors = error?.data?.errors;

    if (
        validationErrors &&
        typeof validationErrors === 'object'
    ) {
        const messages = Object.values(
            validationErrors
        ).flat();

        if (messages.length > 0) {
            return messages.join(' ');
        }
    }

    return (
        error?.data?.message ||
        error?.message ||
        fallback
    );
}

// ==========================================
// Financial Summary component
// ==========================================

export default function FinancialSummary() {
    const { user, logout } = useAuth();

    const userId = user?.userId;

    // Transaction data

    const [report, setReport] = useState(null);

    const [month, setMonth] = useState(
        getCurrentMonth
    );

    const [showAll, setShowAll] = useState(false);

    const [reloadKey, setReloadKey] = useState(0);

    // Loading and operation states

    const [loading, setLoading] = useState(true);

    const [saving, setSaving] = useState(false);

    const [error, setError] = useState('');

    const [success, setSuccess] = useState('');

    const [actionError, setActionError] =
        useState('');

    // Transaction form

    const [transactionName, setTransactionName] = useState('');

    const [formOpen, setFormOpen] =
        useState(false);

    const [editingTransaction, setEditingTransaction] =
        useState(null);

    const [transactionDate, setTransactionDate] =
        useState(getCurrentDate);

    const [transactionAmount, setTransactionAmount] =
        useState('');

    const [formError, setFormError] =
        useState('');

    // Deletion confirmation

    const [deleteTarget, setDeleteTarget] =
        useState(null);

    const [deleteError, setDeleteError] =
        useState('');

    // ==========================================
    // Load transaction history
    // ==========================================

    useEffect(() => {
    if (!userId) {
        setReport(null);
        setLoading(false);
        return;
    }

    const controller = new AbortController();

    let active = true;

    async function loadFinancialReport() {
        setLoading(true);
        setError('');
        setReport(null);

        try {
            const result = await getFinancialSummaryData(
                { month },
                { signal: controller.signal }
            );

            if (!active) {
                return;
            }

            setReport({
                ...result,
                loadedForUserId: userId,
                loadedForReloadKey: reloadKey
            });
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
                getErrorMessage(
                    requestError,
                    'Unable to load the financial summary.'
                )
            );
        }
        finally {
            if (active) {
                setLoading(false);
            }
        }
    }

    loadFinancialReport();

    return () => {
        active = false;
        controller.abort();
    };
}, [userId, month, reloadKey, logout]);

    // ==========================================
    // Month selection and refresh
    // ==========================================

    function handleMonthChange(event) {
        const selectedMonth = event.target.value;

        if (!selectedMonth) {
            return;
        }

        setMonth(selectedMonth);
        setReport(null);
        setLoading(true);
        setShowAll(false);
        setSuccess('');
        setActionError('');
    }

    function refreshTransactions() {
        setActionError('');
        setReloadKey(previous => previous + 1);
    }

    // ==========================================
    // Transaction form management
    // ==========================================

    function openCreateForm() {
        setTransactionName('');
        setEditingTransaction(null);

        const today = getCurrentDate();

        setTransactionDate(
            today.startsWith(month)
                ? today
                : `${month}-01`
        );

        setTransactionAmount('');
        setFormError('');
        setSuccess('');
        setActionError('');
        setFormOpen(true);
    }

    function openEditForm(transaction) {
        if (saving || !transaction.isEditable) return;
        setTransactionName(transaction.name);
        setEditingTransaction(transaction);

        setTransactionDate(
            transaction.calendarDate
        );

        setTransactionAmount(
            transaction.amount.toFixed(2)
        );

        setFormError('');
        setSuccess('');
        setActionError('');
        setFormOpen(true);
    }

    function resetForm() {
        setTransactionName('');
        setFormOpen(false);
        setEditingTransaction(null);
        setTransactionAmount('');
        setFormError('');
    }

    function closeForm() {
        if (saving) {
            return;
        }

        resetForm();
    }

    // ==========================================
    // Create or update a transaction
    // ==========================================

    async function handleSaveTransaction(event) {
        event.preventDefault();

        if (saving) {
            return;
        }

        setFormError('');
        setSuccess('');
        setActionError('');

        const name = transactionName.trim();
        if (!name || name.length > 100) {
            setFormError('Enter a transaction name between 1 and 100 characters.');
            return;
        }
        if (editingTransaction && !editingTransaction.isEditable) {
            setFormError('Automatically recorded transactions cannot be edited.');
            return;
        }

        if (!isValidDate(transactionDate)) {
            setFormError(
                'Enter a valid transaction date.'
            );

            return;
        }

        const amountCents = parseAmount(
            transactionAmount
        );

        if (amountCents === null) {
            setFormError(
                'Enter a valid amount between $0.01 and ' +
                '$1,000,000,000 with no more than two decimal places.'
            );

            return;
        }

        const request = {
            name,
            date: transactionDate,
            amountCents
        };

        setSaving(true);

        try {
            if (editingTransaction) {
                await updateTransaction(
                    editingTransaction.transactionId,
                    request
                );

                setSuccess(
                    'Transaction updated successfully.'
                );
            }
            else {
                await addTransaction(request);

                setSuccess(
                    'Transaction added successfully.'
                );
            }

            // If the transaction belongs to a
            // different month, display that month.

            setMonth(
                transactionDate.slice(0, 7)
            );

            setShowAll(false);

            resetForm();

            setReloadKey(previous => previous + 1);
        }
        catch (requestError) {
            if (requestError.status === 401) {
                logout();
                return;
            }

            if (requestError.status === 404) {
                resetForm();

                setActionError(
                    'This transaction is no longer available.'
                );

                setReloadKey(previous => previous + 1);

                return;
            }

            if (requestError.status === 0) {
                resetForm();

                setActionError(
                    'The operation could not be confirmed. ' +
                    'Reload the page using your browser before retrying.'
                );

                return;
            }

            setFormError(
                getErrorMessage(
                    requestError,
                    'Unable to save the transaction.'
                )
            );
        }
        finally {
            setSaving(false);
        }
    }

    // ==========================================
    // Delete transaction
    // ==========================================

    function openDeleteConfirmation(transaction) {
        if (saving || !transaction.isEditable) return;
        setDeleteTarget(transaction);
        setDeleteError('');
        setSuccess('');
        setActionError('');
    }

    function closeDeleteConfirmation() {
        if (saving) {
            return;
        }

        setDeleteTarget(null);
        setDeleteError('');
    }

    async function handleDeleteTransaction() {
        if (!deleteTarget || saving || !deleteTarget.isEditable) {
            return;
        }

        setSaving(true);
        setDeleteError('');
        setSuccess('');
        setActionError('');

        try {
            await deleteTransaction(
                deleteTarget.transactionId
            );

            setDeleteTarget(null);

            setSuccess(
                'Transaction deleted successfully.'
            );

            setReloadKey(previous => previous + 1);
        }
        catch (requestError) {
            if (requestError.status === 401) {
                logout();
                return;
            }

            if (requestError.status === 404) {
                setDeleteTarget(null);

                setActionError(
                    'This transaction is no longer available.'
                );

                setReloadKey(previous => previous + 1);

                return;
            }

            if (requestError.status === 0) {
                setDeleteTarget(null);

                setActionError(
                    'Deletion could not be confirmed. ' +
                    'Reload the page using your browser before retrying.'
                );

                return;
            }

            setDeleteError(
                getErrorMessage(
                    requestError,
                    'Unable to delete the transaction.'
                )
            );
        }
        finally {
            setSaving(false);
        }
    }

    // ==========================================
    // Derived display data
    // ==========================================

    const currentReport =
    report &&
    report.loadedForUserId === userId &&
    report.loadedForReloadKey === reloadKey &&
    report.month === month
        ? report
        : null;

const summary =
    currentReport?.transactionReport ?? null;

const transactions =
    summary?.transactions ?? [];

    const visibleTransactions = showAll
        ? transactions
        : transactions.slice(
            0,
            RECENT_TRANSACTION_LIMIT
        );

    // ==========================================
    // Summary cards
    // ==========================================

    function renderSummaryCards() {
        if (!summary || loading || error) {
            return null;
        }

        return (
            <Row className="g-3 mb-4">
                <Col md={4}>
                    <Card className="h-100">
                        <Card.Body>
                            <div className="text-muted mb-2">
                                Total transaction amount
                            </div>

                            <h3 className="mb-0">
                                {money(
                                    summary.totalAmount
                                )}
                            </h3>

                            <small className="text-muted">
                                {formatMonth(month)}
                            </small>
                        </Card.Body>
                    </Card>
                </Col>

                <Col md={4}>
                    <Card className="h-100">
                        <Card.Body>
                            <div className="text-muted mb-2">
                                Transaction count
                            </div>

                            <h3 className="mb-0">
                                {summary.transactionCount}
                            </h3>

                            <small className="text-muted">
                                Recorded this month
                            </small>
                        </Card.Body>
                    </Card>
                </Col>

                <Col md={4}>
                    <Card className="h-100">
                        <Card.Body>
                            <div className="text-muted mb-2">
                                Latest transaction
                            </div>

                            <h3 className="mb-0">
                                {summary.latestTransaction
                                    ? money(
                                        summary.latestTransaction.amount
                                    )
                                    : 'None'}
                            </h3>

                            <small className="text-muted">
                                {summary.latestTransaction
                                    ? formatDate(
                                        summary.latestTransaction.date
                                    )
                                    : 'No recorded activity'}
                            </small>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>
        );
    }

    // ==========================================
    // Transaction table
    // ==========================================

    function renderTransactions() {
        if (loading) {
            return (
                <div className="text-center py-5">
                    <Spinner animation="border" />

                    <p className="mt-3 text-muted">
                        Loading transactions...
                    </p>
                </div>
            );
        }

        if (error) {
            return (
                <Alert variant="danger">
                    <p>{error}</p>

                    <Button
                        variant="outline-danger"
                        onClick={refreshTransactions}
                    >
                        Retry
                    </Button>
                </Alert>
            );
        }

        if (transactions.length === 0) {
            return (
                <div className="summary-empty py-4">
                    <h5>No transactions recorded</h5>

                    <p className="text-muted">
                        There are no transactions for
                        {' '}
                        {formatMonth(month)}.
                    </p>

                    <Button
                        variant="success"
                        onClick={openCreateForm}
                        disabled={saving}
                    >
                        Add your first transaction
                    </Button>
                </div>
            );
        }

        return (
            <>
                <div className="summary-table-wrap">
                    <table>
                        <caption className="visually-hidden">
                            Transactions for
                            {' '}
                            {formatMonth(month)}
                        </caption>

                        <thead>
                            <tr>
                                <th scope="col">
                                    Date
                                </th>

                                <th scope="col">
                                    Name
                                </th>

                                <th scope="col">
                                    Amount
                                </th>

                                <th scope="col">
                                    Actions
                                </th>
                            </tr>
                        </thead>

                        <tbody>
                            {visibleTransactions.map(
                                transaction => (
                                    <tr
                                        key={
                                            transaction.transactionId
                                        }
                                    >
                                        <td>
                                            {formatDate(
                                                transaction.date
                                            )}
                                        </td>

                                        <td>
                                            <div className="fw-semibold">{transaction.name}</div>
                                            <small className="text-muted">
                                                {({manual: 'Manual transaction', wishlist_purchase: 'Wishlist purchase', emergency_deposit: 'Emergency savings deposit', emergency_withdrawal: 'Emergency savings withdrawal'})[transaction.transactionType] ?? 'Recorded transaction'}
                                            </small>
                                        </td>

                                        <td className="fw-semibold">
                                            {money(
                                                transaction.amount
                                            )}
                                        </td>

                                        <td>
                                            {transaction.isEditable ? (
                                            <div className="d-flex flex-wrap gap-2">
                                                <Button
                                                    size="sm"
                                                    variant="outline-primary"
                                                    disabled={saving}
                                                    onClick={() =>
                                                        openEditForm(
                                                            transaction
                                                        )
                                                    }
                                                >
                                                    Edit
                                                </Button>

                                                <Button
                                                    size="sm"
                                                    variant="outline-danger"
                                                    disabled={saving}
                                                    onClick={() =>
                                                        openDeleteConfirmation(
                                                            transaction
                                                        )
                                                    }
                                                >
                                                    Delete
                                                </Button>
                                            </div>
                                            ) : (
                                                <span className="text-muted small">Recorded · Read only</span>
                                            )}
                                        </td>
                                    </tr>
                                )
                            )}
                        </tbody>
                    </table>
                </div>

                <p className="text-muted small mt-3 mb-0">
                    Showing {visibleTransactions.length}
                    {' '}of {transactions.length}
                    {' '}transactions.
                </p>
            </>
        );
    }

    // ==========================================
    // Create and edit modal
    // ==========================================

    function renderTransactionModal() {
        return (
            <Modal
                show={formOpen}
                onHide={closeForm}
                backdrop={saving ? 'static' : true}
                keyboard={!saving}
                centered
            >
                <Form onSubmit={handleSaveTransaction}>
                    <Modal.Header closeButton={!saving}>
                        <Modal.Title>
                            {editingTransaction
                                ? 'Edit Transaction'
                                : 'Add Transaction'}
                        </Modal.Title>
                    </Modal.Header>

                    <Modal.Body>
                        {formError && (
                            <Alert variant="danger">
                                {formError}
                            </Alert>
                        )}

                        <fieldset disabled={saving}>
                            <Form.Group className="mb-3" controlId="transaction-name">
                                <Form.Label>Transaction name</Form.Label>
                                <Form.Control type="text" value={transactionName}
                                    onChange={event => setTransactionName(event.target.value)}
                                    placeholder="e.g. Weekly Groceries" maxLength={100} required />
                            </Form.Group>
                            <Form.Group
                                className="mb-3"
                                controlId="transaction-date"
                            >
                                <Form.Label>
                                    Transaction date
                                </Form.Label>

                                <Form.Control
                                    type="date"
                                    value={transactionDate}
                                    onChange={event =>
                                        setTransactionDate(
                                            event.target.value
                                        )
                                    }
                                    required
                                />
                            </Form.Group>

                            <Form.Group
                                className="mb-3"
                                controlId="transaction-amount"
                            >
                                <Form.Label>
                                    Amount ($)
                                </Form.Label>

                                <Form.Control
                                    type="number"
                                    inputMode="decimal"
                                    min="0.01"
                                    max="1000000000"
                                    step="0.01"
                                    placeholder="0.00"
                                    value={transactionAmount}
                                    onChange={event =>
                                        setTransactionAmount(
                                            event.target.value
                                        )
                                    }
                                    required
                                />

                                <Form.Text className="text-muted">
                                    Enter a positive transaction amount.
                                </Form.Text>
                            </Form.Group>
                        </fieldset>

                        <Alert
                            variant="info"
                            className="mb-0"
                        >
                            Transaction records do not modify
                            your emergency savings balance
                            or monthly budget.
                        </Alert>
                    </Modal.Body>

                    <Modal.Footer>
                        <Button
                            variant="secondary"
                            onClick={closeForm}
                            disabled={saving}
                        >
                            Cancel
                        </Button>

                        <Button
                            variant="success"
                            type="submit"
                            disabled={saving}
                        >
                            {saving && (
                                <Spinner
                                    animation="border"
                                    size="sm"
                                    className="me-2"
                                />
                            )}

                            {editingTransaction
                                ? 'Save Changes'
                                : 'Add Transaction'}
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>
        );
    }

    // ==========================================
    // Delete confirmation modal
    // ==========================================

    function renderDeleteModal() {
        return (
            <Modal
                show={Boolean(deleteTarget)}
                onHide={closeDeleteConfirmation}
                backdrop={saving ? 'static' : true}
                keyboard={!saving}
                centered
            >
                <Modal.Header closeButton={!saving}>
                    <Modal.Title>
                        Delete Transaction
                    </Modal.Title>
                </Modal.Header>

                <Modal.Body>
                    {deleteError && (
                        <Alert variant="danger">
                            {deleteError}
                        </Alert>
                    )}

                    <p>
                        Are you sure you want to delete
                        this transaction?
                    </p>

                    {deleteTarget && (
                        <Card className="mb-3">
                            <Card.Body>
                                <p className="mb-1">
                                    <strong>Name:</strong> {deleteTarget.name}
                                </p>
                                <p className="mb-1">
                                    <strong>Date:</strong>
                                    {' '}
                                    {formatDate(
                                        deleteTarget.date
                                    )}
                                </p>

                                <p className="mb-0">
                                    <strong>Amount:</strong>
                                    {' '}
                                    {money(
                                        deleteTarget.amount
                                    )}
                                </p>
                            </Card.Body>
                        </Card>
                    )}

                    <p className="text-danger mb-0">
                        This action cannot be undone.
                    </p>
                </Modal.Body>

                <Modal.Footer>
                    <Button
                        variant="secondary"
                        onClick={closeDeleteConfirmation}
                        disabled={saving}
                    >
                        Cancel
                    </Button>

                    <Button
                        variant="danger"
                        onClick={handleDeleteTransaction}
                        disabled={saving}
                    >
                        {saving && (
                            <Spinner
                                animation="border"
                                size="sm"
                                className="me-2"
                            />
                        )}

                        Delete Transaction
                    </Button>
                </Modal.Footer>
            </Modal>
        );
    }

    // ==========================================
    // Main page
    // ==========================================

    return (
        <div className="summary-page">
            <AppHeader />

            <main className="summary-content">
                <header className="summary-heading">
                    <div>
                        <h1>Financial Summary</h1>

                        <p>
                            Review and manage your
                            recorded transactions by month.
                        </p>
                    </div>

                    <Form.Group controlId="summary-month">
                        <Form.Label>
                            Activity month
                        </Form.Label>

                        <Form.Control
                            type="month"
                            value={month}
                            onChange={handleMonthChange}
                            disabled={saving}
                        />
                    </Form.Group>
                </header>




                {success && (
                    <Alert
                        variant="success"
                        dismissible
                        onClose={() => setSuccess('')}
                    >
                        {success}
                    </Alert>
                )}

                {actionError && (
                    <Alert
                        variant="danger"
                        dismissible
                        onClose={() => setActionError('')}
                    >
                        {actionError}
                    </Alert>
                )}


                <section className="summary-panel summary-transactions">
                    <div className="summary-section-heading">
                        <h2>
                            Transaction History
                        </h2>

                        <div className="d-flex flex-wrap gap-2">


                            <Button
                                variant="success"
                                onClick={openCreateForm}
                                disabled={loading || saving}
                            >
                                Add Transaction
                            </Button>
                        </div>
                    </div>

                    <p className="summary-muted">
                        Recorded transaction amounts for
                        {' '}
                        {formatMonth(month)}.
                        These amounts do not represent
                        account balances or net savings.
                    </p>

                    {renderTransactions()}

                    {!loading &&
                        !error &&
                        transactions.length >
                            RECENT_TRANSACTION_LIMIT && (
                            <div className="mt-3">
                                <Button
                                    variant="outline-primary"
                                    onClick={() =>
                                        setShowAll(
                                            previous => !previous
                                        )
                                    }
                                >
                                    {showAll
                                        ? 'Show recent transactions'
                                        : 'View all transactions'}
                                </Button>
                            </div>
                        )}
                </section>

                {renderSummaryCards()}

                <FinancialReport
                    report={currentReport}
                    month={month}
                    loading={loading}
                    error={error}
                    onRetry={refreshTransactions}
                />
            </main>

            {renderTransactionModal()}

            {renderDeleteModal()}
        </div>
    );
}
