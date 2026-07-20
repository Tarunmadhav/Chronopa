import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, eachDayOfInterval } from 'date-fns';

export const CalendarView = () => {
  const { user } = useAuth();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<'month' | 'week' | 'day'>('month');

  // Fetch events for the current view period
  const { data: events = [], isLoading } = useQuery({
    queryKey: ['events', view, currentDate],
    queryFn: async () => {
      let startDate, endDate;

      if (view === 'day') {
        startDate = endDate = currentDate;
      } else if (view === 'week') {
        startDate = startOfWeek(currentDate, { weekStartsOn: 1 });
        endDate = endOfWeek(currentDate, { weekStartsOn: 1 });
      } else {
        // month view
        startDate = startOfMonth(currentDate);
        endDate = endOfMonth(currentDate);
      }

      const response = await fetch(
        `/api/events?from=${startDate.toISOString()}&to=${endDate.toISOString()}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('access_token')}`,
          },
        }
      );

      if (!response.ok) throw new Error('Failed to fetch events');
      return response.json();
    },
    enabled: !!user?.id,
  });

  const navigateToDate = (date: Date) => {
    setCurrentDate(date);
  };

  const handleViewChange = (newView: 'month' | 'week' | 'day') => {
    setView(newView);
  };

  if (isLoading) {
    return <div className="text-center py-12">Loading calendar...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => {
              const newDate = new Date(currentDate);
              if (view === 'day') newDate.setDate(newDate.getDate() - 1);
              else if (view === 'week') newDate.setDate(newDate.getDate() - 7);
              else newDate.setMonth(newDate.getMonth() - 1);
              setCurrentDate(newDate);
            }}
            className="p-2 rounded-hover"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M15 18l-6-6 6-6"></path>
            </svg>
          </button>
          <h2 className="text-lg font-semibold">{format(currentDate, view === 'day' ? 'PPPP' : view === 'week' ? "PPP '–' ppp" : 'PPPP')}</h2>
          <button
            onClick={() => {
              const newDate = new Date(currentDate);
              if (view === 'day') newDate.setDate(newDate.getDate() + 1);
              else if (view === 'week') newDate.setDate(newDate.getDate() + 7);
              else newDate.setMonth(newDate.getMonth() + 1);
              setCurrentDate(newDate);
            }}
            className="p-2 rounded-hover"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 18l6-6-6-6"></path>
            </svg>
          </button>
        </div>
        <div className="flex space-x-2">
          <button
            onClick={() => handleViewChange('day')}
            className={`px-3 py-2 rounded-md text-sm font-medium ${view === 'day' ? 'bg-primary-600 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
          >
            Day
          </button>
          <button
            onClick={() => handleViewChange('week')}
            className={`px-3 py-2 rounded-md text-sm font-medium ${view === 'week' ? 'bg-primary-600 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
          >
            Week
          </button>
          <button
            onClick={() => handleViewChange('month')}
            className={`px-3 py-2 rounded-md text-sm font-medium ${view === 'month' ? 'bg-primary-600 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
          >
            Month
          </button>
        </div>
      </div>

      {view === 'day' && (
        <div className="space-y-4">
          <div className="border-l-4 border-primary-500 pl-3">
            <p className="font-medium">{format(currentDate, 'EEEE, MMMM d')}</p>
          </div>
          <div className="space-y-2">
            {events
              .filter((e: any) => {
                const eventStart = new Date(e.startTime);
                return (
                  eventStart.toDateString() === currentDate.toDateString()
                );
              })
              .map((event: any) => (
                <div key={event.id} className="flex items-start space-x-3">
                  <div className="flex-shrink-0 mt-1">
                    <div className="h-2.5 w-2.5 rounded bg-primary-500"></div>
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
              ))}
          </div>
        </div>
      )}

      {view === 'week' && (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Time
                </th>
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                  <th
                    key={day}
                    scope="col"
                    className={`px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider ${
                      day === format(currentDate, 'ddd') ? 'font-semibold text-gray-900' : ''
                    }`}
                  >
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {/* Time slots from 6:00 AM to 10:00 PM */}
              {Array.from({ length: 16 }, (_, i) => i + 6).map((hour) => (
                <tr key={hour} className="hover:bg-gray-50">
                  <th scope="row" className="px-6 py-4 text-left text-sm font-medium text-gray-500">
                    {hour % 12 === 0 ? 12 : hour % 12}:{hour >= 12 ? '00 PM' : '00 AM'}
                  </th>
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((dayName, dayIndex) => {
                    const date = new Date(currentDate);
                    date.setDate(
                      date.getDate() -
                        date.getDay() +
                        (dayIndex === 0 ? 7 : dayIndex) // Adjust for Sunday as 0
                    );
                    const dayEvents = events.filter(
                      (e: any) =>
                        new Date(e.startTime).toDateString() === date.toDateString()
                    );

                    return (
                      <td key={dayIndex} className="px-6 py-4">
                        <div className="space-y-2">
                          {dayEvents.map((event: any) => (
                            <div
                              key={event.id}
                              className="px-2 py-1 rounded text-xs font-medium"
                              style={{
                                backgroundColor: event.color || '#3b82f6',
                                color: 'white',
                              }}
                            >
                              {event.title}
                            </div>
                          ))}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {view === 'month' && (
          <div>
            <div className="grid grid-cols-7 gap-2">
              {/* Days of week header */}
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                <div
                  key={day}
                  className="text-center text-xs font-medium text-gray-500 uppercase"
                >
                  {day}
                </div>
              ))}

              {/* Days of month */}
              {(() => {
                const start = startOfMonth(currentDate);
                const end = endOfMonth(currentDate);
                const days = eachDayOfInterval({ start, end });

                // Add padding days from previous month
                const startDayIndex = start.getDay(); // 0 = Sunday, 1 = Monday, etc.
                const daysInPrevMonth = getDaysInMonth(
                  subMonths(start, 1)
                );

                const calendarDays = [];

                // Previous month days
                for (let i = startDayIndex; i > 0; i--) {
                  const date = subDays(start, i);
                  calendarDays.push({
                    date,
                    isCurrentMonth: false,
                  });
                }

                // Current month days
                days.forEach((date) => {
                  calendarDays.push({
                    date,
                    isCurrentMonth: true,
                  });
                });

                // Next month days to fill the grid
                const remainingCells = 42 - calendarDays.length; // 6 rows * 7 cols
                for (let i = 1; i <= remainingCells; i++) {
                  const date = addDays(end, i);
                  calendarDays.push({
                    date,
                    isCurrentMonth: false,
                  });
                }

                return calendarDays;
              })().map(({ date, isCurrentMonth }) => {
                const dayEvents = events.filter(
                  (e: any) =>
                    new Date(e.startTime).toDateString() === date.toDateString()
                );

                return (
                  <div
                    key={date.toISOString()}
                    className={`min-h-[80px] border rounded ${
                      !isCurrentMonth ? 'opacity-50' : ''
                    } cursor-pointer hover:bg-gray-50`}
                    onClick={() => navigateToDate(date)}
                  >
                    <div className="flex justify-between items-start p-2">
                      <div className="text-left">
                        <p className="font-medium">{date.getDate()}</p>
                      </div>
                      <div className="space-x-1">
                        {dayEvents.slice(0, 3).map((event: any) => (
                              <div key={event.id} className="h-2 w-2 rounded" style={{
                                backgroundColor: event.color || '#3b82f6'
                              }} />
                        ))}
                        {dayEvents.length > 3 && (
                          <div className="h-2 w-2 rounded bg-gray-300" />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
    </div>
  );
};

// Helper functions for date manipulation
const getDaysInMonth = (date: Date) => {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
};

const subMonths = (date: Date, months: number) => {
  return new Date(date.getFullYear(), date.getMonth() - months, date.getDate());
};

const subDays = (date: Date, days: number) => {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - days);
};

const addDays = (date: Date, days: number) => {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
};