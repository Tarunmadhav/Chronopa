import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Toggle } from '@headlessui/react';

export const Settings = () => {
  const { user, logout } = useAuth();
  const [twoFaEnabled, setTwoFaEnabled] = useState(false);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [pushNotifications, setPushNotifications] = useState(true);
  const [soundsEnabled, setSoundsEnabled] = useState(true);

  const handleLogout = async () => {
    logout();
  };

  return (
    <div className="space-y-6">
      {/* Account Settings */}
      <div className="border rounded-lg p-6">
        <h2 className="text-lg font-semibold mb-4">Account</h2>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Two-Factor Authentication</span>
            <Toggle
              checked={twoFaEnabled}
              onChange={setTwoFaEnabled}
              className="h-4 w-8"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Email Notifications</span>
            <Toggle
              checked={emailNotifications}
              onChange={setEmailNotifications}
              className="h-4 w-8"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Push Notifications</span>
            <Toggle
              checked={pushNotifications}
              onChange={setPushNotifications}
              className="h-4 w-8"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Sounds</span>
            <Toggle
              checked={soundsEnabled}
              onChange={setSoundsEnabled}
              className="h-4 w-8"
            />
          </div>
        </div>
      </div>

      {/* Privacy & Security */}
      <div className="border rounded-lg p-6">
        <h2 className="text-lg font-semibold mb-4">Privacy & Security</h2>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Data Export</span>
            <button
              onClick={() => alert('Data export feature coming soon!')}
              className="px-3 py-1 text-sm text-primary-600 hover:text-primary-800"
            >
              Export Data
            </button>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Data Deletion</span>
            <button
              onClick={() => {
                if (window.confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
                  // TODO: Implement actual account deletion
                  alert('Account deletion feature coming soon!');
                }
              }}
              className="px-3 py-1 text-sm text-red-600 hover:text-red-800"
            >
              Delete Account
            </button>
          </div>
        </div>
      </div>

      {/* Notifications */}
      <div className="border rounded-lg p-6">
        <h2 className="text-lg font-semibold mb-4">Notifications</h2>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Daily Briefing Time</span>
            <input
              type="time"
              defaultValue="07:00"
              className="ml-2 px-2 py-1 border border-gray-300 rounded-md"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Reminder Notification Time</span>
            <select className="ml-2 px-2 py-1 border border-gray-300 rounded-md">
              <option value="0">At time of event</option>
              <option value="5">5 minutes before</option>
              <option value="15">15 minutes before</option>
              <option value="30">30 minutes before</option>
              <option value="60">1 hour before</option>
            </select>
          </div>
        </div>
      </div>

      {/* About */}
      <div className="border rounded-lg p-6">
        <h2 className="text-lg font-semibold mb-4">About</h2>
        <div className="space-y-3">
          <p className="text-sm text-gray-600">
            ChronoPA v2 - Personal Assistant
          </p>
          <p className="text-sm text-gray-600">
            Version 2.0.0
          </p>
          <p className="text-sm text-gray-600">
            Built with React, TypeScript, and Node.js
          </p>
          <p className="text-sm text-gray-600">
            &copy; 2026 ChronoPA. All rights reserved.
          </p>
        </div>
      </div>

      {/* Sign Out */}
      <div className="border rounded-lg p-6 text-center">
        <button
          onClick={handleLogout}
          className="w-full px-4 py-2 bg-red-600 text-white font-medium rounded-md hover:bg-red-700 transition-colors"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
};