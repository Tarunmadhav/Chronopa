package com.chronopa.app.data.repository

import android.content.Context
import androidx.lifecycle.LiveData
import androidx.lifecycle.MutableLiveData
import com.chronopa.app.data.api.ApiService
import com.chronopa.app.data.model.DataModels.AppDatabase
import com.chronopa.app.data.model.DataModels.Event
import com.chronopa.app.data.model.Resource
import retrofit2.Call
import retrofit2.Callback
import retrofit2.Response
import java.util.concurrent.Executors

class EventRepository(
    private val apiService: ApiService,
    private val db: AppDatabase,
    private val context: Context
) {
    private val executor = Executors.newSingleThreadExecutor()

    // Events
    fun getEvents(from: String? = null, to: String? = null): LiveData<Resource<List<Event>>> {
        val result = MutableLiveData<Resource<List<Event>>>()
        result.value = Resource.Loading(null)

        executor.execute {
            // First check local database
            val localEvents = db.eventDao().getEventsByUserId("current_user_id") // Would get actual user ID
            if (localEvents.isNotEmpty()) {
                result.value = Resource.Success(localEvents)
            }

            // Then fetch from network
            val token = "dummy_token" // Would get from secure storage
            val call = apiService.getEvents(token, from, to)
            call.enqueue(object : Callback<List<Event>> {
                override fun onResponse(call: Call<List<Event>>, response: Response<List<Event>>) {
                    if (response.isSuccessful) {
                        response.body()?.let { events ->
                            // Save to local database
                            executor.execute {
                                events.forEach { event ->
                                    db.eventDao().insert(event)
                                }
                            }
                            result.value = Resource.Success(events)
                        } ?: run {
                            result.value = Resource.Error("Invalid response", null)
                        }
                    } else {
                        // If we had local data, return it with a warning
                        if (localEvents.isNotEmpty()) {
                            result.value = Resource.Success(localEvents)
                        } else {
                            result.value = Resource.Error("Failed to fetch events: ${response.code()}", null)
                        }
                    }
                }

                override fun onFailure(call: Call<List<Event>>, t: Throwable) {
                    // Return local data if available
                    if (localEvents.isNotEmpty()) {
                        result.value = Resource.Success(localEvents)
                    } else {
                        result.value = Resource.Error("Network error: ${t.localizedMessage}", null)
                    }
                }
            })
        }
        return result
    }

    fun createEvent(event: Event): LiveData<Resource<Event>> {
        val result = MutableLiveData<Resource<Event>>()
        result.value = Resource.Loading(null)

        executor.execute {
            val token = "dummy_token" // Would get from secure storage
            val call = apiService.createEvent(token, event)
            call.enqueue(object : Callback<Event> {
                override fun onResponse(call: Call<Event>, response: Response<Event>) {
                    if (response.isSuccessful) {
                        response.body()?.let { createdEvent ->
                            // Save to local database
                            executor.execute {
                                db.eventDao().insert(createdEvent)
                            }
                            result.value = Resource.Success(createdEvent)
                        } ?: run {
                            result.value = Resource.Error("Invalid response", null)
                        }
                    } else {
                        result.value = Resource.Error("Failed to create event: ${response.code()}", null)
                    }
                }

                override fun onFailure(call: Call<Event>, t: Throwable) {
                    result.value = Resource.Error("Network error: ${t.localizedMessage}", null)
                }
            })
        }
        return result
    }

    fun updateEvent(eventId: String, event: Event): LiveData<Resource<Event>> {
        val result = MutableLiveData<Resource<Event>>()
        result.value = Resource.Loading(null)

        executor.execute {
            val token = "dummy_token" // Would get from secure storage
            val call = apiService.updateEvent(token, eventId, event)
            call.enqueue(object : Callback<Event> {
                override fun onResponse(call: Call<Event>, response: Response<Event>) {
                    if (response.isSuccessful) {
                        response.body()?.let { updatedEvent ->
                            // Update local database
                            executor.execute {
                                db.eventDao().insert(updatedEvent) // Using REPLACE strategy
                            }
                            result.value = Resource.Success(updatedEvent)
                        } ?: run {
                            result.value = Resource.Error("Invalid response", null)
                        }
                    } else {
                        result.value = Resource.Error("Failed to update event: ${response.code()}", null)
                    }
                }

                override fun onFailure(call: Call<Event>, t: Throwable) {
                    result.value = Resource.Error("Network error: ${t.localizedMessage}", null)
                }
            })
        }
        return result
    }

    fun deleteEvent(eventId: String): LiveData<Resource<Boolean>> {
        val result = MutableLiveData<Resource<Boolean>>()
        result.value = Resource.Loading(null)

        executor.execute {
            val token = "dummy_token" // Would get from secure storage
            val call = apiService.deleteEvent(token, eventId)
            call.enqueue(object : Callback<Void> {
                override fun onResponse(call: Call<Void>, response: Response<Void>) {
                    if (response.isSuccessful) {
                        // Delete from local database
                        executor.execute {
                            db.eventDao().deleteById(eventId) // Need to add this method to DAO
                        }
                        result.value = Resource.Success(true)
                    } else {
                        result.value = Resource.Error("Failed to delete event: ${response.code()}", null)
                    }
                }

                override fun onFailure(call: Call<Void>, t: Throwable) {
                    result.value = Resource.Error("Network error: ${t.localizedMessage}", null)
                }
            })
        }
        return result
    }

    fun searchEvents(query: String): LiveData<Resource<List<Event>>> {
        val result = MutableLiveData<Resource<List<Event>>>()
        result.value = Resource.Loading(null)

        executor.execute {
            val token = "dummy_token" // Would get from secure storage
            val call = apiService.searchEvents(token, query)
            call.enqueue(object : Callback<List<Event>> {
                override fun onResponse(call: Call<List<Event>>, response: Response<List<Event>>) {
                    if (response.isSuccessful) {
                        response.body()?.let { events ->
                            // Save to local database
                            executor.execute {
                                events.forEach { event ->
                                    db.eventDao().insert(event)
                                }
                            }
                            result.value = Resource.Success(events)
                        } ?: run {
                            result.value = Resource.Error("Invalid response", null)
                        }
                    } else {
                        result.value = Resource.Error("Failed to search events: ${response.code()}", null)
                    }
                }

                override fun onFailure(call: Call<List<Event>>, t: Throwable) {
                    result.value = Resource.Error("Network error: ${t.localizedMessage}", null)
                }
            })
        }
        return result
    }
}

// Similar implementations for TaskRepository and ReminderRepository
class TaskRepository(
    private val apiService: ApiService,
    private val db: AppDatabase,
    private val context: Context
) {
    private val executor = Executors.newSingleThreadExecutor()

    // Tasks
    fun getTasks(filter: String? = null): LiveData<Resource<List<Task>>> {
        val result = MutableLiveData<Resource<List<Task>>>()
        result.value = Resource.Loading(null)

        executor.execute {
            // First check local database
            val localTasks = db.taskDao().getTasksByUserId("current_user_id") // Would get actual user ID
            if (localTasks.isNotEmpty()) {
                result.value = Resource.Success(localTasks)
            }

            // Then fetch from network
            val token = "dummy_token" // Would get from secure storage
            val call = apiService.getTasks(token, filter)
            call.enqueue(object : Callback<List<Task>> {
                override fun onResponse(call: Call<List<Task>>, response: Response<List<Task>>) {
                    if (response.isSuccessful) {
                        response.body()?.let { tasks ->
                            // Save to local database
                            executor.execute {
                                tasks.forEach { task ->
                                    db.taskDao().insert(task)
                                }
                            }
                            result.value = Resource.Success(tasks)
                        } ?: run {
                            result.value = Resource.Error("Invalid response", null)
                        }
                    } else {
                        // If we had local data, return it with a warning
                        if (localTasks.isNotEmpty()) {
                            result.value = Resource.Success(localTasks)
                        } else {
                            result.value = Resource.Error("Failed to fetch tasks: ${response.code()}", null)
                        }
                    }
                }

                override fun onFailure(call: Call<List<Task>>, t: Throwable) {
                    // Return local data if available
                    if (localTasks.isNotEmpty()) {
                        result.value = Resource.Success(localTasks)
                    } else {
                        result.value = Resource.Error("Network error: ${t.localizedMessage}", null)
                    }
                }
            })
        }
        return result
    }

    fun createTask(task: Task): LiveData<Resource<Task>> {
        val result = MutableLiveData<Resource<Task>>()
        result.value = Resource.Loading(null)

        executor.execute {
            val token = "dummy_token" // Would get from secure storage
            val call = apiService.createTask(token, task)
            call.enqueue(object : Callback<Task> {
                override fun onResponse(call: Call<Task>, response: Response<Task>) {
                    if (response.isSuccessful) {
                        response.body()?.let { createdTask ->
                            // Save to local database
                            executor.execute {
                                db.taskDao().insert(createdTask)
                            }
                            result.value = Resource.Success(createdTask)
                        } ?: run {
                            result.value = Resource.Error("Invalid response", null)
                        }
                    } else {
                        result.value = Resource.Error("Failed to create task: ${response.code()}", null)
                    }
                }

                override fun onFailure(call: Call<Task>, t: Throwable) {
                    result.value = Resource.Error("Network error: ${t.localizedMessage}", null)
                }
            })
        }
        return result
    }

    fun updateTask(taskId: String, task: Task): LiveData<Resource<Task>> {
        val result = MutableLiveData<Resource<Task>>()
        result.value = Resource.Loading(null)

        executor.execute {
            val token = "dummy_token" // Would get from secure storage
            val call = apiService.updateTask(token, taskId, task)
            call.enqueue(object : Callback<Task> {
                override fun onResponse(call: Call<Task>, response: Response<Task>) {
                    if (response.isSuccessful) {
                        response.body()?.let { updatedTask ->
                            // Update local database
                            executor.execute {
                                db.taskDao().insert(updatedTask) // Using REPLACE strategy
                            }
                            result.value = Resource.Success(updatedTask)
                        } ?: run {
                            result.value = Resource.Error("Invalid response", null)
                        }
                    } else {
                        result.value = Resource.Error("Failed to update task: ${response.code()}", null)
                    }
                }

                override fun onFailure(call: Call<Task>, t: Throwable) {
                    result.value = Resource.Error("Network error: ${t.localizedMessage}", null)
                }
            })
        }
        return result
    }

    fun deleteTask(taskId: String): LiveData<Resource<Boolean>> {
        val result = MutableLiveData<Resource<Boolean>>()
        result.value = Resource.Loading(null)

        executor.execute {
            val token = "dummy_token" // Would get from secure storage
            val call = apiService.deleteTask(token, taskId)
            call.enqueue(object : Callback<Void> {
                override fun onResponse(call: Call<Void>, response: Response<Void>) {
                    if (response.isSuccessful) {
                        // Delete from local database
                        executor.execute {
                            db.taskDao().deleteById(taskId) // Need to add this method to DAO
                        }
                        result.value = Resource.Success(true)
                    } else {
                        result.value = Resource.Error("Failed to delete task: ${response.code()}", null)
                    }
                }

                override fun onFailure(call: Call<Void>, t: Throwable) {
                    result.value = Resource.Error("Network error: ${t.localizedMessage}", null)
                }
            })
        }
        return result
    }

    fun getTaskHistory(page: Int = 0, limit: Int = 20): LiveData<Resource<List<Task>>> {
        val result = MutableLiveData<Resource<List<Task>>>()
        result.value = Resource.Loading(null)

        executor.execute {
            val token = "dummy_token" // Would get from secure storage
            val call = apiService.getTaskHistory(token, page, limit)
            call.enqueue(object : Callback<List<Task>> {
                override fun onResponse(call: Call<List<Task>>, response: Response<List<Task>>) {
                    if (response.isSuccessful) {
                        response.body()?.let { tasks ->
                            // Save to local database
                            executor.execute {
                                tasks.forEach { task ->
                                    db.taskDao().insert(task)
                                }
                            }
                            result.value = Resource.Success(tasks)
                        } ?: run {
                            result.value = Resource.Error("Invalid response", null)
                        }
                    } else {
                        result.value = Resource.Error("Failed to fetch task history: ${response.code()}", null)
                    }
                }

                override fun onFailure(call: Call<List<Task>>, t: Throwable) {
                    result.value = Resource.Error("Network error: ${t.localizedMessage}", null)
                }
            })
        }
        return result
    }

    fun getTaskStreak(): LiveData<Resource<StreakResponse>> {
        val result = MutableLiveData<Resource<StreakResponse>>()
        result.value = Resource.Loading(null)

        executor.execute {
            val token = "dummy_token" // Would get from secure storage
            val call = apiService.getTaskStreak(token)
            call.enqueue(object : Callback<StreakResponse> {
                override fun onResponse(call: Call<StreakResponse>, response: Response<StreakResponse>) {
                    if (response.isSuccessful) {
                        response.body()?.let { streakResponse ->
                            result.value = Resource.Success(streakResponse)
                        } ?: run {
                            result.value = Resource.Error("Invalid response", null)
                        }
                    } else {
                        result.value = Resource.Error("Failed to fetch task streak: ${response.code()}", null)
                    }
                }

                override fun onFailure(call: Call<StreakResponse>, t: Throwable) {
                    result.value = Resource.Error("Network error: ${t.localizedMessage}", null)
                }
            })
        }
        return result
    }
}

class ReminderRepository(
    private val apiService: ApiService,
    private val db: AppDatabase,
    private val context: Context
) {
    private val executor = Executors.newSingleThreadExecutor()

    // Reminders
    fun getReminders(eventId: String? = null, taskId: String? = null): LiveData<Resource<List<Reminder>>> {
        val result = MutableLiveData<Resource<List<Reminder>>>()
        result.value = Resource.Loading(null)

        executor.execute {
            // First check local database
            val localReminders = db.reminderDao().getRemindersByUserId("current_user_id") // Would get actual user ID
            if (localReminders.isNotEmpty()) {
                result.value = Resource.Success(localReminders)
            }

            // Then fetch from network
            val token = "dummy_token" // Would get from secure storage
            val call = apiService.getReminders(token, eventId, taskId)
            call.enqueue(object : Callback<List<Reminder>> {
                override fun onResponse(call: Call<List<Reminder>>, response: Response<List<Reminder>>) {
                    if (response.isSuccessful) {
                        response.body()?.let { reminders ->
                            // Save to local database
                            executor.execute {
                                reminders.forEach { reminder ->
                                    db.reminderDao().insert(reminder)
                                }
                            }
                            result.value = Resource.Success(reminders)
                        } ?: run {
                            result.value = Resource.Error("Invalid response", null)
                        }
                    } else {
                        // If we had local data, return it with a warning
                        if (localReminders.isNotEmpty()) {
                            result.value = Resource.Success(localReminders)
                        } else {
                            result.value = Resource.Error("Failed to fetch reminders: ${response.code()}", null)
                        }
                    }
                }

                override fun onFailure(call: Call<List<Reminder>>, t: Throwable) {
                    // Return local data if available
                    if (localReminders.isNotEmpty()) {
                        result.value = Resource.Success(localReminders)
                    } else {
                        result.value = Resource.Error("Network error: ${t.localizedMessage}", null)
                    }
                }
            })
        }
        return result
    }

    fun createReminder(reminder: Reminder): LiveData<Resource<Reminder>> {
        val result = MutableLiveData<Resource<Reminder>>()
        result.value = Resource.Loading(null)

        executor.execute {
            val token = "dummy_token" // Would get from secure storage
            val call = apiService.createReminder(token, reminder)
            call.enqueue(object : Callback<Reminder> {
                override fun onResponse(call: Call<Reminder>, response: Response<Reminder>) {
                    if (response.isSuccessful) {
                        response.body()?.let { createdReminder ->
                            // Save to local database
                            executor.execute {
                                db.reminderDao().insert(createdReminder)
                            }
                            result.value = Resource.Success(createdReminder)
                        } ?: run {
                            result.value = Resource.Error("Invalid response", null)
                        }
                    } else {
                        result.value = Resource.Error("Failed to create reminder: ${response.code()}", null)
                    }
                }

                override fun onFailure(call: Call<Reminder>, t: Throwable) {
                    result.value = Resource.Error("Network error: ${t.localizedMessage}", null)
                }
            })
        }
        return result
    }

    fun updateReminder(reminderId: String, reminder: Reminder): LiveData<Resource<Reminder>> {
        val result = MutableLiveData<Resource<Reminder>>()
        result.value = Resource.Loading(null)

        executor.execute {
            val token = "dummy_token" // Would get from secure storage
            val call = apiService.updateReminder(token, reminderId, reminder)
            call.enqueue(object : Callback<Reminder> {
                override fun onResponse(call: Call<Reminder>, response: Response<Reminder>) {
                    if (response.isSuccessful) {
                        response.body()?.let { updatedReminder ->
                            // Update local database
                            executor.execute {
                                db.reminderDao().insert(updatedReminder) // Using REPLACE strategy
                            }
                            result.value = Resource.Success(updatedReminder)
                        } ?: run {
                            result.value = Resource.Error("Invalid response", null)
                        }
                    } else {
                        result.value = Resource.Error("Failed to update reminder: ${response.code()}", null)
                    }
                }

                override fun onFailure(call: Call<Reminder>, t: Throwable) {
                    result.value = Resource.Error("Network error: ${t.localizedMessage}", null)
                }
            })
        }
        return result
    }

    fun deleteReminder(reminderId: String): LiveData<Resource<Boolean>> {
        val result = MutableLiveData<Resource<Boolean>>()
        result.value = Resource.Loading(null)

        executor.execute {
            val token = "dummy_token" // Would get from secure storage
            val call = apiService.deleteReminder(token, reminderId)
            call.enqueue(object : Callback<Void> {
                override fun onResponse(call: Call<Void>, response: Response<Void>) {
                    if (response.isSuccessful) {
                        // Delete from local database
                        executor.execute {
                            db.reminderDao().deleteById(reminderId) // Need to add this method to DAO
                        }
                        result.value = Resource.Success(true)
                    } else {
                        result.value = Resource.Error("Failed to delete reminder: ${response.code()}", null)
                    }
                }

                override fun onFailure(call: Call<Void>, t: Throwable) {
                    result.value = Resource.Error("Network error: ${t.localizedMessage}", null)
                }
            })
        }
        return result
    }

    fun checkinReminder(reminderId: String, request: CheckinRequest): LiveData<Resource<CheckinResponse>> {
        val result = MutableLiveData<Resource<CheckinResponse>>()
        result.value = Resource.Loading(null)

        executor.execute {
            val token = "dummy_token" // Would get from secure storage
            val call = apiService.checkinReminder(token, reminderId, request)
            call.enqueue(object : Callback<CheckinResponse> {
                override fun onResponse(call: Call<CheckinResponse>, response: Response<CheckinResponse>) {
                    if (response.isSuccessful) {
                        response.body()?.let { checkinResponse ->
                            result.value = Resource.Success(checkinResponse)
                        } ?: run {
                            result.value = Resource.Error("Invalid response", null)
                        }
                    } else {
                        result.value = Resource.Error("Failed to checkin reminder: ${response.code()}", null)
                    }
                }

                override fun onFailure(call: Call<CheckinResponse>, t: Throwable) {
                    result.value = Resource.Error("Network error: ${t.localizedMessage}", null)
                }
            })
        }
        return result
    }
}

// Data classes needed for responses
data class StreakResponse(
    val currentStreak: Int,
    val longestStreak: Int,
    val calendarData: List<CalendarDay>
)

data class CalendarDay(
    val date: String,
    val completed: Boolean
)

data class CheckinRequest(
    val response: String, // "done", "snooze", "skip"
    val input: String? = null // for snooze
)

data class CheckinResponse(
    val nextFireAt: String?
)