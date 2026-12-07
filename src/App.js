
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

import Settings from './pages/Settings';
import MyAccount from './pages/MyAccount';
import ContactUs from './pages/ContactUs';
import FinancialSummary from './pages/FinancialSummary';
import LandingPage from './pages/LandingPage';
import CreateAccount from './pages/CreateAccount';
import ForgotPassword from './pages/ForgotPassword';
import AccountsPage from './pages/Accounts';
import BudgetPage from './pages/Budget';
import Dashboard from './pages/Dashboard';
import Account from './pages/Account';
import AIChat from './pages/AIChat';

import {
  BrowserRouter,
  Routes,
  Route,
} from 'react-router-dom';

import './theme.css';
import './App.css';

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>

            {/* Public routes */}
            <Route
              path="/"
              element={<LandingPage />}
            />

            <Route
              path="/create-account"
              element={<CreateAccount />}
            />

            <Route
              path="/forgot-password"
              element={<ForgotPassword />}
            />

            <Route
              path="/contact-us"
              element={<ContactUs />}
            />

            {/* Protected routes */}
            <Route element={<ProtectedRoute />}>

              <Route
                path="/dashboard"
                element={<Dashboard />}
              />

              <Route
                path="/accounts"
                element={<AccountsPage />}
              />

              <Route
                path="/account/:accountId"
                element={<Account />}
              />

              <Route
                path="/financial-summary"
                element={<FinancialSummary />}
              />

              <Route
                path="/budget"
                element={<BudgetPage />}
              />

              <Route
                path="/ai-chat"
                element={null}
              />

              <Route
                path="/my-account"
                element={<MyAccount />}
              />

              <Route
                path="/settings"
                element={<Settings />}
              />

            </Route>

          </Routes>
          <AIChat />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;