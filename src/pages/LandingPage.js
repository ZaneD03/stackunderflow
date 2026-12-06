
import { useState } from 'react';
import {
  Link,
  Navigate,
  useNavigate,
  useLocation,
} from 'react-router-dom';

import {
  Alert,
  Button,
  Form,
  Spinner,
} from 'react-bootstrap';

import { useAuth } from '../context/AuthContext';

import 'bootstrap/dist/css/bootstrap.min.css';
import './LandingPage.css';

export default function LandingPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const {
    login,
    isAuthenticated,
    loading,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Restore the originally requested protected page.
  const previousLocation = location.state?.from;

  const destination =
    previousLocation?.pathname?.startsWith('/') &&
    !previousLocation.pathname.startsWith('//') &&
    previousLocation.pathname !== '/'
      ? {
          pathname: previousLocation.pathname,
          search: previousLocation.search || '',
          hash: previousLocation.hash || '',
        }
      : '/dashboard';

  // Wait for authentication restoration.
  if (loading) {
    return (
      <div
        className="d-flex justify-content-center align-items-center"
        style={{ minHeight: '100vh' }}
      >
        <Spinner animation="border" role="status">
          <span className="visually-hidden">
            Loading...
          </span>
        </Spinner>
      </div>
    );
  }

  // Redirect users who are already authenticated.
  if (isAuthenticated) {
    return <Navigate to={destination} replace />;
  }

  // Authenticate the user through the backend.
  async function handleSubmit(event) {
    event.preventDefault();

    if (submitting) return;

    setError('');

    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setSubmitting(true);

    try {
      await login(email.trim(), password);

      setPassword('');

      navigate(destination, {
        replace: true,
      });
    } catch (err) {
      if (err.status === 401) {
        setError('Invalid email address or password.');
      } else {
        setError(
          err.message || 'Unable to log in. Please try again.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">

      {/* Introduction panel */}
      <section
        className="login-intro"
        aria-labelledby="login-intro-title"
      >
        <div className="login-brand">
          <span
            className="login-brand-icon"
            aria-hidden="true"
          >
            FM
          </span>

          Financial Management
        </div>

        <div className="login-intro-content">
          <p className="login-eyebrow">
            YOUR MONEY. YOUR NEXT CHAPTER.
          </p>

          <h1 id="login-intro-title">
            A clearer view of your finances.
          </h1>

          <p>
            Bring your accounts, budgets, and financial
            goals together in one place.
          </p>

          <ul className="login-benefits">
            <li>Keep track of your accounts</li>
            <li>Build a budget that works for you</li>
            <li>See the bigger financial picture</li>
          </ul>
        </div>

        <p className="login-intro-footer">
          Small steps. More confidence.
        </p>
      </section>

      {/* Login panel */}
      <section
        className="login-form-panel"
        aria-labelledby="login-title"
      >
        <div className="login-form-container">

          <p className="login-eyebrow text-primary">
            LET’S GET STARTED
          </p>

          <h2 id="login-title">
            Welcome back
          </h2>

          <p className="text-secondary mb-4">
            Your financial overview starts here.
          </p>

          {/* Authentication errors */}
          {error && (
            <Alert
              variant="danger"
              role="alert"
              dismissible
              onClose={() => setError('')}
            >
              {error}
            </Alert>
          )}

          <Form
            onSubmit={handleSubmit}
            aria-label="Log in"
          >
            <fieldset disabled={submitting}>

              {/* Email address */}
              <Form.Group
                className="mb-4"
                controlId="login-email"
              >
                <Form.Label>
                  Email address
                </Form.Label>

                <Form.Control
                  type="email"
                  name="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setError('');
                  }}
                  autoComplete="username"
                  placeholder="you@example.com"
                  required
                  maxLength={254}
                  size="lg"
                />
              </Form.Group>

              {/* Password */}
              <Form.Group
                className="mb-4"
                controlId="login-password"
              >
                <Form.Label>
                  Password
                </Form.Label>

                <div className="input-group">
                  <Form.Control
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setError('');
                    }}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    required
                    maxLength={128}
                    size="lg"
                  />

                  <Button
                    variant="outline-secondary"
                    type="button"
                    aria-controls="login-password"
                    aria-pressed={showPassword}
                    aria-label={
                      showPassword
                        ? 'Hide password'
                        : 'Show password'
                    }
                    onClick={() =>
                      setShowPassword((previous) => !previous)
                    }
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </Button>
                </div>
              </Form.Group>

              {/* Password recovery */}
              <div className="text-end mb-4">
                <Link to="/forgot-password">
                  Forgot password?
                </Link>
              </div>

              {/* Login button */}
              <Button
                className="w-100"
                variant="primary"
                type="submit"
                size="lg"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Spinner
                      animation="border"
                      size="sm"
                      className="me-2"
                      aria-hidden="true"
                    />

                    Logging in...
                  </>
                ) : (
                  'Log in'
                )}
              </Button>

            </fieldset>
          </Form>

          {/* Registration link */}
          <p className="mt-4 text-center">
            New here?{' '}
            <Link to="/create-account">
              Create an account
            </Link>
          </p>

        </div>
      </section>
    </main>
  );
}