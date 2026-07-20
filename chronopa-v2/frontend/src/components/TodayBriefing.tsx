import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { format, formatDistanceToNow } from 'date-fns';

export const TodayBriefing = () => {
  const { user } = useAuth();

  // Fetch today's briefing data
  const { data: briefing, isLoading, error } = useQuery({
    queryKey: ['today-briefing', user?.id],
    queryFn: async () => {
      const response = await fetch(`/api/pa/today-briefing`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('access_token')}`,
        },
      });

      if (!response.ok) throw new Error('Failed to fetch briefing');
      return response.json();
    },
    enabled: !!user?.id,
  });

  if (isLoading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block animate-spin rounded-full border-4 border-t-gray-300 border-b-blue-500"></div>
        <p className="mt-4 text-sm text-gray-500">Generating your daily briefing...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-red-500">Failed to load daily briefing</p>
        <button onClick={() => window.location.reload()} className="mt-4 px-4 py-2 bg-primary-600 text-white rounded hover:bg-primary-700">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold">Good Morning, {user?.name.split(' ')[0] || ''}!</h1>
        <p className="text-lg text-gray-600">{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
      </div>

      <div className="grid gap-6">
        {/* Schedule Overview */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">Today's Schedule</h2>

          {briefing.eventsToday?.length === 0 ? (
            <p className="text-center text-gray-500 py-8">No events scheduled for today</p>
          ) : (
            <div className="space-y-4">
              {briefing.eventsToday.map((event: any) => (
                <div key={event.id} className="border-l-4 border-primary-500 pl-3">
                  <div className="flex items-start space-x-3">
                    <div className="flex-shrink-0">
                      <div className="h-2.5 w-2.5 rounded bg-primary-500 mt-1"></div>
                    </div>
                    <div className="flex-1 space-y-1">
                      <p className="font-medium text-gray-900">{event.title}</p>
                      <p className="text-sm text-gray-500">
                        {format(new Date(event.startTime), 'h:mm a')} -
                        {format(new Date(event.endTime), 'h:mm a')}
                      </p>
                      {event.location && (
                        <p className="text-sm text-gray-400">
                          <span role="img" aria-label="location">📍</span>{' '}
                          {event.location}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tasks Overview */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">Today's Tasks</h2>

          {briefing.tasksToday?.length === 0 ? (
            <p className="text-center text-gray-500 py-8">No tasks due today</p>
          ) : (
            <div className="space-y-3">
              {briefing.tasksToday.map((task: any) => (
                <div key={task.id} className="flex items-start p-3 bg-gray-50 rounded">
                  <div className="flex-shrink-0">
                    <input
                      type="checkbox"
                      className="h-4 w-4 text-primary-600"
                    />
                  </div>
                  <div className="flex-1 ml-3 space-y-1">
                    <p className="font-medium">{task.title}</p>
                    {task.priority && (
                      <span className={`px-1 py-0.5 rounded text-xs ${getPriorityClass(
                        task.priority
                      )}`}>
                        {task.priority}
                      </span>
                    )}
                    {task.tags?.length && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {task.tags.map((tag: string) => (
                          <span key={tag} className="px-2 py-0.5 rounded text-xs bg-gray-200">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Reminders Overview */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">Today's Reminders</h2>

          {briefing.remindersToday?.length === 0 ? (
            <p className="text-center text-gray-500 py-8">No reminders for today</p>
          ) : (
            <div className="space-y-3">
              {briefing.remindersToday.map((reminder: any) => (
                <div key={reminder.id} className="p-3 bg-gray-50 rounded">
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <p className="font-medium">{reminder.title}</p>
                      <p className="text-sm text-gray-500">
                        {new Date(reminder.fireAt).toLocaleTimeString()} •
                        {new Date(reminder.fireAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      {reminder.source === 'event' && (
                        <span className="px-2 py-0.5 rounded text-xs bg-blue-100 text-blue-800">
                          Event
                        </span>
                      )}
                      {reminder.source === 'task' && (
                        <span className="px-2 py-0.5 rounded text-xs bg-green-100 text-green-800">
                          Task
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Productivity Insights */}
        {briefing.insights && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold mb-4">Insights & Suggestions</h2>
            <div className="space-y-4">
              {briefing.insights.map((insight: any, index: number) => (
                <div key={index} className="flex items-start space-x-3">
                  <div className="flex-shrink-0">
                    <div className="h-8 w-8 flex items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M9 12l2 2 4-4"></path>
                      </svg>
                    </div>
                  </div>
                  <div className="flex-1">
                    <p className="text-gray-900">{insight.message}</p>
                    {insight.action && (
                      <button
                        onClick={() => {
                          // Handle action (e.g., navigate to specific page)
                          console.log('Action:', insight.action);
                        }}
                        className="mt-2 inline-block px-3 py-1 bg-primary-600 text-white text-sm rounded hover:bg-primary-700"
                      >
                        {insight.actionLabel || 'Learn More'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          >
          <div className="text-center py-8">
            <p className="text-gray-500">Have a productive day!</p>
          </div>
        </div>
      </div>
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

const formatDate = (date: Date) => {
  return new Date(date).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
};

const formatTime = (date: Date) => {
  return new Date(date).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
};