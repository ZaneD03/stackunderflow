
import { useState } from 'react';
import { Alert, Button, Form, Spinner } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';

import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';

export default function CreateAccount() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Update individual registration fields.
  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError('');
  }

  // Validate and submit the registration form.
  async function handleSubmit(event) {
    event.preventDefault();

    if (submitting) return;

    setError('');

    const firstName = formData.firstName.trim();
    const lastName = formData.lastName.trim();
    const username = formData.username.trim();
    const email = formData.email.trim();

    if (!firstName || !lastName || !username || !email) {
      setError('Please complete all required fields.');
      return;
    }

    if (formData.password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords must match.');
      return;
    }

    setSubmitting(true);

    try {
      await register({
        firstName,
        lastName,
        username,
        email,
        password: formData.password,
      });

      // Registration succeeded and AuthContext stored the JWT.
      navigate('/dashboard', { replace: true });

    } catch (err) {
      const validationErrors = err.data?.errors;

      if (validationErrors) {
        setError(
          Object.values(validationErrors).flat().join(' ')
        );
      } else {
        setError(
          err.message || 'Unable to create your account.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create an account"
      description="Start building your financial overview."
    >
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
        aria-label="Create an account"
      >
        <fieldset disabled={submitting}>

          {/* First name */}
          <Form.Group
            className="mb-3"
            controlId="register-first-name"
          >
            <Form.Label>First name</Form.Label>

            <Form.Control
              name="firstName"
              value={formData.firstName}
              onChange={handleChange}
              autoComplete="given-name"
              placeholder="First name"
              required
              maxLength={100}
              size="lg"
            />
          </Form.Group>

          {/* Last name */}
          <Form.Group
            className="mb-3"
            controlId="register-last-name"
          >
            <Form.Label>Last name</Form.Label>

            <Form.Control
              name="lastName"
              value={formData.lastName}
              onChange={handleChange}
              autoComplete="family-name"
              placeholder="Last name"
              required
              maxLength={100}
              size="lg"
            />
          </Form.Group>

          {/* Username */}
          <Form.Group
            className="mb-3"
            controlId="register-username"
          >
            <Form.Label>Username</Form.Label>

            <Form.Control
              name="username"
              value={formData.username}
              onChange={handleChange}
              autoComplete="username"
              placeholder="Choose a username"
              required
              maxLength={50}
              size="lg"
            />
          </Form.Group>

          {/* Email address */}
          <Form.Group
            className="mb-3"
            controlId="register-email"
          >
            <Form.Label>Email address</Form.Label>

            <Form.Control
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              autoComplete="email"
              placeholder="you@example.com"
              required
              maxLength={254}
              size="lg"
            />
          </Form.Group>

          {/* Password */}
          <Form.Group
            className="mb-3"
            controlId="register-password"
          >
            <Form.Label>Password</Form.Label>

            <Form.Control
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={formData.password}
              onChange={handleChange}
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={128}
              size="lg"
              aria-describedby="password-help"
            />

            <Form.Text id="password-help">
              Use at least 8 characters.
            </Form.Text>
          </Form.Group>

          {/* Confirm password */}
          <Form.Group
            className="mb-3"
            controlId="register-confirm-password"
          >
            <Form.Label>Confirm password</Form.Label>

            <Form.Control
              name="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              value={formData.confirmPassword}
              onChange={handleChange}
              autoComplete="new-password"
              required
              maxLength={128}
              size="lg"
            />
          </Form.Group>

          {/* Password visibility */}
          <Form.Check
            id="register-show-password"
            className="mb-4"
            label="Show passwords"
            checked={showPassword}
            onChange={(event) =>
              setShowPassword(event.target.checked)
            }
          />

          {/* Registration button */}
          <Button
            type="submit"
            size="lg"
            className="w-100"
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
                Creating account...
              </>
            ) : (
              'Create account'
            )}
          </Button>

        </fieldset>
      </Form>
    </AuthLayout>
  );
}