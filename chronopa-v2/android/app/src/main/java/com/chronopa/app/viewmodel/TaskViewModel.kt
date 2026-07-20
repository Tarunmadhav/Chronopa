package com.chronopa.app.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.MutableLiveData
import androidx.lifecycle.viewModelScope
import com.chronopa.app.data.model.Resource
import com.chronopa.app.data.model.DataModels.Task
import com.chronopa.app.di.ServiceLocator
import kotlinx.coroutines.launch

class TaskViewModel(application: Application) : AndroidViewModel(application) {
    private val taskRepository = ServiceLocator.getInstance(application).getTaskRepository()

    // UI State
    private val _uiState = MutableLiveData<Resource<Unit>>()
    val uiState: LiveData<Resource<Unit>> = _uiState

    // Tasks list
    private val _tasks = MutableLiveData<Resource<List<Task>>>()
    val tasks: LiveData<Resource<List<Task>>> = _tasks

    init {
        // Load tasks on init
        loadTasks()
    }

    fun loadTasks(filter: String? = null) {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val tasksResult = taskRepository.getTasks(filter)
            // Since we're observing the LiveData from repository in UI layer,
            // we just update UI state
            _uiState.value = Resource.Success(Unit)
        }
    }

    fun createTask(task: Task) {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val result = taskRepository.createTask(task)
            _uiState.value = Resource.Success(Unit)
            // Refresh list after creation
            loadTasks()
        }
    }

    fun updateTask(task: Task) {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val result = taskRepository.updateTask(task.id!!, task)
            _uiState.value = Resource.Success(Unit)
            // Refresh list after update
            loadTasks()
        }
    }

    fun deleteTask(taskId: String) {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val result = taskRepository.deleteTask(taskId)
            _uiState.value = Resource.Success(Unit)
            // Refresh list after deletion
            loadTasks()
        }
    }

    fun getTaskHistory(page: Int = 0, limit: Int = 20) {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val result = taskRepository.getTaskHistory(page, limit)
            _uiState.value = Resource.Success(Unit)
        }
    }

    fun getTaskStreak() {
        viewModelScope.launch {
            _uiState.value = Resource.Loading(null)
            val result = taskRepository.getTaskStreak()
            _uiState.value = Resource.Success(Unit)
        }
    }
}