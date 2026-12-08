package co.cimindia.student.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import co.cimindia.student.R

// The website's colours (packages/cim-student-portal/src/styles/main.css), light only.
object Brand {
    val Navy = Color(0xFF132858)
    val Gold = Color(0xFFC9A24B)
    val GoldSoft = Color(0xFFF8F0DA)
    val OnGold = Color(0xFF2C2001)
    val Success = Color(0xFF1B7F4B)
    val Danger = Color(0xFFC1121F)
    val Background = Color(0xFFF7F8FB)
    val Ink = Color(0xFF0B1433)
    val MutedInk = Color(0xFF5A6072)
    val Muted = Color(0xFFF0F2F6)
    val Line = Color(0xFFE2E4EC)
    val Accent = Color(0xFFE7EAF9)
    val OnAccent = Color(0xFF132858)
}

private val colours = lightColorScheme(
    primary = Brand.Navy,
    onPrimary = Color.White,
    primaryContainer = Brand.Accent,
    onPrimaryContainer = Brand.OnAccent,
    secondary = Brand.Navy,
    onSecondary = Color.White,
    secondaryContainer = Brand.Accent,
    onSecondaryContainer = Brand.OnAccent,
    tertiary = Brand.Gold,
    onTertiary = Brand.OnGold,
    tertiaryContainer = Brand.GoldSoft,
    onTertiaryContainer = Brand.OnGold,
    error = Brand.Danger,
    background = Brand.Background,
    onBackground = Brand.Ink,
    surface = Brand.Background,
    onSurface = Brand.Ink,
    surfaceVariant = Brand.Muted,
    onSurfaceVariant = Brand.MutedInk,
    surfaceContainerLowest = Color.White,
    surfaceContainerLow = Color.White,
    surfaceContainer = Color.White,
    surfaceContainerHigh = Color.White,
    surfaceContainerHighest = Brand.Muted,
    outline = Color(0xFFA9ADB9),
    outlineVariant = Brand.Line,
)

@OptIn(ExperimentalTextApi::class)
private val manrope = FontFamily(
    listOf(FontWeight.Normal, FontWeight.Medium, FontWeight.SemiBold, FontWeight.Bold, FontWeight.ExtraBold).map {
        Font(R.font.manrope, it, variationSettings = FontVariation.Settings(FontVariation.weight(it.weight)))
    },
)

private fun Typography.withFamily(): Typography {
    fun TextStyle.f() = copy(fontFamily = manrope)
    fun TextStyle.h() = copy(fontFamily = manrope, fontWeight = FontWeight.ExtraBold)
    return Typography(
        displayLarge = displayLarge.h(), displayMedium = displayMedium.h(), displaySmall = displaySmall.h(),
        headlineLarge = headlineLarge.h(), headlineMedium = headlineMedium.h(), headlineSmall = headlineSmall.h(),
        titleLarge = titleLarge.h(), titleMedium = titleMedium.copy(fontFamily = manrope, fontWeight = FontWeight.Bold),
        titleSmall = titleSmall.copy(fontFamily = manrope, fontWeight = FontWeight.Bold),
        bodyLarge = bodyLarge.f(), bodyMedium = bodyMedium.f(), bodySmall = bodySmall.f(),
        labelLarge = labelLarge.copy(fontFamily = manrope, fontWeight = FontWeight.SemiBold),
        labelMedium = labelMedium.f(), labelSmall = labelSmall.f(),
    )
}

@Composable
fun CimTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = colours, typography = Typography().withFamily(), content = content)
}
