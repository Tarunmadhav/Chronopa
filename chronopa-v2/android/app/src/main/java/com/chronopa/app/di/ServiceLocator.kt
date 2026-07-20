package com.chronopa.app.di

import android.content.Context
import com.chronopa.app.data.api.ApiService
import com.chronopa.app.data.repository.AuthRepository
import com.chronopa.app.data.repository.MainRepository
import com.chronopa.app.data.model.DataModels.AppDatabase
import com.chronopa.app.data.repository.ReminderRepository
import com.chronopa.app.data.repository.TaskRepository
import com.chronopa.app.data.repository.EventRepository
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory

class ServiceLocator private constructor(private val context: Context) {
    companion object {
        @Volatile private var INSTANCE: ServiceLocator? = null

        fun getInstance(context: Context): ServiceLocator {
            return INSTANCE ?: synchronized(this) {
                val instance = ServiceLocator(context.getApplicationContext())
                INSTANCE = instance
                instance
            }
        }
    }

    private var apiService: ApiService? = null
    private var authRepository: AuthRepository? = null
    private var mainRepository: MainRepository? = null
    private var appDatabase: AppDatabase? = null
    private var taskRepository: TaskRepository? = null
    private var eventRepository: EventRepository? = null
    private var reminderRepository: ReminderRepository? = null

    init {
        setupDependencies()
    }

    private fun setupDependencies() {
        // Setup Retrofit
        val loggingInterceptor = HttpLoggingInterceptor().apply {
            level = HttpLoggingInterceptor.Level.BODY
        }
        val okHttpClient = OkHttpClient.Builder()
            .addInterceptor(loggingInterceptor)
            .build()

        val retrofit = Retrofit.Builder()
            .baseUrl("https://api.chronopa.com/") // Would come from resources/BuildConfig
            .client(okHttpClient)
            .addConverterFactory(GsonConverterFactory.create())
            .build()

        apiService = retrofit.create(ApiService::class.java)
        appDatabase =
            androidx.room.Room.databaseBuilder(
                context,
                AppDatabase::class.java,
                "chronopa-db"
            )
                .fallbackToDestructiveMigration()
                .build()

        // Repositories
        if (apiService != null && appDatabase != null) {
            authRepository = AuthRepository(apiService!!, context)
            taskRepository = TaskRepository(apiService!!, appDatabase!!, context)
            eventRepository = EventRepository(apiService!!, appDatabase!!, context)
            reminderRepository = ReminderRepository(apiService!!, appDatabase!!, context)
            mainRepository = MainRepository(
                taskRepository!!,
                eventRepository!!,
                reminderRepository!!,
                authRepository!!
            )
        }
    }

    fun getApiService(): ApiService {
        return apiService ?: throw IllegalStateException("API service not initialized")
    }

    fun getAuthRepository(): AuthRepository {
        return authRepository ?: throw IllegalStateException("Auth repository not initialized")
    }

    fun getMainRepository(): MainRepository {
        return mainRepository ?: throw IllegalStateException("Main repository not initialized")
    }

    fun getTaskRepository(): TaskRepository {
        return taskRepository ?: throw IllegalStateException("Task repository not initialized")
    }

    fun getEventRepository(): EventRepository {
        return eventRepository ?: throw IllegalStateException("Event repository not initialized")
    }

    fun getReminderRepository(): ReminderRepository {
        return reminderRepository ?: throw IllegalStateException("Reminder repository not initialized")
    }

    fun getAppDatabase(): AppDatabase {
        return appDatabase ?: throw IllegalStateException("Database not initialized")
    }
}