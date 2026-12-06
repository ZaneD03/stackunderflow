
import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import App from './App';

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  window.history.replaceState({}, '', '/');
});

afterEach(() => {
  jest.restoreAllMocks();
  sessionStorage.clear();
  localStorage.clear();
});

// Verify the login page renders correctly.
test('login page displays authentication fields', async () => {
  render(<App />);

  expect(
    await screen.findByRole('heading', {
      name: 'Welcome back',
    })
  ).toBeInTheDocument();

  expect(
    screen.getByLabelText('Email address')
  ).toBeInTheDocument();

  expect(
    screen.getByLabelText('Password', { exact: true })
  ).toBeInTheDocument();

  expect(
    screen.getByRole('button', {
      name: 'Log in',
      exact: true,
    })
  ).toBeInTheDocument();
});

// Verify registration navigation and required fields.
test('login links to registration and back', async () => {
  render(<App />);

  fireEvent.click(
    await screen.findByRole('link', {
      name: 'Create an account',
    })
  );

  expect(
    screen.getByRole('heading', {
      name: 'Create an account',
    })
  ).toBeInTheDocument();

  expect(
    screen.getByLabelText('First name')
  ).toBeInTheDocument();

  expect(
    screen.getByLabelText('Last name')
  ).toBeInTheDocument();

  expect(
    screen.getByLabelText('Username')
  ).toBeInTheDocument();

  expect(
    screen.getByLabelText('Email address')
  ).toBeInTheDocument();

  expect(
    screen.getByLabelText('Password', { exact: true })
  ).toBeInTheDocument();

  expect(
    screen.getByLabelText('Confirm password')
  ).toBeInTheDocument();

  fireEvent.click(
    screen.getByRole('link', {
      name: /Back to login/i,
    })
  );

  expect(
    await screen.findByRole('heading', {
      name: 'Welcome back',
    })
  ).toBeInTheDocument();
});

// Verify mismatched registration passwords are rejected.
test('registration rejects mismatched passwords', async () => {
  render(<App />);

  fireEvent.click(
    await screen.findByRole('link', {
      name: 'Create an account',
    })
  );

  fireEvent.change(
    screen.getByLabelText('First name'),
    { target: { value: 'Test' } }
  );

  fireEvent.change(
    screen.getByLabelText('Last name'),
    { target: { value: 'User' } }
  );

  fireEvent.change(
    screen.getByLabelText('Username'),
    { target: { value: 'validationtest' } }
  );

  fireEvent.change(
    screen.getByLabelText('Email address'),
    { target: { value: 'validation@example.com' } }
  );

  fireEvent.change(
    screen.getByLabelText('Password', { exact: true }),
    { target: { value: 'SamplePassword123!' } }
  );

  fireEvent.change(
    screen.getByLabelText('Confirm password'),
    { target: { value: 'DifferentPassword123!' } }
  );

  fireEvent.submit(
    screen.getByRole('form', {
      name: 'Create an account',
    })
  );

  expect(
    await screen.findByRole('alert')
  ).toHaveTextContent('Passwords must match.');

  expect(
    sessionStorage.getItem('stackunderflow_auth_token')
  ).toBeNull();
});


// Verify password recovery availability is accurate.
test('password recovery reports that recovery is unavailable', async () => {
  render(<App />);

  fireEvent.click(
    await screen.findByRole('link', {
      name: 'Forgot password?',
    })
  );

  expect(
    screen.getByRole('heading', {
      name: 'Forgot password?',
    })
  ).toBeInTheDocument();

  expect(
    screen.getByRole('alert')
  ).toHaveTextContent(
    'Automated password recovery is not currently available.'
  );

  expect(
    screen.getByRole('button', {
      name: 'Contact Support',
    })
  ).toHaveAttribute('href', '/contact-us');

  expect(
    screen.getByRole('button', {
      name: 'Return to Login',
    })
  ).toHaveAttribute('href', '/');

  fireEvent.click(
    screen.getByRole('button', {
      name: 'Return to Login',
    })
  );

  expect(
    await screen.findByRole('heading', {
      name: 'Welcome back',
    })
  ).toBeInTheDocument();
});


// Verify all protected routes require authentication.
test.each([
  '/dashboard',
  '/budget',
  '/accounts',
  '/account/1',
  '/financial-summary',
  '/my-account',
  '/settings',
])(
  'unauthenticated access to %s redirects to login',
  async (route) => {
    window.history.replaceState({}, '', route);

    render(<App />);

    expect(
      await screen.findByRole('heading', {
        name: 'Welcome back',
      })
    ).toBeInTheDocument();

    expect(window.location.pathname).toBe('/');
  }
);
