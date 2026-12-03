import WishlistManager from '../components/WishlistManager';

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

import {
    Link,
    useParams
} from 'react-router-dom';

import AppHeader from '../components/header';

import { useAuth } from '../context/AuthContext';

import {
    getAccountDetails
} from '../api/accounts';

import {
    depositEmergencyFund,
    withdrawEmergencyFund,
    updateEmergencyFundGoal,
    normalizeEmergencyFund
} from '../api/emergencyFund';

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
        cents <= 0 ||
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


function Account() {

    const { accountId } = useParams();

    const { user, logout } = useAuth();

    const [account, setAccount] = useState(null);

    const [loading, setLoading] = useState(true);

    const [saving, setSaving] = useState(false);

    const [notFound, setNotFound] = useState(false);

    const [error, setError] = useState('');

    const [actionError, setActionError] =
        useState('');

    const [success, setSuccess] = useState('');

    const [depositAmount, setDepositAmount] =
        useState('');

    const [withdrawAmount, setWithdrawAmount] =
        useState('');

    const [goalAmount, setGoalAmount] =
        useState('');

    const [activeAction, setActiveAction] =
        useState('');

    const [reloadKey, setReloadKey] = useState(0);


    // Retrieve the authenticated user's account.

    useEffect(() => {

        const controller = new AbortController();

        let active = true;

        const loadAccount = async () => {

            setLoading(true);
            setError('');
            setNotFound(false);
            setAccount(null);

            try {

                const response =
                    await getAccountDetails(
                        accountId,
                        {
                            signal: controller.signal
                        }
                    );

                if (!active) {
                    return;
                }

                setAccount(response);

                if (response.accountType === 'emergency') {
                    setGoalAmount(
                        response.goal.toFixed(2)
                    );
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

                if (err.status === 404) {
                    setNotFound(true);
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

        loadAccount();

        return () => {
            active = false;
            controller.abort();
        };

    }, [
        accountId,
        user?.userId,
        reloadKey,
        logout
    ]);


    // Reset forms when navigating to another account.

    useEffect(() => {

        setDepositAmount('');
        setWithdrawAmount('');
        setGoalAmount('');
        setActionError('');
        setSuccess('');

    }, [accountId, user?.userId]);


    // Perform an emergency savings modification.

    const performAction = async (
        action,
        amountCents
    ) => {

        if (
            saving ||
            !account ||
            account.accountType !== 'emergency' ||
            account.accountId !== accountId
        ) {
            return;
        }

        setSaving(true);
        setActiveAction(action);
        setActionError('');
        setSuccess('');

        try {

            let response;
            let message;

            switch (action) {

                case 'deposit':

                    response =
                        await depositEmergencyFund(
                            amountCents
                        );

                    message =
                        'Deposit completed successfully.';

                    setDepositAmount('');

                    break;


                case 'withdraw':

                    response =
                        await withdrawEmergencyFund(
                            amountCents
                        );

                    message =
                        'Withdrawal completed successfully.';

                    setWithdrawAmount('');

                    break;


                case 'goal':

                    response =
                        await updateEmergencyFundGoal(
                            amountCents
                        );

                    message =
                        'Savings goal updated successfully.';

                    break;


                default:

                    throw new Error(
                        'Invalid account operation.'
                    );

            }

            const updatedFund =
                normalizeEmergencyFund(response);

            if (
                !updatedFund ||
                updatedFund.accountId !== accountId
            ) {
                throw new Error(
                    'Unexpected account response. Refresh the page.'
                );
            }

            // Preserve existing account metadata while
            // replacing financial values with backend data.

            setAccount(previous => {

                if (
                    !previous ||
                    previous.accountId !== accountId
                ) {
                    return previous;
                }

                return {
                    ...previous,
                    ...updatedFund
                };

            });

            setGoalAmount(
                updatedFund.goal.toFixed(2)
            );

            setSuccess(message);

        }
        catch (err) {

            if (err.status === 401) {
                logout();
                return;
            }

            if (err.status === 404) {

                setAccount(null);
                setNotFound(true);

                return;

            }

            if (err.status === 0) {

                setActionError(
                    'The operation could not be confirmed. ' +
                    'Refresh your account before attempting it again.'
                );

                return;

            }

            setActionError(
                getErrorMessage(err)
            );

        }
        finally {

            setSaving(false);
            setActiveAction('');

        }

    };


    // Deposit handler.

    const handleDeposit = async (event) => {

        event.preventDefault();

        setActionError('');
        setSuccess('');

        const cents =
            parseAmount(depositAmount);

        if (cents === null) {

            setActionError(
                'Enter a valid deposit amount greater than $0.'
            );

            return;

        }

        if (
            account.amountCents >
            MAX_AMOUNT_CENTS - cents
        ) {

            setActionError(
                'The deposit would exceed the maximum savings balance.'
            );

            return;

        }

        await performAction(
            'deposit',
            cents
        );

    };


    // Withdrawal handler.

    const handleWithdraw = async (event) => {

        event.preventDefault();

        setActionError('');
        setSuccess('');

        const cents =
            parseAmount(withdrawAmount);

        if (cents === null) {

            setActionError(
                'Enter a valid withdrawal amount greater than $0.'
            );

            return;

        }

        if (cents > account.amountCents) {

            setActionError(
                'Insufficient funds. The withdrawal cannot exceed your current savings.'
            );

            return;

        }

        await performAction(
            'withdraw',
            cents
        );

    };


    // Savings goal modification handler.

    const handleUpdateGoal = async (event) => {

        event.preventDefault();

        setActionError('');
        setSuccess('');

        const cents =
            parseAmount(goalAmount);

        if (cents === null) {

            setActionError(
                'Enter a valid savings goal greater than $0.'
            );

            return;

        }

        if (cents === account.goalNumberCents) {

            setActionError(
                'Enter a different savings goal.'
            );

            return;

        }

        await performAction(
            'goal',
            cents
        );

    };


    // Render an emergency savings account.

    const renderEmergencyFund = () => (

        <>

            <Card className="mb-4 shadow-sm">

                <Card.Body>

                    <Card.Title as="h2">
                        Savings Overview
                    </Card.Title>

                    <Row className="g-3 my-3">

                        <Col md={4}>

                            <div>Current Savings</div>

                            <h3>
                                {formatCurrency(
                                    account.current
                                )}
                            </h3>

                        </Col>

                        <Col md={4}>

                            <div>Savings Goal</div>

                            <h3>
                                {formatCurrency(
                                    account.goal
                                )}
                            </h3>

                        </Col>

                        <Col md={4}>

                            <div>Remaining</div>

                            <h3>
                                {formatCurrency(
                                    account.remaining
                                )}
                            </h3>

                        </Col>

                    </Row>

                    <div className="d-flex justify-content-between mb-2">

                        <span>Savings Progress</span>

                        <strong>
                            {account.percent.toFixed(2)}%
                        </strong>

                    </div>

                    <ProgressBar
                        now={account.displayPercent}
                        variant={
                            account.goalReached
                                ? 'success'
                                : 'primary'
                        }
                        aria-label="Emergency savings progress"
                        className="mb-3"
                    />

                    {account.goalReached ? (

                        <Alert
                            variant="success"
                            className="mb-0"
                        >
                            You have reached your emergency
                            savings goal. Additional account
                            creation is unlocked.
                        </Alert>

                    ) : (

                        <Alert
                            variant="info"
                            className="mb-0"
                        >
                            Continue saving to reach your
                            emergency savings goal.
                        </Alert>

                    )}

                </Card.Body>

            </Card>


            <Row className="g-3 mb-4">

                <Col md={6}>

                    <Card className="h-100 shadow-sm">

                        <Card.Body>

                            <Card.Title as="h2">
                                Make a Deposit
                            </Card.Title>

                            <Form onSubmit={handleDeposit}>

                                <fieldset disabled={saving}>

                                    <Form.Group
                                        controlId="depositAmount"
                                        className="mb-3"
                                    >

                                        <Form.Label>
                                            Deposit Amount ($)
                                        </Form.Label>

                                        <Form.Control
                                            type="number"
                                            min="0.01"
                                            max="1000000000"
                                            step="0.01"
                                            placeholder="0.00"
                                            value={depositAmount}
                                            onChange={event =>
                                                setDepositAmount(
                                                    event.target.value
                                                )
                                            }
                                            required
                                        />

                                    </Form.Group>

                                    <Button
                                        type="submit"
                                        variant="success"
                                        disabled={saving}
                                        className="w-100"
                                    >

                                        {activeAction === 'deposit'
                                            ? 'Processing...'
                                            : 'Deposit'}

                                    </Button>

                                </fieldset>

                            </Form>

                        </Card.Body>

                    </Card>

                </Col>


                <Col md={6}>

                    <Card className="h-100 shadow-sm">

                        <Card.Body>

                            <Card.Title as="h2">
                                Make a Withdrawal
                            </Card.Title>

                            <Form onSubmit={handleWithdraw}>

                                <fieldset disabled={saving}>

                                    <Form.Group
                                        controlId="withdrawAmount"
                                        className="mb-3"
                                    >

                                        <Form.Label>
                                            Withdrawal Amount ($)
                                        </Form.Label>

                                        <Form.Control
                                            type="number"
                                            min="0.01"
                                            max="1000000000"
                                            step="0.01"
                                            placeholder="0.00"
                                            value={withdrawAmount}
                                            onChange={event =>
                                                setWithdrawAmount(
                                                    event.target.value
                                                )
                                            }
                                            required
                                        />

                                    </Form.Group>

                                    <Button
                                        type="submit"
                                        variant="outline-danger"
                                        disabled={saving}
                                        className="w-100"
                                    >

                                        {activeAction === 'withdraw'
                                            ? 'Processing...'
                                            : 'Withdraw'}

                                    </Button>

                                </fieldset>

                            </Form>

                        </Card.Body>

                    </Card>

                </Col>

            </Row>


            <Card className="mb-4 shadow-sm">

                <Card.Body>

                    <Card.Title as="h2">
                        Update Savings Goal
                    </Card.Title>

                    <Form onSubmit={handleUpdateGoal}>

                        <fieldset disabled={saving}>

                            <Form.Group
                                controlId="goalAmount"
                                className="mb-3"
                            >

                                <Form.Label>
                                    New Savings Goal ($)
                                </Form.Label>

                                <Form.Control
                                    type="number"
                                    min="0.01"
                                    max="1000000000"
                                    step="0.01"
                                    value={goalAmount}
                                    onChange={event =>
                                        setGoalAmount(
                                            event.target.value
                                        )
                                    }
                                    required
                                />

                            </Form.Group>

                            <Button
                                type="submit"
                                variant="primary"
                                disabled={saving}
                            >

                                {activeAction === 'goal'
                                    ? 'Updating...'
                                    : 'Update Goal'}

                            </Button>

                        </fieldset>

                    </Form>

                </Card.Body>

            </Card>

        </>

    );


    // Render an existing wishlist account.
    // Full wishlist management is implemented in Phase 5.

    
    const renderWishlist = () => {

    return (

        <WishlistManager
            key={`${account.accountId}-${reloadKey}`}
            wishlistId={account.resourceId}
            onWishlistChange={changes => {

                setAccount(previous => {

                    if (!previous) {
                        return previous;
                    }

                    return {
                        ...previous,
                        ...changes
                    };

                });

            }}
        />

    );

};



    return (

        <>

            <AppHeader />

            <Container className="py-4">

                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">

                    <Button
                        as={Link}
                        to="/accounts"
                        variant="outline-secondary"
                        disabled={saving}
                    >
                        Back to Accounts
                    </Button>

                    <Button
                        variant="outline-secondary"
                        disabled={loading || saving}
                        onClick={() => {

                            setSuccess('');
                            setActionError('');

                            setReloadKey(
                                previous => previous + 1
                            );

                        }}
                    >
                        Refresh
                    </Button>

                </div>


                {loading ? (

                    <div className="text-center py-5">

                        <Spinner animation="border" />

                        <p className="mt-3">
                            Loading account details...
                        </p>

                    </div>

                ) : notFound ? (

                    <Alert variant="warning">

                        <Alert.Heading>
                            Account Not Found
                        </Alert.Heading>

                        <p>
                            The requested account does not
                            exist or is unavailable.
                        </p>

                        <Button
                            as={Link}
                            to="/accounts"
                            variant="outline-secondary"
                        >
                            Return to Accounts
                        </Button>

                    </Alert>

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

                ) : account && (

                    <>

                        <h1 className="mb-4">
                            {account.name}
                        </h1>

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
                                onClose={() =>
                                    setActionError('')
                                }
                            >
                                {actionError}
                            </Alert>

                        )}

                        {account.accountType === 'emergency'
                            ? renderEmergencyFund()
                            : account.accountType === 'wishlist'
                                ? renderWishlist()
                                : (
                                    <Alert variant="warning">
                                        Unsupported account type.
                                    </Alert>
                                )
                        }

                    </>

                )}

            </Container>

        </>

    );

}

export default Account;
