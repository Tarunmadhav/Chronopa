package com.chronopa.app.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.MutableLiveData
import androidx.lifecycle.viewModelScope
import com.chronopa.app.data.model.Resource
import com.chronopa.app.data.model.DataModels.Event
import com.chronopa.app.di.ServiceLocator
import kotlinx.coroutines.launch

class EventViewModel(application: Application) : AndroidViewModel(application) {
    private val eventRepository = ServiceLocator.getInstance(application).getEventRepository()

    // UI State
    private val _uiState = MutableLiveData<Resource<Unit>>()
    val uiState: LiveData<Resource<Unit>> = _uiState

    // Events list
    private val _events = MutableLiveData<Resource<List<Event>>>()
    val events: LiveData<Resource<List<Event>>> = _events

    init {
        // Load events on init
        loadEvents()
    }

    fun loadEvents(from: String? = null, to: String? = null) {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val eventsResult = eventRepository.getEvents(from, to)
            // Since we're observing the LiveData from repository in UI layer,
            // we just update UI state
            _uiState.value = Resource.Success(Unit)
        }
    }

    fun createEvent(event: Event) {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val result = eventRepository.createEvent(event)
            _uiState.value = Resource.Success(Unit)
            // Refresh list after creation
            loadEvents()
        }
    }

    fun updateEvent(event: Event) {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val result = eventRepository.updateEvent(event.id!!, event)
            _uiState.value = Resource.Success(Unit)
            // Refresh list after update
            loadEvents()
        }
    }

    fun deleteEvent(eventId: String) {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val result = eventRepository.deleteEvent(eventId)
            _uiState.value = Resource.Success(Unit)
            // Refresh list after deletion
            loadEvents()
        }
    }

    fun searchEvents(query: String) {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val result = eventRepository.searchEvents(query)
            _uiState.value = Resource.Success(Unit)
        }
    }
}