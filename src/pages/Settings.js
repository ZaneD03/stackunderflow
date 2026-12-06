
import { useState } from 'react';

import {
    Alert,
    Button,
    Card,
    Form,
    Modal
} from 'react-bootstrap';

import { Link, useNavigate } from 'react-router-dom';

import SimplePage from '../components/SimplePage';

import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { getToken } from '../api/token';

import {
    changeUserPassword,
    deleteUserAccount
} from '../api/users';

const emptyPasswords = {
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
};

function getErrorMessage(error) {
    const errors = error.data?.errors;

    if (errors) {
        return Object.values(errors).flat().join(' ');
    }

    return error.message || 'Unable to complete the request.';
}

export default function Settings() {
    const navigate = useNavigate();

    const { theme, setTheme } = useTheme();
    const { user, logout } = useAuth();

    const [passwords, setPasswords] =
        useState(emptyPasswords);

    const [passwordError, setPasswordError] =
        useState('');

    const [changingPassword, setChangingPassword] =
        useState(false);

    const [deleteOpen, setDeleteOpen] =
        useState(false);

    const [deletePassword, setDeletePassword] =
        useState('');

    const [confirmation, setConfirmation] =
        useState('');

    const [deleteError, setDeleteError] =
        useState('');

    const [deleting, setDeleting] =
        useState(false);

    const busy = changingPassword || deleting;

    function handlePasswordInput(event) {
        const { name, value } = event.target;

        setPasswords(previous => ({
            ...previous,
            [name]: value
        }));
    }

    function endSession() {
        logout();

        navigate('/', {
            replace: true
        });
    }

    async function handlePasswordChange(event) {
        event.preventDefault();

        if (busy) return;

        setPasswordError('');

        if (
            !passwords.currentPassword ||
            !passwords.newPassword ||
            !passwords.confirmPassword
        ) {
            setPasswordError(
                'All password fields are required.'
            );
            return;
        }

        if (
            passwords.newPassword.length < 8 ||
            passwords.newPassword.length > 128
        ) {
            setPasswordError(
                'The new password must contain between 8 and 128 characters.'
            );
            return;
        }

        if (
            passwords.newPassword !==
            passwords.confirmPassword
        ) {
            setPasswordError(
                'The new passwords do not match.'
            );
            return;
        }

        if (
            passwords.currentPassword ===
            passwords.newPassword
        ) {
            setPasswordError(
                'The new password must differ from your current password.'
            );
            return;
        }

        const sessionToken = getToken();

        setChangingPassword(true);

        try {
            await changeUserPassword(passwords);

            if (getToken() !== sessionToken) return;

            setPasswords(emptyPasswords);

            endSession();
        }
        catch (error) {
            if (getToken() !== sessionToken) return;

            if (error.status === 401) {
                endSession();
                return;
            }

            setPasswordError(
                error.status === 0
                    ? 'The password change could not be confirmed. Sign out and verify which password works before retrying.'
                    : getErrorMessage(error)
            );

            setPasswords(emptyPasswords);
        }
        finally {
            setChangingPassword(false);
        }
    }

    function openDeleteModal() {
        if (busy) return;

        setDeletePassword('');
        setConfirmation('');
        setDeleteError('');
        setDeleteOpen(true);
    }

    function closeDeleteModal() {
        if (deleting) return;

        setDeleteOpen(false);
        setDeletePassword('');
        setConfirmation('');
        setDeleteError('');
    }

    async function handleDeleteAccount(event) {
        event.preventDefault();

        if (busy) return;

        setDeleteError('');

        if (!deletePassword) {
            setDeleteError(
                'Your current password is required.'
            );
            return;
        }

        if (confirmation !== 'DELETE') {
            setDeleteError(
                'Enter DELETE exactly to confirm account deletion.'
            );
            return;
        }

        const sessionToken = getToken();

        setDeleting(true);

        try {
            await deleteUserAccount({
                currentPassword: deletePassword,
                confirmation
            });

            if (getToken() !== sessionToken) return;

            setDeletePassword('');
            setConfirmation('');
            setDeleteOpen(false);

            endSession();
        }
        catch (error) {
            if (getToken() !== sessionToken) return;

            if (error.status === 401) {
                endSession();
                return;
            }

            setDeleteError(
                error.status === 0
                    ? 'Account deletion could not be confirmed. Sign out and verify your account status before retrying.'
                    : getErrorMessage(error)
            );

            setDeletePassword('');
            setConfirmation('');
        }
        finally {
            setDeleting(false);
        }
    }

    return (
        <SimplePage
            title="Settings"
            description="Manage your preferences and account security."
        >
            {/* Appearance preferences */}

            <Card className="simple-card mb-4">
                <Card.Body>
                    <fieldset>
                        <legend className="h5">
                            Appearance
                        </legend>

                        <p className="text-body-secondary">
                            Choose a light or dark theme.
                            Your preference is saved on this browser.
                        </p>

                        <div className="theme-options">
                            {['light', 'dark'].map(value => (
                                <div
                                    key={value}
                                    className={
                                        `theme-option ${
                                            theme === value
                                                ? 'selected'
                                                : ''
                                        }`
                                    }
                                >
                                    <span
                                        className={
                                            `theme-swatch theme-swatch-${value}`
                                        }
                                        aria-hidden="true"
                                    >
                                        <span />
                                        <span />
                                        <span />
                                    </span>

                                    <Form.Check
                                        type="radio"
                                        name="appearance"
                                        id={`theme-${value}`}
                                        value={value}
                                        checked={theme === value}
                                        onChange={() => setTheme(value)}
                                        label={
                                            value === 'light'
                                                ? 'Light'
                                                : 'Dark'
                                        }
                                    />
                                </div>
                            ))}
                        </div>
                    </fieldset>
                </Card.Body>
            </Card>

            {/* Profile management */}

            <Card className="simple-card mb-4">
                <Card.Body>
                    <h2 className="h5">
                        Personal Information
                    </h2>

                    <p className="text-body-secondary">
                        Update your name, username,
                        or email address.
                    </p>

                    <Button
                        as={Link}
                        to="/my-account"
                        variant="outline-primary"
                    >
                        Manage Profile
                    </Button>
                </Card.Body>
            </Card>

            {/* Password management */}

            <Card className="simple-card mb-4">
                <Card.Body>
                    <h2 className="h5 mb-3">
                        Change Password
                    </h2>

                    <p className="text-body-secondary">
                        Your current password is required.
                        After changing your password, you will
                        need to sign in again.
                    </p>

                    {passwordError && (
                        <Alert
                            variant="danger"
                            dismissible
                            onClose={() => setPasswordError('')}
                        >
                            {passwordError}
                        </Alert>
                    )}

                    <Form onSubmit={handlePasswordChange}>
                        <fieldset disabled={busy}>
                            <Form.Group
                                className="mb-3"
                                controlId="settings-current-password"
                            >
                                <Form.Label>
                                    Current Password
                                </Form.Label>

                                <Form.Control
                                    type="password"
                                    name="currentPassword"
                                    value={passwords.currentPassword}
                                    onChange={handlePasswordInput}
                                    autoComplete="current-password"
                                    maxLength={128}
                                    required
                                />
                            </Form.Group>

                            <Form.Group
                                className="mb-3"
                                controlId="settings-new-password"
                            >
                                <Form.Label>
                                    New Password
                                </Form.Label>

                                <Form.Control
                                    type="password"
                                    name="newPassword"
                                    value={passwords.newPassword}
                                    onChange={handlePasswordInput}
                                    autoComplete="new-password"
                                    minLength={8}
                                    maxLength={128}
                                    required
                                />

                                <Form.Text>
                                    Use at least 8 characters.
                                </Form.Text>
                            </Form.Group>

                            <Form.Group
                                className="mb-3"
                                controlId="settings-confirm-password"
                            >
                                <Form.Label>
                                    Confirm New Password
                                </Form.Label>

                                <Form.Control
                                    type="password"
                                    name="confirmPassword"
                                    value={passwords.confirmPassword}
                                    onChange={handlePasswordInput}
                                    autoComplete="new-password"
                                    minLength={8}
                                    maxLength={128}
                                    required
                                />
                            </Form.Group>

                            <Button type="submit">
                                {changingPassword
                                    ? 'Changing Password...'
                                    : 'Change Password'}
                            </Button>
                        </fieldset>
                    </Form>
                </Card.Body>
            </Card>

            {/* Permanent account deletion */}

            <Card className="simple-card border-danger mb-4">
                <Card.Body>
                    <h2 className="h5 text-danger">
                        Delete Account
                    </h2>

                    <p>
                        Permanently delete your account and
                        all associated financial information.
                    </p>

                    <p className="text-body-secondary small">
                        This includes budgets, emergency savings,
                        monthly goals, wishlists, and transaction history.
                        This action cannot be undone through the application.
                    </p>

                    <Button
                        variant="outline-danger"
                        disabled={busy}
                        onClick={openDeleteModal}
                    >
                        Delete Account
                    </Button>
                </Card.Body>
            </Card>

            <Modal
                show={deleteOpen}
                onHide={closeDeleteModal}
                backdrop={deleting ? 'static' : true}
                keyboard={!deleting}
                centered
            >
                <Form onSubmit={handleDeleteAccount}>
                    <Modal.Header closeButton={!deleting}>
                        <Modal.Title>
                            Permanently Delete Account
                        </Modal.Title>
                    </Modal.Header>

                    <Modal.Body>
                        <Alert variant="danger">
                            This action permanently removes
                            your account and financial records.
                        </Alert>

                        <p>
                            Account: <strong>{user?.email}</strong>
                        </p>

                        {deleteError && (
                            <Alert variant="danger">
                                {deleteError}
                            </Alert>
                        )}

                        <fieldset disabled={deleting}>
                            <Form.Group
                                className="mb-3"
                                controlId="delete-current-password"
                            >
                                <Form.Label>
                                    Current Password
                                </Form.Label>

                                <Form.Control
                                    type="password"
                                    value={deletePassword}
                                    onChange={event =>
                                        setDeletePassword(
                                            event.target.value
                                        )
                                    }
                                    autoComplete="current-password"
                                    maxLength={128}
                                    required
                                />
                            </Form.Group>

                            <Form.Group
                                controlId="delete-confirmation"
                            >
                                <Form.Label>
                                    Type DELETE to confirm
                                </Form.Label>

                                <Form.Control
                                    type="text"
                                    value={confirmation}
                                    onChange={event =>
                                        setConfirmation(
                                            event.target.value
                                        )
                                    }
                                    autoComplete="off"
                                    maxLength={6}
                                    required
                                />
                            </Form.Group>
                        </fieldset>
                    </Modal.Body>

                    <Modal.Footer>
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={closeDeleteModal}
                            disabled={deleting}
                        >
                            Cancel
                        </Button>

                        <Button
                            type="submit"
                            variant="danger"
                            disabled={
                                deleting ||
                                confirmation !== 'DELETE' ||
                                !deletePassword
                            }
                        >
                            {deleting
                                ? 'Deleting Account...'
                                : 'Permanently Delete Account'}
                        </Button>
                    </Modal.Footer>
                </Form>
            </Modal>
        </SimplePage>
    );
}
