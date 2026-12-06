
import { Alert, Button } from 'react-bootstrap';
import { Link } from 'react-router-dom';

import AuthLayout from '../components/AuthLayout';

export default function ForgotPassword() {
  return (
    <AuthLayout
      title="Forgot password?"
      description="Recover access to your account."
    >
      <Alert variant="warning">
        <Alert.Heading className="h5">
          Password recovery unavailable
        </Alert.Heading>

        <p className="mb-0">
          Automated password recovery is not currently
          available. Please contact support for assistance
          accessing your account.
        </p>
      </Alert>

      <div className="d-grid gap-3">

        <Button
          as={Link}
          to="/contact-us"
          variant="primary"
          size="lg"
        >
          Contact Support
        </Button>

        <Button
          as={Link}
          to="/"
          variant="outline-secondary"
          size="lg"
        >
          Return to Login
        </Button>

      </div>
    </AuthLayout>
  );
}