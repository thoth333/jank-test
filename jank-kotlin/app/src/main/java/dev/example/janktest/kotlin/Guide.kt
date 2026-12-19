package dev.example.janktest.kotlin

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import kotlin.math.abs

/** apply: そのステップに入ったとき画面の設定を切り替える。until: 距離(dp) または 回数 */
class Step(
    val title: String, val say: String, val load: Long = 0, val distDp: Float = 0f,
    val countKey: String? = null, val countN: Int = 0, val apply: () -> Unit,
)

class GuideController(
    private val steps: List<Step>, val outro: String, private val density: Float,
    private val counts: () -> Map<String, Int>, private val live: (() -> String)?,
    val modeLabel: (() -> Pair<String, Boolean>)?, val toggle: (() -> Unit)?,
) {
    var idx by mutableIntStateOf(0); var done by mutableStateOf(false); var finished by mutableStateOf(false)
    var progress by mutableFloatStateOf(0f); var liveText by mutableStateOf("")
    private var dist = 0f; private var base = 0; private var doneAt = 0L
    val total get() = steps.size
    val current get() = steps[idx.coerceIn(0, steps.size - 1)]

    /** 指で操作した(ドラッグ+慣性の)スクロール量。プログラムによるスクロールは数えない */
    val connection = object : NestedScrollConnection {
        override fun onPostScroll(consumed: Offset, available: Offset, source: NestedScrollSource): Offset {
            dist += abs(consumed.y) / density; return Offset.Zero
        }
    }

    fun enter(i: Int) {
        val n = if (i < 0) 0 else i
        if (n >= steps.size) { finished = true; Perf.loadMs = 0; return }
        val st = steps[n]
        finished = false; done = false; dist = 0f; Perf.loadMs = st.load
        st.apply()
        base = if (st.countKey != null) counts()[st.countKey] ?: 0 else 0
        idx = n; progress = 0f; liveText = ""
        Perf.reset()
    }
    suspend fun run() {
        while (true) {
            delay(120)
            if (finished) continue
            val st = steps[idx]
            if (done) { if (System.currentTimeMillis() - doneAt > 1100) enter(idx + 1); continue }
            val p = if (st.countKey == null) dist / st.distDp else ((counts()[st.countKey] ?: 0) - base).toFloat() / st.countN
            progress = p.coerceIn(0f, 1f)
            live?.let { liveText = it() }
            if (p >= 1f) { done = true; doneAt = System.currentTimeMillis() }
        }
    }
}

@Composable
fun rememberGuide(
    steps: List<Step>, outro: String, counts: () -> Map<String, Int> = { emptyMap() },
    live: (() -> String)? = null, modeLabel: (() -> Pair<String, Boolean>)? = null, toggle: (() -> Unit)? = null,
): GuideController {
    val density = LocalDensity.current.density
    val g = remember { GuideController(steps, outro, density, counts, live, modeLabel, toggle) }
    LaunchedEffect(Unit) { g.enter(0); g.run() }
    DisposableEffect(Unit) { onDispose { Perf.loadMs = 0 } }
    return g
}

@Composable
fun Pill(label: String, primary: Boolean = false, onClick: () -> Unit) {
    val shape = CircleShape
    Box(
        Modifier.height(32.dp).clip(shape).background(if (primary) C.blue else C.bg)
            .border(1.dp, if (primary) C.blue else C.borderStrong, shape).clickable(onClick = onClick).padding(horizontal = 12.dp),
        contentAlignment = Alignment.Center,
    ) { T(label, 13, bold = true, color = if (primary) Color.White else C.text) }
}

@Composable
fun GuideCard(g: GuideController) {
    Column(
        Modifier.fillMaxWidth().background(C.bg)
            .drawBehind { drawLine(C.border, Offset(0f, size.height), Offset(size.width, size.height), 1.dp.toPx()) }
            .padding(horizontal = 16.dp, vertical = 12.dp),
    ) {
        Row(Modifier.heightIn(min = 32.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            T(if (g.finished) "完了" else "${g.idx + 1} / ${g.total}", 13, color = C.text2)
            val m = if (!g.finished) g.modeLabel?.invoke() else null
            if (m != null) {
                Row(Modifier.height(24.dp).clip(CircleShape).background(C.fill).padding(horizontal = 10.dp),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Box(Modifier.size(8.dp).clip(CircleShape).background(if (m.second) C.green else C.red))
                    T(m.first, 13, bold = true)
                }
            }
            Spacer(Modifier.weight(1f))
            if (g.toggle != null && !g.finished) Pill("⇄ 切替") { g.toggle.invoke() }
        }
        Row(Modifier.padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (g.done && !g.finished) Box(Modifier.size(20.dp).clip(CircleShape).background(C.green), contentAlignment = Alignment.Center) { T("✓", 13, bold = true, color = Color.White, lineHeight = 16) }
            T(if (g.finished) "おつかれさまでした" else if (g.done) "できました。次へ進みます" else g.current.title, 17, bold = true, lineHeight = 22)
        }
        T(if (g.finished) g.outro else g.current.say, 15, modifier = Modifier.padding(top = 4.dp), lineHeight = 20)
        if (!g.finished) {
            Box(Modifier.padding(top = 12.dp).fillMaxWidth().height(4.dp).clip(CircleShape).background(C.fill)) {
                Box(Modifier.fillMaxWidth(g.progress).fillMaxHeight().clip(CircleShape).background(if (g.done) C.green else C.blue))
            }
        }
        Box(Modifier.padding(top = 8.dp).heightIn(min = 18.dp)) { T(if (g.finished) "" else g.liveText, 13, color = C.text2, lineHeight = 18) }
        Row(Modifier.padding(top = 4.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (g.finished) Pill("最初から", primary = true) { g.enter(0) } else {
                if (g.idx > 0) Pill("◀ 戻る") { g.enter(g.idx - 1) }
                Pill("スキップ ▶") { g.enter(g.idx + 1) }
            }
        }
    }
}
