package com.chronopa.app.data.repository

import com.chronopa.app.data.model.DataModels.Event
import com.chronopa.app.data.model.DataModels.Reminder
import com.chronopa.app.data.model.DataModels.Task
import com.chronopa.app.data.model.Resource

class MainRepository(
    private val taskRepository: TaskRepository,
    private val eventRepository: EventRepository,
    private val reminderRepository: ReminderRepository,
    private val authRepository: AuthRepository
) {
    // Events
    fun getEvents(from: String? = null, to: String? = null): androidx.lifecycle.LiveData<Resource<List<Event>>> {
        return eventRepository.getEvents(from, to)
    }

    fun createEvent(event: Event): androidx.lifecycle.LiveData<Resource<Event>> {
        return eventRepository.createEvent(event)
    }

    fun updateEvent(event: Event): androidx.lifecycle.LiveData<Resource<Event>> {
        return eventRepository.updateEvent(event.id!!, event)
    }

    fun deleteEvent(eventId: String): androidx.lifecycle.LiveData<Resource<Boolean>> {
        return eventRepository.deleteEvent(eventId)
    }

    fun searchEvents(query: String): androidx.lifecycle.LiveData<Resource<List<Event>>> {
        return eventRepository.searchEvents(query)
    }

    // Tasks
    fun getTasks(filter: String? = null): androidx.lifecycle.LiveData<Resource<List<Task>>> {
        return taskRepository.getTasks(filter)
    }

    fun createTask(task: Task): androidx.lifecycle.LiveData<Resource<Task>> {
        return taskRepository.createTask(task)
    }

    fun updateTask(task: Task): androidx.lifecycle.LiveData<Resource<Task>> {
        return taskRepository.updateTask(task.id!!, task)
    }

    fun deleteTask(taskId: String): androidx.lifecycle.LiveData<Resource<Boolean>> {
        return taskRepository.deleteTask(taskId)
    }

    fun getTaskHistory(page: Int = 0, limit: Int = 20): androidx.lifecycle.LiveData<Resource<List<Task>>> {
        return taskRepository.getTaskHistory(page, limit)
    }

    fun getTaskStreak(): androidx.lifecycle.LiveData<Resource<com.chronopa.app.data.model.DataModels.StreakResponse>> {
        return taskRepository.getTaskStreak()
    }

    // Reminders
    fun getReminders(eventId: String? = null, taskId: String? = null): androidx.lifecycle.LiveData<Resource<List<Reminder>>> {
        return reminderRepository.getReminders(eventId, taskId)
    }

    fun createReminder(reminder: Reminder): androidx.lifecycle.LiveData<Resource<Reminder>> {
        return reminderRepository.createReminder(reminder)
    }

    fun updateReminder(reminder: Reminder): androidx.lifecycle.LiveData<Resource<Reminder>> {
        return reminderRepository.updateReminder(reminder.id!!, reminder)
    }

    fun deleteReminder(reminderId: String): androidx.lifecycle.LiveData<Resource<Boolean>> {
        return reminderRepository.deleteReminder(reminderId)
    }

    fun checkinReminder(reminderId: String, response: String, input: String? = null): androidx.lifecycle.LiveData<Resource<com.chronopa.app.data.model.DataModels.CheckinResponse>> {
        val request = com.chronopa.app.data.model.DataModels.CheckinRequest(response, input)
        return reminderRepository.checkinReminder(reminderId, request)
    }
}