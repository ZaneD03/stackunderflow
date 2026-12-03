
import Container from 'react-bootstrap/Container';
import Nav from 'react-bootstrap/Nav';
import Navbar from 'react-bootstrap/Navbar';
import NavDropdown from 'react-bootstrap/NavDropdown';

import 'bootstrap/dist/css/bootstrap.min.css';

import {
  Link,
  NavLink,
  useNavigate,
} from 'react-router-dom';

import { useAuth } from '../context/AuthContext';

export default function AppHeader() {
  const navigate = useNavigate();
  const { signOut, isAuthenticated } = useAuth();

  // Terminate the current authentication session.
  async function handleLogout() {
  const revoked = await signOut();

  navigate('/', {
    replace: true,
  });

  if (!revoked) {
    window.alert(
      'You have been signed out locally, but the server ' +
      'could not confirm session revocation.'
    );
  }
}

  return (
    <Navbar expand="lg" className="bg-body-tertiary">
      <Container>

        <Navbar.Brand
          as={Link}
          to="/dashboard"
        >
          Financial Management
        </Navbar.Brand>

        <Navbar.Toggle aria-controls="basic-navbar-nav" />

        <Navbar.Collapse id="basic-navbar-nav">

          <Nav className="me-auto">

            <Nav.Link as={NavLink} to="/dashboard">
              Dashboard
            </Nav.Link>

            <Nav.Link as={NavLink} to="/accounts">
              Accounts
            </Nav.Link>

            <Nav.Link as={NavLink} to="/budget">
              Budget
            </Nav.Link>

            <Nav.Link
              as={NavLink}
              to="/financial-summary"
            >
              Financial Summary
            </Nav.Link>

          </Nav>

          <Nav>

            {isAuthenticated && (
              <NavDropdown
                title="Notifications"
                id="notifications-dropdown"
                align="end"
                className="notifications-dropdown"
              >
                <NavDropdown.Header>
                  Notifications
                </NavDropdown.Header>

                <div className="notifications-empty">

    <span aria-hidden="true">
        &#10003;
    </span>

    <p className="fw-semibold mb-1">
        You're all caught up
    </p>

    <p className="small text-body-secondary mb-0">
        No new notifications.
    </p>

</div>
              </NavDropdown>
            )}

            <NavDropdown
              title="Account"
              id="basic-nav-dropdown"
            >

              {isAuthenticated ? (
                <>
                  <NavDropdown.Item
                    as={Link}
                    to="/my-account"
                  >
                    My Account
                  </NavDropdown.Item>

                  <NavDropdown.Item
                    as={Link}
                    to="/settings"
                  >
                    Settings
                  </NavDropdown.Item>

                  <NavDropdown.Item
                    as={Link}
                    to="/contact-us"
                  >
                    Contact Us
                  </NavDropdown.Item>

                  <NavDropdown.Divider />

                  <NavDropdown.Item
                    as="button"
                    type="button"
                    onClick={handleLogout}
                  >
                    Sign Out
                  </NavDropdown.Item>
                </>
              ) : (
                <>
                  <NavDropdown.Item
                    as={Link}
                    to="/"
                  >
                    Log In
                  </NavDropdown.Item>

                  <NavDropdown.Item
                    as={Link}
                    to="/create-account"
                  >
                    Create Account
                  </NavDropdown.Item>

                  <NavDropdown.Item
                    as={Link}
                    to="/contact-us"
                  >
                    Contact Us
                  </NavDropdown.Item>
                </>
              )}

            </NavDropdown>

          </Nav>

        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}