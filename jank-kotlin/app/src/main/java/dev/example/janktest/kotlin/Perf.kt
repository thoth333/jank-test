package dev.example.janktest.kotlin

import android.view.Choreographer
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay

/** UIスレッドのフレーム計測 + 擬似的なメインスレッド負荷(1フレームあたり busy-wait) */
object Perf {
    @Volatile var loadMs = 0L
    var jank = 0; var worst = 0.0; var fps = 0.0; var worstShown = 0.0
    private var winWorst = 0.0; private var winFrames = 0; private var winStart = 0.0; private var last = 0.0
    private var started = false

    fun reset() { jank = 0; worst = 0.0 }
    fun start() {
        if (started) return; started = true
        Choreographer.getInstance().postFrameCallback(object : Choreographer.FrameCallback {
            override fun doFrame(frameTimeNanos: Long) {
                Choreographer.getInstance().postFrameCallback(this)
                val now = frameTimeNanos / 1e6
                if (last > 0) {
                    val dt = now - last; winFrames++
                    if (dt > 33.4) jank++
                    if (dt > winWorst) winWorst = dt
                    if (dt > worst) worst = dt
                }
                last = now
                if (loadMs > 0) { val end = System.nanoTime() + loadMs * 1_000_000; while (System.nanoTime() < end) { } }
                if (now - winStart >= 500) {
                    fps = winFrames * 1000.0 / (now - winStart); winFrames = 0; worstShown = winWorst; winWorst = 0.0; winStart = now
                }
            }
        })
    }
}

@Composable
fun Hud() {
    var tick by remember { mutableIntStateOf(0) }
    LaunchedEffect(Unit) { while (true) { delay(500); tick++ } }
    @Suppress("UNUSED_EXPRESSION") tick
    val fps = Perf.fps; val w = Perf.worstShown
    fun col(good: Boolean, mid: Boolean): Color = if (good) C.green else if (mid) C.warn else C.red
    Row(
        Modifier.fillMaxWidth().background(C.bg).drawBehind { drawLine(C.border, Offset(0f, size.height), Offset(size.width, size.height), 1.dp.toPx()) }
            .padding(horizontal = 16.dp, vertical = 4.dp).heightIn(min = 44.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically,
    ) {
        HudItem("UI FPS", if (fps > 0) "%.0f".format(fps) else "--", col(fps >= 55, fps >= 40))
        HudItem("最悪", if (w > 0) "%.0fms".format(w) else "--", col(w < 24, w < 50))
        HudItem("カクつき", Perf.jank.toString(), if (Perf.jank == 0) C.green else C.warn)
    }
}
@Composable
private fun HudItem(label: String, value: String, color: Color) {
    Column(Modifier.widthIn(min = 44.dp)) {
        T(label, 11, color = C.text2, lineHeight = 14)
        T(value, 15, bold = true, color = color, lineHeight = 18)
    }
}
