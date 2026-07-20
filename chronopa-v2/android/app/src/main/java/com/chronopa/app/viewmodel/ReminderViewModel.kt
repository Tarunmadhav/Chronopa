package com.chronopa.app.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.MutableLiveData
import androidx.lifecycle.viewModelScope
import com.chronopa.app.data.model.Resource
import com.chronopa.app.data.model.DataModels.Reminder
import com.chronopa.app.di.ServiceLocator
import kotlinx.coroutines.launch

class ReminderViewModel(application: Application) : AndroidViewModel(application) {
    private val reminderRepository = ServiceLocator.getInstance(application).getReminderRepository()

    // UI State
    private val _uiState = MutableLiveData<Resource<Unit>>()
    val uiState: LiveData<Resource<Unit>> = _uiState

    // Reminders list
    private val _reminders = MutableLiveData<Resource<List<Reminder>>>()
    val reminders: LiveData<Resource<List<Reminder>>> = _reminders

    init {
        // Load reminders on init
        loadReminders()
    }

    fun loadReminders(eventId: String? = null, taskId: String? = null) {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val remindersResult = reminderRepository.getReminders(eventId, taskId)
            // Since we're observing the LiveData from repository in UI layer,
            // we just update UI state
            _uiState.value = Resource.Success(Unit)
        }
    }

    fun createReminder(reminder: Reminder) {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val result = reminderRepository.createReminder(reminder)
            _uiState.value = Resource.Success(Unit)
            // Refresh list after creation
            loadReminders()
        }
    }

    fun updateReminder(reminder: Reminder) {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val result = reminderRepository.updateReminder(reminder.id!!, reminder)
            _uiState.value = Resource.Success(Unit)
            // Refresh list after update
            loadReminders()
        }
    }

    fun deleteReminder(reminderId: String) {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val result = reminderRepository.deleteReminder(reminderId)
            _uiState.value = Resource.Success(Unit)
            // Refresh list after deletion
            loadReminders()
        }
    }

    fun checkinReminder(reminderId: String, response: String, input: String? = null) {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val request = com.chronopa.app.data.model.DataModels.CheckinRequest(response, input)
            val result = reminderRepository.checkinReminder(reminderId, request)
            _uiState.value = Resource.Success(Unit)
            // Refresh list after checkin
            loadReminders()
        }
    }
}