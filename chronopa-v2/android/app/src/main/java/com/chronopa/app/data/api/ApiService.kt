package com.chronopa.app.data.api

import com.chronopa.app.data.model.*
import retrofit2.Call
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.Headers
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

interface ApiService {

    // Authentication
    @POST("auth/signup")
    fun signUp(@Body request: SignUpRequest): Call<AuthResponse>

    @POST("auth/login")
    fun login(@Body request: LoginRequest): Call<AuthResponse>

    @POST("auth/verify-otp")
    fun verifyOtp(@Body request: VerifyOtpRequest): Call<VerifyOtpResponse>

    @POST("auth/totp/setup")
    fun setupTotp(@Header("Authorization") token: String): Call<TotpSetupResponse>

    @POST("auth/totp/verify")
    fun verifyTotp(@Header("Authorization") token: String, @Body request: VerifyTotpRequest): Call<AuthResponse>

    @POST("auth/refresh")
    fun refreshToken(@Body request: RefreshTokenRequest): Call<AuthResponse>

    @POST("auth/logout")
    fun logout(@Header("Authorization") token: String): Call<LogoutResponse>

    @GET("auth/profile")
    fun getProfile(@Header("Authorization") token: String): Call<User>

    // Events
    @GET("events")
    fun getEvents(
        @Header("Authorization") token: String,
        @Query("from") from: String?,
        @Query("to") to: String?
    ): Call<List<Event>>

    @POST("events")
    fun createEvent(
        @Header("Authorization") token: String,
        @Body event: Event
    ): Call<Event>

    @PATCH("events/{id}")
    fun updateEvent(
        @Header("Authorization") token: String,
        @Path("id") id: String,
        @Body event: Event
    ): Call<Event>

    @DELETE("events/{id}")
    fun deleteEvent(
        @Header("Authorization") token: String,
        @Path("id") id: String
    ): Call<Unit>

    @GET("events/search")
    fun searchEvents(
        @Header("Authorization") token: String,
        @Query("q") query: String
    ): Call<List<Event>>

    // Tasks
    @GET("tasks")
    fun getTasks(
        @Header("Authorization") token: String,
        @Query("filter") filter: String?
    ): Call<List<Task>>

    @POST("tasks")
    fun createTask(
        @Header("Authorization") token: String,
        @Body task: Task
    ): Call<Task>

    @PATCH("tasks/{id}")
    fun updateTask(
        @Header("Authorization") token: String,
        @Path("id") id: String,
        @Body task: Task
    ): Call<Task>

    @DELETE("tasks/{id}")
    fun deleteTask(
        @Header("Authorization") token: String,
        @Path("id") id: String
    ): Call<Unit>

    @GET("tasks/history")
    fun getTaskHistory(
        @Header("Authorization") token: String,
        @Query("page") page: Int = 0,
        @Query("limit") limit: Int = 20
    ): Call<List<Task>>

    @GET("tasks/streak")
    fun getTaskStreak(
        @Header("Authorization") token: String
    ): Call<StreakResponse>

    // Reminders
    @GET("reminders")
    fun getReminders(
        @Header("Authorization") token: String,
        @Query("event_id") eventId: String?,
        @Query("task_id") taskId: String?
    ): Call<List<Reminder>>

    @POST("reminders")
    fun createReminder(
        @Header("Authorization") token: String,
        @Body reminder: Reminder
    ): Call<Reminder>

    @PATCH("reminders/{id}")
    fun updateReminder(
        @Header("Authorization") token: String,
        @Path("id") id: String,
        @Body reminder: Reminder
    ): Call<Reminder>

    @DELETE("reminders/{id}")
    fun deleteReminder(
        @Header("Authorization") token: String,
        @Path("id") id: String
    ): Call<Unit>

    @POST("reminders/{id}/checkin")
    fun checkinReminder(
        @Header("Authorization") token: String,
        @Path("id") id: String,
        @Body request: CheckinRequest
    ): Call<CheckinResponse>

    // Personal Assistant
    @GET("pa/today-briefing")
    fun getTodayBriefing(
        @Header("Authorization") token: String
    ): Call<TodayBriefingResponse>

    @POST("pa/parse-time")
    fun parseTime(
        @Header("Authorization") token: String,
        @Body request: ParseTimeRequest
    ): Call<ParseTimeResponse>
}

// Request/Response classes
data class SignUpRequest(
    val email: String,
    val password: String
)

data class LoginRequest(
    val email: String,
    val password: String
)

data class VerifyOtpRequest(
    val email: String,
    val code: String,
    val purpose: String // "signup" or "2fa"
)

data class AuthResponse(
    val accessToken: String,
    val refreshToken: String,
    val user: User
)

data class TotpSetupResponse(
    val qrCode: String,
    val secret: String
)

data class VerifyTotpRequest(
    val code: String
)

data class RefreshTokenRequest(
    val refreshToken: String
)

data class LogoutResponse(
    val message: String
)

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

data class TodayBriefingResponse(
    val summary: String,
    val events: List<Event>,
    val tasks: List<Task>
)

data className = "data class ParseTimeRequest("
    val text: String
    val referenceDate: String // ISO format
    val timezone: String = "UTC"
)

data class ParseTimeResponse(
    val datetime: String // ISO format
)

// Database DAOs
import androidx.room.Dao
import androidx.room.Insert
import androidx.room.Query
import androidx.room.Delete
import androidx.room.Update

@Dao
interface UserDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(user: User)

    @Query("SELECT * FROM users WHERE id = :userId")
    suspend fun getUserById(userId: String): User?

    @Query("DELETE FROM users")
    suspend fun clearUsers()
}

@Dao
interface EventDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(event: Event)

    @Query("SELECT * FROM events WHERE user_id = :userId")
    suspend fun getEventsByUserId(userId: String): List<Event>

    @Query("DELETE FROM events WHERE id = :eventId")
    suspend fun deleteById(eventId: String)

    @Query("DELETE FROM events WHERE user_id = :userId")
    suspend fun clearEventsByUserId(userId: String)
}

@Dao
interface TaskDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(task: Task)

    @Query("SELECT * FROM tasks WHERE user_id = :userId")
    suspend fun getTasksByUserId(userId: String): List<Task>

    @Query("DELETE FROM tasks WHERE id = :taskId")
    suspend fun deleteById(taskId: String)

    @Query("DELETE FROM tasks WHERE user_id = :userId")
    suspend fun clearTasksByUserId(userId: String)
}

@Dao
interface ReminderDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(reminder: Reminder)

    @Query("SELECT * FROM reminders WHERE user_id = :userId")
    suspend fun getRemindersByUserId(userId: String): List<Reminder>

    @Query("DELETE FROM reminders WHERE id = :reminderId")
    suspend fun deleteById(reminderId: String)

    @Query("DELETE FROM reminders WHERE user_id = :userId")
    suspend fun clearRemindersByUserId(userId: String)
}

@Dao
interface AppDatabaseDao {
    @Query("SELECT * FROM users LIMIT 1")
    suspend fun getCurrentUser(): User?
}

// Database
import androidx.room.Database
import androidx.room.RoomDatabase

@Database(entities = [User::class, Event::class, Task::class, Reminder::class], version = 1)
abstract class AppDatabase : RoomDatabase() {
    abstract fun userDao(): UserDao
    abstract fun eventDao(): EventDao
    abstract fun taskDao(): TaskDao
    abstract fun reminderDao(): ReminderDao
}