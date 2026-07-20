package com.chronopa.app

import android.app.Application
import com.chronopa.app.data.api.ApiService
import com.chronopa.app.data.repository.AuthRepository
import com.chronopa.app.data.repository.MainRepository
import com.chronopa.app.viewmodel.AuthViewModel
import com.chronopa.app.viewmodel.MainViewModel
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory

/**
 * Simple service locator for dependency injection
 * In a production app, you would use Hilt or Dagger
 */
object ServiceLocator {
    private var instance: ServiceLocator? = null
    private lateinit var application: Application
    private lateinit var retrofit: Retrofit
    private lateinit var apiService: ApiService
    private lateinit var authRepository: AuthRepository
    private lateinit var mainRepository: MainRepository

    fun init(app: Application) {
        if (instance == null) {
            synchronized(this) {
                if (instance == null) {
                    instance = ServiceLocator()
                    instance!!.application = app
                    instance!!.setupDependencies()
                }
            }
        }
    }

    private fun setupDependencies() {
        // Create Retrofit instance
        retrofit = Retrofit.Builder()
            .baseUrl("https://api.chronopa.example.com/") // Replace with actual base URL
            .addConverterFactory(GsonConverterFactory.create())
            .build()

        apiService = retrofit.create(ApiService::class.java)
        authRepository = AuthRepository(apiService, application)
        mainRepository = MainRepository(apiService, application)
    }

    fun getInstance(app: Application): ServiceLocator {
        if (instance == null) {
            init(app)
        }
        return instance!!
    }

    fun getAuthRepository(): AuthRepository = authRepository
    fun getMainRepository(): MainRepository = mainRepository

    fun getAuthViewModel(): AuthViewModel {
        return AuthViewModel(application, authRepository)
    }

    fun getMainViewModel(application: Application): MainViewModel {
        return MainViewModel(application)
    }
}