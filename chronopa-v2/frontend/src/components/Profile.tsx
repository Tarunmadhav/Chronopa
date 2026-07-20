import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Edit2, Trash2, CheckCircle2, Loader, Bell, Clock, Calendar, User, Settings } from 'lucide-react';

export const Profile = () => {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(user?.name || '');
  const [editedEmail, setEditedEmail] = useState(user?.email || '');

  const { data: userData = user, isLoading, error } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const response = await fetch('/api/auth/profile', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('access_token')}`,
        },
      });

      if (!response.ok) throw new Error('Failed to fetch profile');
      return response.json();
    },
    enabled: !!user?.id,
  });

  const updateProfile = async () => {
    const response = await fetch('/api/auth/profile', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${localStorage.getItem('access_token')}`,
      },
      body: JSON.stringify({ name: editedName, email: editedEmail }),
    });

    if (!response.ok) throw new Error('Failed to update profile');

    // Update local storage/user context
    const updatedUser = { ...userData, name: editedName, email: editedEmail };
    localStorage.setItem('user', JSON.stringify(updatedUser));
    setIsEditing(false);
    queryClient.invalidateQueries({ queryKey: ['profile'] });
  };

  if (isLoading) return <div className="text-center py-12">Loading profile...</div>;
  if (error) return <div className="text-center py-12 text-red-500">Error loading profile</div>;

  return (
    <div className="space-y-6">
      <div className="border rounded-lg p-6">
        <div className="flex flex-col items-center text-center space-y-4">
          <div className="h-16 w-16 bg-primary-600 text-white flex items-center justify-center rounded-full">
            {userData?.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <h2 className="text-xl font-semibold">{userData?.name || 'User'}</h2>
          <p className="text-gray-600">{userData?.email || ''}</p>
          <div className="space-x-3">
            <button
              onClick={() => setIsEditing(true)}
              className="px-4 py-2 bg-primary-600 text-white font-medium rounded-md hover:bg-primary-700 transition-colors"
            >
              Edit Profile
            </button>
            <button
              onClick={logout}
              className="px-4 py-2 bg-gray-200 text-gray-800 font-medium rounded-md hover:bg-gray-300 transition-colors"
            >
              Log Out
            </button>
          </div>
        </div>
      </div>

      {isEditing && (
        <div className="border rounded-lg p-6">
          <h2 className="text-lg font-semibold mb-4">Edit Profile</h2>
          <form onSubmit={(e) => {
            e.preventDefault();
            updateProfile();
          }} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Name</label>
              <input
                value={editedName}
                onChange={(e) => setEditedName(e.target.value)}
                type="text"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Email</label>
              <input
                value={editedEmail}
                onChange={(e) => setEditedEmail(e.target.value)}
                type="email"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-md"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 bg-primary-600 text-white font-medium rounded-md hover:bg-primary-700 transition-colors">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};