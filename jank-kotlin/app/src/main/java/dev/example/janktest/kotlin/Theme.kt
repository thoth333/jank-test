package dev.example.janktest.kotlin

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.sp

// X (Twitter) light デザイントークン — Capacitor / RN 版と同じ値
object C {
    val bg = Color(0xFFFFFFFF); val sub = Color(0xFFF7F9F9); val fill = Color(0xFFEFF3F4)
    val border = Color(0xFFEFF3F4); val borderStrong = Color(0xFFCFD9DE)
    val text = Color(0xFF0F1419); val text2 = Color(0xFF536471); val text3 = Color(0xFF8B98A5)
    val blue = Color(0xFF1D9BF0); val green = Color(0xFF00BA7C); val red = Color(0xFFF4212E); val yellow = Color(0xFFFFD400)
    val warn = Color(0xFFB38F00)
}

@Composable
fun T(text: String, size: Int = 15, bold: Boolean = false, color: Color = C.text, maxLines: Int = Int.MAX_VALUE,
      lineHeight: Int = size + 5, modifier: Modifier = Modifier) {
    Text(text, modifier = modifier, maxLines = maxLines,
        style = TextStyle(fontSize = size.sp, lineHeight = lineHeight.sp, color = color,
            fontWeight = if (bold) FontWeight.Bold else FontWeight.Normal))
}

val PH = listOf(
    "今日のランチ最高だった", "この前の件、確認しました", "新しいカフェ見つけた！", "ありがとう、助かります",
    "週末どうする？", "すごい景色だった", "写真送ります", "もう少しで着きます", "それは面白いですね",
    "明日の会議は10時からです", "お疲れさまです", "ちょっと遅れます", "レビューお願いします",
)

fun rng(seed: Int): () -> Double {
    var a = seed
    return {
        a += 0x6D2B79F5
        var t = (a xor (a ushr 15)) * (1 or a)
        t = (t + (t xor (t ushr 7)) * (61 or t)) xor t
        ((t xor (t ushr 14)).toLong() and 0xFFFFFFFFL).toDouble() / 4294967296.0
    }
}
fun lorem(r: () -> Double, n: Int): String {
    val sb = StringBuilder()
    repeat(n) { sb.append(PH[(r() * PH.size).toInt()]).append('。') }
    return sb.toString()
}
