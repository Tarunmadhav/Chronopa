package com.chronopa.app.data.model

import androidx.room.Entity
import androidx.room.PrimaryKey
import com.google.gson.annotations.SerializedName

@Entity(tableName = "users")
data class User(
    @PrimaryKey
    @SerializedName("id")
    val id: String = "",

    @SerializedName("email")
    val email: String = "",

    @SerializedName("name")
    val name: String = "",

    @SerializedName("created_at")
    val createdAt: String = ""
)

@Entity(tableName = "events")
data class Event(
    @PrimaryKey
    @SerializedName("id")
    val id: String = "",

    @SerializedName("user_id")
    val userId: String = "",

    @SerializedName("title")
    val title: String = "",

    @SerializedName("description")
    val description: String? = null,

    @SerializedName("start_time")
    val startTime: String = "",

    @SerializedName("end_time")
    val endTime: String = "",

    @SerializedName("all_day")
    val allDay: Boolean = false,

    @SerializedName("color")
    val color: String = "indigo",

    @SerializedName("location")
    val location: String? = null,

    @SerializedName("recurrence_rule")
    val recurrenceRule: String? = null,

    @SerializedName("created_at")
    val createdAt: String = "",

    @SerializedName("updated_at")
    val updatedAt: String = ""
)

@Entity(tableName = "tasks")
data class Task(
    @PrimaryKey
    @SerializedName("id")
    val id: String = "",

    @SerializedName("user_id")
    val userId: String = "",

    @SerializedName("title")
    val title: String = "",

    @SerializedName("description")
    val description: String? = null,

    @SerializedName("completed")
    val completed: Boolean = false,

    @SerializedName("priority")
    val priority: String = "medium", // high, medium, low

    @SerializedName("due_date")
    val dueDate: String? = null,

    @SerializedName("created_at")
    val createdAt: String = "",

    @SerializedName("updated_at")
    val updatedAt: String = ""
)

@Entity(tableName = "reminders")
data class Reminder(
    @PrimaryKey
    @SerializedName("id")
    val id: String = "",

    @SerializedName("user_id")
    val userId: String = "",

    @SerializedName("event_id")
    val eventId: String? = null,

    @SerializedName("task_id")
    val taskId: String? = null,

    @SerializedName("title")
    val title: String = "",

    @SerializedName("description")
    val description: String? = null,

    @SerializedName("fire_at")
    val fireAt: String = "",

    @SerializedName("status")
    val status: String = "pending", // pending, fired, completed, skipped

    @SerializedName("created_at")
    val createdAt: String = "",

    @SerializedName("updated_at")
    val updatedAt: String = ""
)