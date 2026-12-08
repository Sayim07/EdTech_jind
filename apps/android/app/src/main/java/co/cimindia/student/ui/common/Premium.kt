package co.cimindia.student.ui.common

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import co.cimindia.student.ui.theme.Brand

/** The deep blue the institute's banners use */
val heroBrush = Brush.linearGradient(listOf(Color(0xFF0B1433), Color(0xFF132858), Color(0xFF28407E)))

/** A dark card with white text, for the one thing on a screen that matters most. */
@Composable
fun Hero(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    Column(
        modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(heroBrush).padding(20.dp),
        content = content,
    )
}

@Composable
fun Pill(text: String, colour: Color = Brand.GoldSoft, ink: Color = Brand.OnGold) {
    Surface(color = colour, shape = CircleShape) {
        Text(text, Modifier.padding(horizontal = 10.dp, vertical = 4.dp), color = ink, style = MaterialTheme.typography.labelMedium)
    }
}

/** A heading with an optional "see all" on the right. */
@Composable
fun Title(text: String, action: String? = null, onAction: () -> Unit = {}) {
    Row(Modifier.fillMaxWidth().padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(text, Modifier.weight(1f), style = MaterialTheme.typography.titleLarge)
        if (action != null) TextButton(onAction) { Text(action) }
    }
}

@Composable
fun Meter(done: Int, total: Int, modifier: Modifier = Modifier, track: Color = Brand.Muted, colour: Color = Brand.Gold) {
    LinearProgressIndicator(
        progress = { if (total == 0) 0f else done.toFloat() / total },
        modifier = modifier.fillMaxWidth().size(8.dp).clip(CircleShape),
        color = colour, trackColor = track, strokeCap = StrokeCap.Round, gapSize = 0.dp, drawStopIndicator = {},
    )
}

/** An icon on a soft round tile. */
@Composable
fun IconTile(icon: ImageVector, tint: Color = Brand.Navy, tile: Color = Brand.Accent) {
    Box(Modifier.size(44.dp).clip(RoundedCornerShape(14.dp)).background(tile), contentAlignment = Alignment.Center) {
        Icon(icon, null, tint = tint)
    }
}

/** Several small facts in a row, such as "10 videos". */
@Composable
fun Facts(facts: List<Pair<ImageVector, String>>, modifier: Modifier = Modifier) {
    androidx.compose.foundation.layout.FlowRow(
        modifier, horizontalArrangement = Arrangement.spacedBy(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        facts.forEach { (icon, text) ->
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                Icon(icon, null, Modifier.size(16.dp), tint = Brand.Navy)
                Text(text, style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}
