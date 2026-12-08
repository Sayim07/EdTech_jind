package co.cimindia.student.ui.chat

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material3.Badge
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import co.cimindia.student.core.Format
import co.cimindia.student.data.Message
import co.cimindia.student.data.Rooms
import co.cimindia.student.ui.common.Heading
import co.cimindia.student.ui.common.Hint
import co.cimindia.student.ui.common.Load
import co.cimindia.student.ui.common.Loading
import co.cimindia.student.ui.common.LocalNav
import co.cimindia.student.ui.common.LocalSession
import co.cimindia.student.ui.common.Page
import co.cimindia.student.ui.common.Panel
import co.cimindia.student.ui.common.Rows
import co.cimindia.student.ui.common.attempt
import co.cimindia.student.ui.common.rememberAction
import co.cimindia.student.ui.common.say
import kotlinx.coroutines.delay

@Composable
fun ChatListScreen() {
    val repo = LocalSession.current.repo
    val nav = LocalNav.current
    Page("Chat", back = false) {
        Load(pull = true, load = { repo.rooms() }) { data: Rooms, _ ->
            Rows {
                if (data.rooms.isEmpty()) item { Hint("No chats yet. Join a course to get its group chat.") }
                items(data.rooms, key = { it.id }) { r ->
                    Panel(onClick = { nav.room(r.id, r.title) }) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text(r.title, style = MaterialTheme.typography.titleSmall)
                                Hint(r.last.ifBlank { if (r.kind == "direct") "Private chat" else "Group chat" })
                            }
                            if (r.unread > 0) Badge { Text("${r.unread}") }
                        }
                    }
                }
                if (data.teachers.isNotEmpty()) {
                    item { Heading("Ask a teacher") }
                    items(data.teachers, key = { it.id }) { t ->
                        Panel(onClick = { nav.room("dm:${nav.user.uid}:${t.id}", t.name) }) { Text(t.name) }
                    }
                }
            }
        }
    }
}

/** One conversation. Asks for new messages every few seconds while it is on screen. */
@Composable
fun ChatRoomScreen(room: String, title: String) {
    val repo = LocalSession.current.repo
    val me = LocalNav.current.user.uid
    val owner = LocalLifecycleOwner.current
    val send = rememberAction()
    var messages by remember { mutableStateOf<List<Message>?>(null) }
    var problem by remember { mutableStateOf("") }
    var round by remember { mutableIntStateOf(0) }
    var text by rememberSaveable { mutableStateOf("") }
    val list = rememberLazyListState()

    LaunchedEffect(room, round) {
        owner.lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            while (true) {
                attempt { repo.messages(room) }
                    .onSuccess { messages = it; problem = "" }
                    .onFailure { problem = it.say() }
                delay(6_000)
            }
        }
    }
    LaunchedEffect(messages?.lastOrNull()?.id) {
        val size = messages?.size ?: 0
        if (size > 0) list.animateScrollToItem(size - 1)
    }

    Page(title) {
        Column(Modifier.fillMaxSize()) {
            if (problem.isNotEmpty()) Text(problem, Modifier.padding(12.dp), color = MaterialTheme.colorScheme.error)
            val shown = messages
            if (shown == null) {
                Loading(Modifier.weight(1f))
            } else {
                LazyColumn(Modifier.weight(1f).fillMaxWidth(), list, PaddingValues(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (shown.isEmpty()) item { Hint("No messages yet. Say hello.") }
                    items(shown, key = { it.id }) { m ->
                        val mine = m.userId == me
                        val teacher = m.role in setOf("faculty", "admin", "developer")
                        Column(Modifier.fillMaxWidth(), horizontalAlignment = if (mine) Alignment.End else Alignment.Start) {
                            Hint("${if (mine) "You" else m.name}${if (!mine && teacher) " · Teacher" else ""} · ${Format.dateTime(m.at)}")
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Card(colors = CardDefaults.cardColors(containerColor = if (mine) MaterialTheme.colorScheme.primary else Color.White)) {
                                    Text(m.text, Modifier.widthIn(max = 260.dp).padding(horizontal = 14.dp, vertical = 8.dp), color = if (mine) Color.White else MaterialTheme.colorScheme.onSurface)
                                }
                            }
                        }
                    }
                }
            }
            Row(Modifier.fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(text, { text = it.take(1000) }, Modifier.weight(1f), placeholder = { Text("Write a message") }, maxLines = 4)
                IconButton(
                    {
                        val message = text.trim()
                        send {
                            repo.sendMessage(room, message)
                            text = ""
                            round++
                        }
                    },
                    enabled = text.isNotBlank() && !send.busy,
                ) { Icon(Icons.AutoMirrored.Filled.Send, "Send") }
            }
        }
    }
}
