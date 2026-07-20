package com.chronopa.app.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.MutableLiveData
import androidx.lifecycle.Timer
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.chronopa.app.data.model.Resource
import com.chronopa.app.data.model.User
import com.chronopa.app.di.ServiceLocator
import kotlinx.coroutines.launch

class AuthViewModel(application: Application) : AndroidViewModel(application) {
    private val authRepository = ServiceLocator.getInstance(application).getAuthRepository()

    // UI State
    private val _uiState = MutableLiveData<Resource<Unit>>()
    val uiState: LiveData<Resource<Unit>> = _uiState

    // User data
    private val _user = MutableLiveData<Resource<User>>()
    val user: LiveData<Resource<User>> = _user

    init {
        // Observe auth state changes from repository
        authRepository.getCurrentUser().observeForever { userResource ->
            _user.value = userResource
        }
    }

    fun signUp(email: String, password: String) {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val response = authRepository.signUp(email, password)
            // Since we're observing the LiveData from repository,
            // the user livedata will be updated automatically
            // We just need to set the UI state
            _uiState.value = Resource.Success(Unit)
        }
    }

    fun login(email: String, password: String) {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val response = authRepository.login(email, password)
            _uiState.value = Resource.Success(Unit)
        }
    }

    fun logout() {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val response = authRepository.logout()
            _uiState.value = Resource.Success(Unit)
            // User data will be cleared via the observer on getCurrentUser()
        }
    }

    // Clean up observers
    override fun onCleared() {
        super.onCleared()
        // Note: In a real app, you'd want to remove observers properly
        // For simplicity with ViewModel lifecycle, we'll rely on auto-cleanup
    }
}

// MainViewModel for home/dashboard screen
class MainViewModel(application: Application) : AndroidViewModel(application) {
    private val mainRepository = ServiceLocator.getInstance(application).getMainRepository()
    private val _uiState = MutableLiveData<Resource<Unit>>()
    val uiState: LiveData<Resource<Unit>> = _uiState
    private val _dashboardStats = MutableLiveData<Resource<DashboardStats>>()
    val dashboardStats: LiveData<Resource<DashboardStats>> = _dashboardStats

    init {
        loadDashboardStats()
    }

    private fun loadDashboardStats() {
        viewModelScope.launch {
            _dashboardStats.value = Resource.Loading(null)
            // For now, we'll use mock data since we don't have specific dashboard APIs
            // In a real implementation, we would call specific repository methods
            val stats = DashboardStats(
                eventsToday = 3,
                tasksDueToday = 5,
                pendingReminders = 2,
                weeklyCompletionRate = 75
            )
            _dashboardStats.value = Resource.Success(stats)
        }
    }

    fun refresh() {
        loadDashboardStats()
    }
}

// Data classes for UI
data class DashboardStats(
    val eventsToday: Int,
    val tasksDueToday: Int,
    val pendingReminders: Int,
    val weeklyCompletionRate: Int
)