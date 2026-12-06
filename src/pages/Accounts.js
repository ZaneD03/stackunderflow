
import { useEffect, useState } from 'react';

import {
    Alert,
    Button,
    Card,
    Col,
    Container,
    Form,
    ProgressBar,
    Row,
    Spinner
} from 'react-bootstrap';

import { Link } from 'react-router-dom';

import AppHeader from '../components/header';

import { useAuth } from '../context/AuthContext';

import {
    getAccountsOverview
} from '../api/accounts';

import {
    createEmergencyFund
} from '../api/emergencyFund';

import {
    createWishlist
} from '../api/wishlists';

import {
    dollarsToCents
} from '../api/money';

const MAX_AMOUNT_CENTS = 100000000000;

const formatCurrency = (amount) =>
    new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(amount ?? 0);

const parseAmount = (value) => {
    const text = String(value).trim();

    if (!/^\d+(\.\d{1,2})?$/.test(text)) {
        return null;
    }

    const cents = dollarsToCents(text);

    if (
        !Number.isSafeInteger(cents) ||
        cents < 0 ||
        cents > MAX_AMOUNT_CENTS
    ) {
        return null;
    }

    return cents;
};

const getErrorMessage = (error) => {
    const validationErrors = error.data?.errors;

    if (validationErrors) {
        return Object.values(validationErrors)
            .flat()
            .join(' ');
    }

    return error.message ||
        'An unexpected error occurred.';
};

function AccountsPage() {
    const { user, logout } = useAuth();

    const [overview, setOverview] = useState(null);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState('');
    const [formError, setFormError] = useState('');
    const [success, setSuccess] = useState('');

    const [goal, setGoal] = useState('');
    const [initialAmount, setInitialAmount] =
        useState('0.00');

    const [reloadKey, setReloadKey] = useState(0);
    const [wishlistName, setWishlistName] =
        useState('');

    const [wishlistSaving, setWishlistSaving] =
        useState(false);

    const [wishlistError, setWishlistError] =
        useState('');

    useEffect(() => {
        const controller = new AbortController();

        let active = true;

        const loadAccounts = async () => {
            setLoading(true);
            setError('');
            setOverview(null);

            try {
                const response =
                    await getAccountsOverview({
                        signal: controller.signal
                    });

                if (active) {
                    setOverview(response);
                }
            }
            catch (err) {
                if (!active) {
                    return;
                }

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
        };

        loadAccounts();

        return () => {
            active = false;
            controller.abort();
        };
    }, [user?.userId, reloadKey, logout]);

    const handleCreateFund = async (event) => {
        event.preventDefault();

        setFormError('');
        setSuccess('');

        const goalCents = parseAmount(goal);

        const initialCents =
            parseAmount(initialAmount);

        if (goalCents === null || goalCents <= 0) {
            setFormError(
                'Enter a valid savings goal greater than $0.'
            );
            return;
        }

        if (initialCents === null) {
            setFormError(
                'Enter a valid nonnegative initial balance.'
            );
            return;
        }

        setSaving(true);

        try {
            await createEmergencyFund(
                goalCents,
                initialCents
            );

            setGoal('');
            setInitialAmount('0.00');

            setSuccess(
                'Your emergency savings fund was created successfully.'
            );

            setReloadKey(previous => previous + 1);
        }
        catch (err) {
            if (err.status === 401) {
                logout();
                return;
            }

            if (err.status === 409) {
                setFormError(
                    'An emergency savings fund already exists.'
                );

                setReloadKey(previous => previous + 1);
                return;
            }

            setFormError(getErrorMessage(err));
        }
        finally {
            setSaving(false);
        }
    };


const handleCreateWishlist = async (event) => {

    event.preventDefault();

    if (wishlistSaving || loading || saving) {
        return;
    }

    setWishlistError('');
    setSuccess('');

    // Check current eligibility.

    if (!overview?.additionalAccountsUnlocked) {

        setWishlistError(
            'Reach your emergency savings goal before creating a wishlist.'
        );

        return;
    }

    // Validate the wishlist name.

    const name = wishlistName.trim();

    if (name.length === 0 || name.length > 100) {

        setWishlistError(
            'Enter a wishlist name between 1 and 100 characters.'
        );

        return;
    }

    setWishlistSaving(true);

    try {

        const response = await createWishlist({
            name
        });

        setWishlistName('');

        setSuccess(
            `Wishlist "${response.name}" was created successfully.`
        );

        // Retrieve updated account information.

        setReloadKey(previous => previous + 1);

    }
    catch (err) {

        if (err.status === 401) {

            logout();

            return;
        }

        if (err.status === 403) {

            setWishlistError(
                'Your emergency savings goal must be reached before creating a wishlist.'
            );

            setReloadKey(previous => previous + 1);

            return;
        }

        if (err.status === 0) {

            setWishlistError(
                'Wishlist creation could not be confirmed. Refresh your accounts before trying again.'
            );

            return;
        }

        setWishlistError(
            getErrorMessage(err)
        );

    }
    finally {

        setWishlistSaving(false);

    }
};


    const renderEmergencyFund = () => {
        const fund = overview?.emergencyFund;

        if (!fund) {
            return null;
        }

        return (
            <Card className="mb-4 shadow-sm">
                <Card.Body>
                    <Card.Title as="h2">
                        Emergency Savings
                    </Card.Title>

                    <Row className="my-4 g-3">
                        <Col md={4}>
                            <div>Current Savings</div>
                            <h3>
                                {formatCurrency(fund.current)}
                            </h3>
                        </Col>

                        <Col md={4}>
                            <div>Savings Goal</div>
                            <h3>
                                {formatCurrency(fund.goal)}
                            </h3>
                        </Col>

                        <Col md={4}>
                            <div>Remaining</div>
                            <h3>
                                {formatCurrency(fund.remaining)}
                            </h3>
                        </Col>
                    </Row>

                    <div className="d-flex justify-content-between mb-2">
                        <span>Savings Progress</span>

                        <strong>
                            {fund.percent.toFixed(2)}%
                        </strong>
                    </div>

                    <ProgressBar
                        now={fund.displayPercent}
                        variant={
                            fund.goalReached
                                ? 'success'
                                : 'primary'
                        }
                        aria-label="Emergency savings progress"
                        className="mb-3"
                    />

                    {fund.goalReached ? (
                        <Alert variant="success">
                            You have reached your emergency
                            savings goal.
                        </Alert>
                    ) : (
                        <Alert variant="info">
                            Continue saving to reach your
                            emergency savings goal.
                        </Alert>
                    )}

                    <Button
                        as={Link}
                        to={`/account/emergency-${fund.emergencyFundId}`}
                        variant="primary"
                    >
                        Manage Emergency Savings
                    </Button>
                </Card.Body>
            </Card>
        );
    };

    const renderCreateFund = () => (
        <Card className="mb-4 shadow-sm">
            <Card.Body>
                <Card.Title as="h2">
                    Create Emergency Savings
                </Card.Title>

                <Card.Text>
                    Establish an emergency savings goal
                    to prepare for unexpected expenses.
                </Card.Text>

                {formError && (
                    <Alert variant="danger">
                        {formError}
                    </Alert>
                )}

                <Form onSubmit={handleCreateFund}>
                    <fieldset disabled={saving}>
                        <Row className="g-3">
                            <Col md={6}>
                                <Form.Group controlId="savingsGoal">
                                    <Form.Label>
                                        Savings Goal ($)
                                    </Form.Label>

                                    <Form.Control
                                        type="number"
                                        min="0.01"
                                        max="1000000000"
                                        step="0.01"
                                        value={goal}
                                        onChange={event =>
                                            setGoal(
                                                event.target.value
                                            )
                                        }
                                        placeholder="Enter savings goal"
                                        required
                                    />
                                </Form.Group>
                            </Col>

                            <Col md={6}>
                                <Form.Group controlId="initialSavings">
                                    <Form.Label>
                                        Initial Savings ($)
                                    </Form.Label>

                                    <Form.Control
                                        type="number"
                                        min="0"
                                        max="1000000000"
                                        step="0.01"
                                        value={initialAmount}
                                        onChange={event =>
                                            setInitialAmount(
                                                event.target.value
                                            )
                                        }
                                        required
                                    />
                                </Form.Group>
                            </Col>
                        </Row>

                        <div className="d-flex flex-wrap gap-2 mt-4">
                            <Button
                                type="submit"
                                variant="primary"
                                disabled={saving}
                            >
                                {saving ? (
                                    <>
                                        <Spinner
                                            animation="border"
                                            size="sm"
                                            className="me-2"
                                        />
                                        Creating...
                                    </>
                                ) : (
                                    'Create Emergency Fund'
                                )}
                            </Button>

                            <Button
                                as={Link}
                                to="/budget"
                                variant="outline-secondary"
                            >
                                Review My Budget
                            </Button>
                        </div>
                    </fieldset>
                </Form>
            </Card.Body>
        </Card>
    );


const renderCreateWishlist = () => (

    <Card className="mb-4 shadow-sm">

        <Card.Body>

            <Card.Title as="h3">
                Create a Wishlist
            </Card.Title>

            <Card.Text>
                Organize items you would like to purchase
                as part of your financial planning.
            </Card.Text>

            <Form onSubmit={handleCreateWishlist}>

                <fieldset
                    disabled={
                        wishlistSaving ||
                        saving ||
                        loading
                    }
                >

                    <Form.Group
                        controlId="wishlistName"
                        className="mb-3"
                    >

                        <Form.Label>
                            Wishlist Name
                        </Form.Label>

                        <Form.Control
                            type="text"
                            value={wishlistName}
                            onChange={event =>
                                setWishlistName(
                                    event.target.value
                                )
                            }
                            placeholder="e.g. Garage Tools"
                            maxLength={100}
                            required
                        />

                        <Form.Text className="text-muted">
                            {wishlistName.length}/100 characters
                        </Form.Text>

                    </Form.Group>

                    <Button
                        type="submit"
                        variant="primary"
                        disabled={
                            wishlistSaving ||
                            !wishlistName.trim()
                        }
                    >

                        {wishlistSaving ? (

                            <>
                                <Spinner
                                    animation="border"
                                    size="sm"
                                    className="me-2"
                                />

                                Creating...
                            </>

                        ) : (

                            'Create Wishlist'

                        )}

                    </Button>

                </fieldset>

            </Form>

        </Card.Body>

    </Card>

);

    
const renderAdditionalAccounts = () => {

    const additionalAccounts =
        overview.accounts.filter(
            account =>
                account.accountType !== 'emergency'
        );

    return (

        <section className="mb-4">

            <h2 className="mb-3">
                Additional Accounts
            </h2>

            {wishlistError && (

                <Alert
                    variant="danger"
                    dismissible
                    onClose={() =>
                        setWishlistError('')
                    }
                >
                    {wishlistError}
                </Alert>

            )}

            {!overview.additionalAccountsUnlocked ? (

                <Alert variant="secondary">

                    Reach your emergency savings goal
                    to unlock the creation of wishlists.
                    Existing wishlists remain accessible.

                </Alert>

            ) : (

                <>

                    <Alert variant="success">

                        Your emergency savings goal has
                        been reached. You can now create
                        additional wishlists.

                    </Alert>

                    {renderCreateWishlist()}

                </>

            )}

            {additionalAccounts.length === 0 ? (

                <Card className="shadow-sm">

                    <Card.Body>

                        <p className="mb-0">

                            You do not have any additional
                            accounts.

                        </p>

                    </Card.Body>

                </Card>

            ) : (

                <Row className="g-3">

                    {additionalAccounts.map(account => (

                        <Col
                            key={account.accountId}
                            md={6}
                            lg={4}
                        >

                            <Card className="h-100 shadow-sm">

                                <Card.Body>

                                    <Card.Title>
                                        {account.name}
                                    </Card.Title>

                                    {account.accountType === 'wishlist' ? (

                                        <>

                                            <p>Wishlist</p>

                                            <p>
                                                Items: {account.itemCount ?? 0}
                                            </p>

                                        </>

                                    ) : (

                                        <>

                                            <p>
                                                Current: {
                                                    account.current == null
                                                        ? 'Not available'
                                                        : formatCurrency(
                                                            account.current
                                                        )
                                                }
                                            </p>

                                            <p>
                                                Goal: {
                                                    account.goal == null
                                                        ? 'Not available'
                                                        : formatCurrency(
                                                            account.goal
                                                        )
                                                }
                                            </p>

                                        </>

                                    )}

                                    <Button
                                        as={Link}
                                        to={`/account/${encodeURIComponent(
                                            account.accountId
                                        )}`}
                                        variant="outline-primary"
                                        disabled={wishlistSaving}
                                    >

                                        Open Account

                                    </Button>

                                </Card.Body>

                            </Card>

                        </Col>

                    ))}

                </Row>

            )}

        </section>

    );

};


    return (
        <>
            <AppHeader />

            <Container className="py-4">
                <div className="d-flex justify-content-between align-items-center mb-4">
                    <h1 className="mb-0">
                        Your Accounts
                    </h1>

                    <Button
                        variant="outline-secondary"
                        disabled={loading || saving || wishlistSaving}
                        onClick={() =>
                            setReloadKey(previous => previous + 1)
                        }
                    >
                        Refresh
                    </Button>
                </div>

                {success && (
                    <Alert
                        variant="success"
                        dismissible
                        onClose={() => setSuccess('')}
                    >
                        {success}
                    </Alert>
                )}

                {loading ? (
                    <div className="text-center py-5">
                        <Spinner animation="border" />
                        <p className="mt-3">
                            Loading your accounts...
                        </p>
                    </div>
                ) : error ? (
                    <Alert variant="danger">
                        <p>{error}</p>

                        <Button
                            variant="outline-danger"
                            onClick={() =>
                                setReloadKey(
                                    previous => previous + 1
                                )
                            }
                        >
                            Try Again
                        </Button>
                    </Alert>
                ) : overview && (
                    <>
                        <Row className="g-3 mb-4">
                            <Col md={4}>
                                <Card className="h-100 shadow-sm">
                                    <Card.Body>
                                        <div>Total Savings</div>
                                        <h3>
                                            {formatCurrency(
                                                overview.totalSavings
                                            )}
                                        </h3>
                                    </Card.Body>
                                </Card>
                            </Col>

                            <Col md={4}>
                                <Card className="h-100 shadow-sm">
                                    <Card.Body>
                                        <div>Total Accounts</div>
                                        <h3>
                                            {overview.accountCount}
                                        </h3>
                                    </Card.Body>
                                </Card>
                            </Col>

                            <Col md={4}>
                                <Card className="h-100 shadow-sm">
                                    <Card.Body>
                                        <div>Wishlists</div>
                                        <h3>
                                            {overview.wishlistCount}
                                        </h3>
                                    </Card.Body>
                                </Card>
                            </Col>
                        </Row>

                        {overview.hasEmergencyFund
                            ? renderEmergencyFund()
                            : renderCreateFund()
                        }

                        {renderAdditionalAccounts()}
                    </>
                )}
            </Container>
        </>
    );
}

export default AccountsPage;
