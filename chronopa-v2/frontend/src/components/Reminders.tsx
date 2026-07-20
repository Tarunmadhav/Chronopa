import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Trash2, Edit2, Bell, Loader, Clock, Calendar } from 'lucide-react';

export const Reminders = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<'all' | 'event' | 'task'>('all');

  const { data: reminders = [], isLoading, error } = useQuery({
    queryKey: ['reminders', filter],
    queryFn: async () => {
      let url = '/api/reminders';
      if (filter === 'event') {
        url += '?event_id=someEventId'; // In a real app, this would come from state/context
      } else if (filter === 'task') {
        url += '?task_id=someTaskId'; // In a real app, this would come from state/context
      }

      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('access_token')}`,
        },
      });

      if (!response.ok) throw new Error('Failed to fetch reminders');
      return response.json();
    },
    enabled: !!user?.id,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/reminders/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('access_token')}`,
        },
      });

      if (!response.ok) throw new Error('Failed to delete reminder');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
    },
  });

  const markAsDone = async (id: string) => {
    const response = await fetch(`/api/reminders/${id}/checkin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${localStorage.getItem('access_token')}`,
      },
      body: JSON.stringify({ response: 'done' }),
    });

    if (!response.ok) throw new Error('Failed to mark reminder as done');
    await queryClient.invalidateQueries({ queryKey: ['reminders'] });
  };

  if (isLoading) return <div className="text-center py-12">Loading reminders...</div>;
  if (error) return <div className="text-center py-12 text-red-500">Error loading reminders</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row items-center justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="text-xl font-semibold">Reminders</h1>
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-md text-sm font-medium ${filter === 'all' ? 'bg-primary-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              All
            </button>
            <button
              onClick={() => setFilter('event')}
              className={`px-3 py-1 rounded-md text-sm font-medium ${filter === 'event' ? 'bg-primary-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              Event Reminders
            </button>
            <button
              onClick={() => setFilter('task')}
              className={`px-3 py-1 rounded-md text-sm font-medium ${filter === 'task' ? 'bg-primary-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              Task Reminders
            </button>
          </div>
        </div>
        <button
          onClick={() => navigate('/reminders/new')}
          className="flex items-center space-x-2 px-4 py-2 bg-primary-600 text-white font-medium rounded-md hover:bg-primary-700 transition-colors"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
          New Reminder
        </button>
      </div>

      {reminders.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500">No reminders found. Create your first reminder!</p>
        </div>
      ) : (
        <div className="space-y-4">
          {reminders.map((reminder: any) => (
            <div key={reminder.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0">
                  <div className="h-8 w-8 flex items-center justify-center rounded-lg bg-primary-100 text-primary-600">
                    <Bell className="h-4 w-4" />
                  </div>
                </div>
                <div className="flex-1 space-y-2">
                  <div className="flex justify-between items-start">
                    <h3 className="font-medium">{reminder.title || 'Reminder'}</h3>
                    <span className={`px-2 py-0.5 rounded text-xs ${getStatusClass(
                      reminder.status
                    )}`}>
                      {reminder.status}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600">{reminder.description || ''}</p>
                  <div className="flex items-center space-x-3 text-sm text-gray-500">
                    <div className="flex items-center space-x-1">
                      <Clock className="h-3 w-3" />
                      <span>{new Date(reminder.fireAt).toLocaleTimeString()}</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <Calendar className="h-3 w-3" />
                      <span>{new Date(reminder.fireAt).toLocaleDateString()}</span>
                    </div>
                    {reminder.snoozedUntil && (
                      <div className="flex items-center space-x-1">
                        <Clock className="h-3 w-3 text-orange-500" />
                        <span className="text-xs text-orange-600">
                          Snoozed until {new Date(reminder.snoozedUntil).toLocaleTimeString()}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center space-x-2 mt-3">
                  {!reminder.completed && (
                    <button
                      onClick={() => markAsDone(reminder.id)}
                      className="px-3 py-1 rounded-md text-sm font-medium bg-green-600 text-white hover:bg-green-700"
                    >
                      Mark as Done
                    </button>
                  )}
                  <button
                    onClick={() => navigate(`/reminders/${reminder.id}/edit`)}
                    className="p-1 rounded-hover text-gray-400 hover:text-gray-600"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => deleteMutation.mutate(reminder.id)}
                    className="p-1 rounded-hover text-gray-400 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// Helper functions
const getStatusClass = (status: string) => {
  switch (status.toLowerCase()) {
    case 'pending':
      return 'bg-yellow-100 text-yellow-800';
    case 'fired':
      return 'bg-orange-100 text-orange-800';
    case 'completed':
      return 'bg-green-100 text-green-800';
    case 'skipped':
      return 'bg-gray-100 text-gray-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
};