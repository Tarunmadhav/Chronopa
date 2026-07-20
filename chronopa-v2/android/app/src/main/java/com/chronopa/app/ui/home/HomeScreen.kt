package com.chronopa.app.ui.home

import Androidx.activity.ComponentActivity
import Androidx.activity.compose.setContent
import Androidx.compose.foundation.Image
import Androidx.compose.foundation.layout.*
import Androidx.compose.foundation.lazy.LazyColumn
import Androidx.compose.foundation.lazy.items
import Androidx.compose.material3.*
import Androidx.compose.runtime.Composable
import Androidx.compose.ui.Modifier
import Androidx.compose.ui.res.painterResource
import Androidx.compose.ui.unit.dp
import com.chronopa.app.R
import com.chronopa.app.ui.theme.ChronoPaTheme
import com.chronopa.app.viewmodel.MainViewModel
import androidx.lifecycle.viewmodel.compose.viewModel

@Composable
fun HomeScreen(
    viewModel: MainViewModel = viewModel()
) {
    Scaffold(
        topBar = {
            CenterAlignedTopAppBar(
                title = { Text("ChronoPA") },
                actions = {
                    IconButton(onClick = { /* TODO */ }) {
                        Icon(Icons.Default.Notifications, contentDescription = "Notifications")
                    }
                }
            )
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            // Welcome message
            Text(
                text = "Welcome back, User!",
                style = MaterialTheme.typography.titleLarge,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 16.dp)
            )

            // Quick stats cards
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(80.dp),
                verticalAlignment = Arrangement.Center
            ) {
                Spacer(modifier = Modifier.width(8.dp))
                StatCard(
                    title = "Today's Events",
                    value = "5",
                    icon = Icons.Default.EventAvailable,
                    color = MaterialTheme.colorScheme.primaryContainer
                )
                Spacer(modifier = Modifier.width(12.dp))
                StatCard(
                    title = "Tasks Due",
                    value = "3",
                    icon = Icons.Default.CheckCircleOutline,
                    color = MaterialTheme.colorScheme.secondaryContainer
                )
                Spacer(modifier = Modifier.width(12.dp))
                StatCard(
                    title = "Reminders",
                    value = "2",
                    icon = Icons.Default.Alarm,
                    color = MaterialTheme.colorScheme.tertiaryContainer
                )
                Spacer(modifier = Modifier.width(8.dp))
            }

            Spacer(modifier = Modifier.height(24.dp))

            // Today's agenda
            Text(
                text = "Today's Schedule",
                style = MaterialTheme.typography.titleMedium,
                modifier = Modifier.padding(bottom = 8.dp)
            )

            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
            ) {
                items(3) { index ->
                    AgendaItem(
                        time = "${9 + index * 2}:00",
                        title = "Meeting with Team ${index + 1}",
                        description = "Discuss project progress and next steps",
                        color = when (index) {
                            0 -> MaterialTheme.colorScheme.primary
                            1 -> MaterialTheme.colorScheme.secondary
                            else -> MaterialTheme.colorScheme.tertiary
                        }
                    )
                    if (index < 2) Spacer(modifier = Modifier.height(12.dp))
                }
            }

            // Add button
            FloatingActionButton(
                onClick = { /* TODO: Navigate to create event */ },
                modifier = Modifier.align(Alignment.BottomEnd)
            ) {
                Icon(Icons.Default.Add, contentDescription = "Add Event")
            }
        }
    }
}

@Composable
fun StatCard(
    title: String,
    value: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    color: androidx.compose.runtime.State<androidx.compose.ui.graphics.Color>
) {
    Column(
        modifier = Modifier
            .weight(1f)
            .padding(16.dp)
            .background(
                color = color.value,
                shape = MaterialTheme.shapes.medium
            )
    ) {
        Row(
            verticalAlignment = Arrangement.Center,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column {
                Text(
                    text = value,
                    style = MaterialTheme.typography.titleLarge,
                    color = androidx.compose.ui.graphics.Color.Black
                )
                Text(
                    text = title,
                    style = MaterialTheme.typography.bodySmall,
                    color = androidx.compose.ui.graphics.Color.Black
                )
            }
            Icon(
                imageVector = icon,
                contentDescription = "$title icon",
                tint = androidx.compose.ui.graphics.Color.Black
            )
        }
    }
}

@Composable
fun AgendaItem(
    time: String,
    title: String,
    description: String,
    color: androidx.compose.runtime.State<androidx.graphics.Color>
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(16.dp)
            .background(
                color = MaterialTheme.colorScheme.surfaceVariant,
                shape = MaterialTheme.shapes.medium
            )
    ) {
        Column(
            modifier = Modifier
                .width(48.dp)
                .height(48.dp)
                .background(
                    color = color.value,
                    shape = MaterialTheme.shapes.circle
                )
        ) {
            Text(
                text = time,
                color = androidx.compose.ui.graphics.Color.White,
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.align(Alignment.Center)
            )
        }
        Spacer(modifier = Modifier.width(16.dp))
        Column(
            modifier = Modifier.weight(1f)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                maxLines = 1
            )
            Text(
                text = description,
                style = MaterialTheme.typography.bodySmall,
                maxLines = 2
            )
        }
        Spacer(modifier = Modifier.width(8.dp))
        Icon(
            imageVector = Icons.Default.ChevronRight,
            contentDescription = "Next",
            tint = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}