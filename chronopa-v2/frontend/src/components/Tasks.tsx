import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Trash2, Edit2, ChevronDown, Menu } from 'lucide-react';

export const Tasks = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<'all' | 'today' | 'overdue' | 'priority:high' | 'priority:medium' | 'priority:low'>('all');
  const [sortBy, setSortBy] = useState<'dueDate' | 'priority' | 'createdAt'>('dueDate');

  const { data: tasks = [], isLoading, error } = useQuery({
    queryKey: ['tasks', filter],
    queryFn: async () => {
      const response = await fetch(`/api/tasks?filter=${filter}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('access_token')}`,
        },
      });

      if (!response.ok) throw new Error('Failed to fetch tasks');
      return response.json();
    },
    enabled: !!user?.id,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/tasks/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('access_token')}`,
        },
      });

      if (!response.ok) throw new Error('Failed to delete task');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  const toggleComplete = async (id: string, completed: boolean) => {
    const response = await fetch(`/api/tasks/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${localStorage.getItem('access_token')}`,
      },
      body: JSON.stringify({ completed }),
    });

    if (!response.ok) throw new Error('Failed to update task');
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
  };

  if (isLoading) return <div className="text-center py-12">Loading tasks...</div>;
  if (error) return <div className="text-center py-12 text-red-500">Error loading tasks</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row items-center justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="text-xl font-semibold">Tasks</h1>
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-md text-sm font-medium ${filter === 'all' ? 'bg-primary-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              All
            </button>
            <button
              onClick={() => setFilter('today')}
              className={`px-3 py-1 rounded-md text-sm font-medium ${filter === 'today' ? 'bg-primary-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              Today
            </button>
            <button
              onClick={() => setFilter('overdue')}
              className={`px-3 py-1 rounded-md text-sm font-medium ${filter === 'overdue' ? 'bg-primary-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              Overdue
            </button>
            <button
              onClick={() => setFilter('priority:high')}
              className={`px-3 py-1 rounded-md text-sm font-medium ${filter === 'priority:high' ? 'bg-primary-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              High Priority
            </button>
            <button
              onClick={() => setFilter('priority:medium')}
              className={`px-3 py-1 rounded-md text-sm font-medium ${filter === 'priority:medium' ? 'bg-primary-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              Medium Priority
            </button>
            <button
              onClick={() => setFilter('priority:low')}
              className={`px-3 py-1 rounded-md text-sm font-medium ${filter === 'priority:low' ? 'bg-primary-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              Low Priority
            </button>
          </div>
        </div>
        <button
          onClick={() => navigate('/tasks/new')}
          className="flex items-center space-x-2 px-4 py-2 bg-primary-600 text-white font-medium rounded-md hover:bg-primary-700 transition-colors"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
          New Task
        </button>
      </div>

      {tasks.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500">No tasks found. Create your first task!</p>
        </div>
      ) : (
        <div className="space-y-4">
          {tasks.map((task: any) => (
            <div key={task.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start">
                <div className="flex items-center space-x-3">
                  <div className="flex-shrink-0">
                    <input
                      type="checkbox"
                      checked={task.completed}
                      onChange={(e) => toggleComplete(task.id, e.target.checked)}
                      className="h-4 w-4 text-primary-600"
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex justify-between items-baseline">
                      <h3 className={`
                        font-medium
                        ${task.completed ? 'line-through text-gray-500' : 'text-gray-900'}
                      `}>
                        {task.title}
                      </h3>
                      <div className="flex items-center space-x-2 text-xs">
                        <span className={`px-2 py-0.5 rounded text-xs ${getPriorityClass(
                          task.priority
                        )}`}>
                          {task.priority}
                        </span>
                        {task.dueDate && (
                          <span className="ml-2">
                            {isOverdue(task.dueDate) ? (
                              <span className="text-red-500">⚠️ Overdue</span>
                            ) : (
                              <span className="text-gray-500">
                                {formatDistanceToNow(new Date(task.dueDate))} left
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                    {task.description && (
                      <p className="text-sm text-gray-600 line-clamp-2">
                        {task.description}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => navigate(`/tasks/${task.id}/edit`)}
                    className="p-1 rounded-hover text-gray-400 hover:text-gray-600"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => deleteMutation.mutate(task.id)}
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
const getPriorityClass = (priority: string) => {
  switch (priority.toLowerCase()) {
    case 'high':
      return 'bg-red-100 text-red-800';
    case 'medium':
      return 'bg-yellow-100 text-yellow-800';
    case 'low':
      return 'bg-green-100 text-green-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
};

const isOverdue = (dueDate: string) => {
  return new Date(dueDate) < new Date() && !new Date(dueDate).toDateString().endsWith(new Date().toDateString());
};

import { formatDistanceToNow } from 'date-fns';