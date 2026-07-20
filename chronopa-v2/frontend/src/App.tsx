import { Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

// Pages
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import CalendarView from './components/CalendarView';
import Tasks from './components/Tasks';
import Reminders from './components/Reminders';
import Profile from './components/Profile';
import Settings from './components/Settings';
import TodayBriefing from './components/TodayBriefing';

// Layouts
import MainLayout from './layouts/MainLayout';
import AuthLayout from './layouts/AuthLayout';

// Auth
import { useAuth } from './contexts/AuthContext';

function App() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();

  // Redirect to dashboard if already logged in when trying to access auth pages
  const requireAuth = () => {
    if (!user) {
      return <Navigate to="/login" replace />;
    }
    return null;
  };

  const requireGuest = () => {
    if (user) {
      return <Navigate to="/dashboard" replace />;
    }
    return null;
  };

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center space-y-4">
          <div className="h-8 w-8 animate-spin border-4 border-primary-500/50 border-t-primary-600 rounded-full"></div>
          <p className="text-sm text-gray-500">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Toast container */}
      <div className="fixed top-4 right-4 z-50 space-y-4" />

      {/* Routes */}
      <Routes>
        {/* Auth routes */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={requireGuest() ? <Login /> : null} />
          <Route path="/register" element={requireGuest() ? <Register /> : null} />
          <Route path="/verify-otp" element={requireGuest() ? <div>Verify OTP Page</div> : null} />
          <Route path="/totp/setup" element={requireGuest() ? <div>TOTP Setup</div> : null} />
          <Route path="/totp/verify" element={requireGuest() ? <div>TOTP Verify</div> : null} />
        </Route>

        {/* Protected routes */}
        <Route element={requireAuth() ? <MainLayout /> : <Navigate to="/login" replace />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/calendar" element={<CalendarView />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/reminders" element={<Reminders />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/today" element={<TodayBriefing />} />

          {/* API routes (for proxying or direct calls if needed) */}
          <Route path="/api/*" element={<div>API Proxy</div>} />

          {/* Fallback */}
          <Route path="*" element={<div className="p-8">404 - Page Not Found</div>} />
        </Route>
      </Routes>
    </>
  );
}

export default App;