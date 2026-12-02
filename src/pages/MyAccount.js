
import { useEffect, useState } from 'react';
import {
  Alert,
  Card,
  Button,
  Row,
  Col,
  Spinner,
} from 'react-bootstrap';

import { Link, useNavigate } from 'react-router-dom';

import SimplePage from '../components/SimplePage';
import { useAuth } from '../context/AuthContext';

export default function MyAccount() {
  const navigate = useNavigate();

  const {
    user,
    logout,
    refreshUser,
  } = useAuth();

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [error, setError] = useState('');

  // Retrieve the latest authenticated user information.
  useEffect(() => {
    let active = true;

    async function loadProfile() {
      setLoadingProfile(true);
      setError('');

      try {
        await refreshUser();
      } catch (err) {
        if (active && err.status !== 401) {
          setError(
            err.message || 'Unable to load your profile.'
          );
        }
      } finally {
        if (active) {
          setLoadingProfile(false);
        }
      }
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, [refreshUser]);

  // Terminate the authentication session.
  function handleLogout() {
    logout();

    navigate('/', {
      replace: true,
    });
  }

  // Generate the user's profile initials.
  const initials =
    `${user?.firstName?.charAt(0) || ''}` +
    `${user?.lastName?.charAt(0) || ''}`;

  const fullName =
    `${user?.firstName || ''} ${user?.lastName || ''}`.trim();

  // Format the account creation date.
  function formatDate(value) {
    if (!value) return 'Unavailable';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return 'Unavailable';
    }

    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  return (
    <SimplePage
      title="My Account"
      description="Your profile and account options."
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

      <Card className="simple-card mb-4">
        <Card.Body>

          {/* Profile heading */}
          <div className="profile-heading">

            <span
              className="profile-avatar"
              aria-hidden="true"
            >
              {initials.toUpperCase() || 'U'}
            </span>

            <div>
              <h2 className="h5 mb-1">
                {fullName || 'User account'}
              </h2>

              <span className="text-body-secondary">
                {user?.username
                  ? `@${user.username}`
                  : 'Financial Management'}
              </span>
            </div>

          </div>

          <hr />

          {/* Profile information */}
          <h3 className="h5 mb-4">
            Personal Information
          </h3>

          {loadingProfile ? (
            <div className="text-center py-4">
              <Spinner
                animation="border"
                role="status"
              >
                <span className="visually-hidden">
                  Loading profile...
                </span>
              </Spinner>

              <p className="text-body-secondary mt-2">
                Loading profile...
              </p>
            </div>
          ) : (
            <Row className="g-4">

              <Col md={6}>
                <div className="small text-body-secondary">
                  First name
                </div>

                <div className="fw-semibold">
                  {user?.firstName || 'Unavailable'}
                </div>
              </Col>

              <Col md={6}>
                <div className="small text-body-secondary">
                  Last name
                </div>

                <div className="fw-semibold">
                  {user?.lastName || 'Unavailable'}
                </div>
              </Col>

              <Col md={6}>
                <div className="small text-body-secondary">
                  Username
                </div>

                <div className="fw-semibold">
                  {user?.username || 'Unavailable'}
                </div>
              </Col>

              <Col md={6}>
                <div className="small text-body-secondary">
                  Email address
                </div>

                <div className="fw-semibold text-break">
                  {user?.email || 'Unavailable'}
                </div>
              </Col>

              <Col md={6}>
                <div className="small text-body-secondary">
                  User ID
                </div>

                <div className="fw-semibold">
                  {user?.userId ?? 'Unavailable'}
                </div>
              </Col>

              <Col md={6}>
                <div className="small text-body-secondary">
                  Member since
                </div>

                <div className="fw-semibold">
                  {formatDate(user?.dateCreated)}
                </div>
              </Col>

            </Row>
          )}

        </Card.Body>
      </Card>

      {/* Account options */}
      <Card className="simple-card">
        <Card.Body>

          <h3 className="h5 mb-3">
            Account Options
          </h3>

          <p className="text-body-secondary">
            Manage your application preferences,
            contact support, or sign out.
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
              Contact us
            </Button>

            <Button
              type="button"
              onClick={handleLogout}
              variant="primary"
            >
              Sign out
            </Button>

          </div>

        </Card.Body>
      </Card>

    </SimplePage>
  );
}