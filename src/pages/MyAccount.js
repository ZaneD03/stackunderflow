
import { useEffect, useState } from 'react';

import {
    Alert,
    Button,
    Card,
    Col,
    Form,
    Row,
    Spinner
} from 'react-bootstrap';

import { Link, useNavigate } from 'react-router-dom';

import SimplePage from '../components/SimplePage';
import { useAuth } from '../context/AuthContext';
import { getToken } from '../api/token';

import {
    getUserProfile,
    updateUserProfile
} from '../api/users';

const emptyProfile = {
    firstName: '',
    lastName: '',
    username: '',
    email: '',
    currentPassword: ''
};

function createForm(profile) {
    return {
        firstName: profile?.firstName ?? '',
        lastName: profile?.lastName ?? '',
        username: profile?.username ?? '',
        email: profile?.email ?? '',
        currentPassword: ''
    };
}

function getErrorMessage(error) {
    const errors = error.data?.errors;

    if (errors) {
        return Object.values(errors).flat().join(' ');
    }

    return error.message || 'Unable to complete the request.';
}

function formatDate(value) {
    if (!value) return 'Unavailable';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Unavailable';
    }

    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

export default function MyAccount() {
    const navigate = useNavigate();

    const {
        user,
        logout,
        updateSessionProfile
    } = useAuth();

    const userId = user?.userId;

    const [profile, setProfile] = useState(null);
    const [form, setForm] = useState(emptyProfile);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [editing, setEditing] = useState(false);

    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [reloadKey, setReloadKey] = useState(0);

    // Retrieve the authenticated user's profile.
    useEffect(() => {
        if (!userId) return;

        const controller = new AbortController();
        let active = true;

        async function loadProfile() {
            setLoading(true);
            setError('');
            setProfile(null);
            setEditing(false);
            setForm(emptyProfile);

            try {
                const result = await getUserProfile({
                    signal: controller.signal
                });

                if (!active) return;

                if (result.userId !== userId) {
                    throw new Error(
                        'Unexpected profile response.'
                    );
                }

                setProfile(result);
                setForm(createForm(result));
                updateSessionProfile(result);
            }
            catch (err) {
                if (!active || controller.signal.aborted) {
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
        }

        loadProfile();

        return () => {
            active = false;
            controller.abort();
        };
    }, [
        userId,
        reloadKey,
        logout,
        updateSessionProfile
    ]);

    function handleChange(event) {
        const { name, value } = event.target;

        setForm(previous => ({
            ...previous,
            [name]: value
        }));
    }

    function startEditing() {
        setForm(createForm(profile));
        setEditing(true);
        setError('');
        setSuccess('');
    }

    function cancelEditing() {
        setForm(createForm(profile));
        setEditing(false);
        setError('');
    }

    async function handleSave(event) {
        event.preventDefault();

        if (saving || !profile) return;

        setError('');
        setSuccess('');

        const request = {
            firstName: form.firstName.trim(),
            lastName: form.lastName.trim(),
            username: form.username.trim(),
            email: form.email.trim(),
            currentPassword: form.currentPassword
        };

        if (
            !request.firstName ||
            !request.lastName ||
            !request.username ||
            !request.email ||
            !request.currentPassword
        ) {
            setError('All fields are required.');
            return;
        }

        const sessionToken = getToken();

        setSaving(true);

        try {
            const updated = await updateUserProfile(request);

            if (getToken() !== sessionToken) return;

            if (updated.userId !== userId) {
                throw new Error(
                    'Unexpected profile update response.'
                );
            }

            setProfile(updated);
            setForm(createForm(updated));

            updateSessionProfile(updated);

            setEditing(false);
            setSuccess('Your profile has been updated.');
        }
        catch (err) {
            if (getToken() !== sessionToken) return;

            if (err.status === 401) {
                logout();
                return;
            }

            setError(
                err.status === 0
                    ? 'The update could not be confirmed. Refresh your profile before retrying.'
                    : getErrorMessage(err)
            );

            setForm(previous => ({
                ...previous,
                currentPassword: ''
            }));
        }
        finally {
            setSaving(false);
        }
    }

    function handleLogout() {
        logout();
        navigate('/', { replace: true });
    }

    const displayUser =
        profile?.userId === userId ? profile : user;

    const initials =
        `${displayUser?.firstName?.charAt(0) || ''}` +
        `${displayUser?.lastName?.charAt(0) || ''}`;

    const fullName =
        `${displayUser?.firstName || ''} ` +
        `${displayUser?.lastName || ''}`;

    const fields = [
        {
            name: 'firstName',
            label: 'First Name',
            maxLength: 100,
            autoComplete: 'given-name'
        },
        {
            name: 'lastName',
            label: 'Last Name',
            maxLength: 100,
            autoComplete: 'family-name'
        },
        {
            name: 'username',
            label: 'Username',
            maxLength: 50,
            autoComplete: 'username'
        },
        {
            name: 'email',
            label: 'Email Address',
            type: 'email',
            maxLength: 254,
            autoComplete: 'email'
        }
    ];

    return (
        <SimplePage
            title="My Account"
            description="View and manage your personal information."
        >
            {error && (
                <Alert
                    variant="danger"
                    dismissible
                    onClose={() => setError('')}
                >
                    {error}
                </Alert>
            )}

            {success && (
                <Alert
                    variant="success"
                    dismissible
                    onClose={() => setSuccess('')}
                >
                    {success}
                </Alert>
            )}

            <Card className="simple-card mb-4">
                <Card.Body>
                    <div className="profile-heading">
                        <span
                            className="profile-avatar"
                            aria-hidden="true"
                        >
                            {initials.toUpperCase() || 'U'}
                        </span>

                        <div>
                            <h2 className="h5 mb-1">
                                {fullName.trim() || 'User Account'}
                            </h2>

                            <span className="text-body-secondary">
                                @{displayUser?.username}
                            </span>
                        </div>
                    </div>

                    <hr />

                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
                        <h3 className="h5 mb-0">
                            Personal Information
                        </h3>

                        {!loading &&
                         !editing &&
                         profile?.userId === userId && (
                            <Button
                                variant="outline-primary"
                                size="sm"
                                onClick={startEditing}
                            >
                                Edit Profile
                            </Button>
                        )}
                    </div>

                    {loading ? (
                        <div
                            className="text-center py-4"
                            role="status"
                        >
                            <Spinner animation="border" />

                            <p className="mt-2 text-body-secondary">
                                Loading profile...
                            </p>
                        </div>
                    ) : !profile ||
                        profile.userId !== userId ? (
                        <Button
                            variant="outline-primary"
                            onClick={() =>
                                setReloadKey(previous => previous + 1)
                            }
                        >
                            Retry Profile Retrieval
                        </Button>
                    ) : editing ? (
                        <Form onSubmit={handleSave}>
                            <fieldset disabled={saving}>
                                <Row className="g-3">
                                    {fields.map(field => (
                                        <Col md={6} key={field.name}>
                                            <Form.Group
                                                controlId={`profile-${field.name}`}
                                            >
                                                <Form.Label>
                                                    {field.label}
                                                </Form.Label>

                                                <Form.Control
                                                    name={field.name}
                                                    type={field.type || 'text'}
                                                    value={form[field.name]}
                                                    maxLength={field.maxLength}
                                                    autoComplete={field.autoComplete}
                                                    onChange={handleChange}
                                                    required
                                                />
                                            </Form.Group>
                                        </Col>
                                    ))}

                                    <Col xs={12}>
                                        <Form.Group controlId="profile-current-password">
                                            <Form.Label>
                                                Current Password
                                            </Form.Label>

                                            <Form.Control
                                                name="currentPassword"
                                                type="password"
                                                autoComplete="current-password"
                                                value={form.currentPassword}
                                                maxLength={128}
                                                onChange={handleChange}
                                                required
                                            />

                                            <Form.Text>
                                                Required to authorize profile changes.
                                            </Form.Text>
                                        </Form.Group>
                                    </Col>
                                </Row>

                                <div className="d-flex gap-2 flex-wrap mt-4">
                                    <Button type="submit">
                                        {saving
                                            ? 'Saving...'
                                            : 'Save Changes'}
                                    </Button>

                                    <Button
                                        type="button"
                                        variant="outline-secondary"
                                        onClick={cancelEditing}
                                    >
                                        Cancel
                                    </Button>

                                    <Button
                                        type="button"
                                        variant="outline-secondary"
                                        onClick={() =>
                                            setReloadKey(previous => previous + 1)
                                        }
                                    >
                                        Refresh Profile
                                    </Button>
                                </div>
                            </fieldset>
                        </Form>
                    ) : (
                        <Row className="g-4">
                            {fields.map(field => (
                                <Col md={6} key={field.name}>
                                    <div className="small text-body-secondary">
                                        {field.label}
                                    </div>

                                    <div className="fw-semibold text-break">
                                        {profile[field.name]}
                                    </div>
                                </Col>
                            ))}

                            <Col md={6}>
                                <div className="small text-body-secondary">
                                    User ID
                                </div>

                                <div className="fw-semibold">
                                    {profile.userId}
                                </div>
                            </Col>

                            <Col md={6}>
                                <div className="small text-body-secondary">
                                    Member Since
                                </div>

                                <div className="fw-semibold">
                                    {formatDate(profile.dateCreated)}
                                </div>
                            </Col>
                        </Row>
                    )}
                </Card.Body>
            </Card>

            <Card className="simple-card">
                <Card.Body>
                    <h3 className="h5 mb-3">
                        Account Options
                    </h3>

                    <p className="text-body-secondary">
                        Manage your security settings,
                        appearance preferences, or contact support.
                    </p>

                    <div className="d-flex gap-2 flex-wrap">
                        <Button
                            as={Link}
                            to="/settings"
                            variant="outline-primary"
                        >
                            Settings
                        </Button>

                        <Button
                            as={Link}
                            to="/contact-us"
                            variant="outline-secondary"
                        >
                            Contact Us
                        </Button>

                        <Button
                            type="button"
                            onClick={handleLogout}
                            disabled={saving}
                        >
                            Sign Out
                        </Button>
                    </div>
                </Card.Body>
            </Card>
        </SimplePage>
    );
}
