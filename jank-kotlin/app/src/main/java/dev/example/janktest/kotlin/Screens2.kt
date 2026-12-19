package dev.example.janktest.kotlin

import androidx.compose.animation.core.animate
import androidx.compose.animation.core.tween
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.detectDragGesturesAfterLongPress
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.*
import androidx.compose.runtime.snapshots.SnapshotStateList
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

private fun Modifier.bottomBorder() = drawBehind { drawLine(C.border, Offset(0f, size.height), Offset(size.width, size.height), 1.dp.toPx()) }

/* ④ チャット: 上方向に追加 */
private class Msg(val id: Int, val mine: Boolean, val text: String, val imgH: Int)
private const val START = 1_000_000
private fun msg(id: Int): Msg { val r = rng(id); return Msg(id, r() < 0.4, lorem(r, 1 + (r() * r() * 8).toInt()), if (r() < 0.12) 100 + (r() * 120).toInt() else 0) }
private fun mk(start: Int, n: Int) = List(n) { msg(start + it) }

@Composable
private fun Bubble(m: Msg) {
    val shape = if (m.mine) RoundedCornerShape(22.dp, 22.dp, 4.dp, 22.dp) else RoundedCornerShape(22.dp, 22.dp, 22.dp, 4.dp)
    Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp), horizontalArrangement = if (m.mine) Arrangement.End else Arrangement.Start) {
        Column(Modifier.widthIn(max = 290.dp).clip(shape).background(if (m.mine) C.blue else C.fill).padding(horizontal = 16.dp, vertical = 12.dp)) {
            T("#${m.id}", 11, color = if (m.mine) Color(0xCCFFFFFF) else C.text2, lineHeight = 14)
            T(m.text, 15, color = if (m.mine) Color.White else C.text, lineHeight = 20)
            if (m.imgH > 0) Box(Modifier.padding(top = 8.dp).width(220.dp).height(m.imgH.dp).clip(RoundedCornerShape(16.dp)).background(C.borderStrong))
        }
    }
}

@Composable
fun ChatScreen() {
    var keyed by remember { mutableStateOf(false) }
    var epoch by remember { mutableIntStateOf(0) }
    val messages = remember { mutableStateListOf<Msg>().apply { addAll(mk(START - 60, 60)) } }
    val st = remember { intArrayOf(START - 60, 0) }      // [oldest, loads]
    fun reset() { messages.clear(); messages.addAll(mk(START - 60, 60)); st[0] = START - 60; st[1] = 0; epoch++ }
    val steps = remember {
        listOf(
            Step("① キーなし(位置はインデックス基準)", "指で上へ勢いよくスクロールし続けてください。過去の発言が追加される瞬間に、表示が飛ぶのを見てください。", countKey = "loads", countN = 4) { keyed = false; reset() },
            Step("② キーあり(見ている行を基準に維持)", "同じように上へはじき続けてください。表示は飛ばず、はじいた勢いも保たれるか感じてください。", countKey = "loads", countN = 4) { keyed = true; reset() },
        )
    }
    val g = rememberGuide(steps, "LazyColumnは各行にキーを付けるだけで、先頭への追加でも見ている行を基準に位置を保ちます。Webのような scrollTop 補正や慣性の途切れはありません。",
        counts = { mapOf("loads" to st[1]) }, live = { "追加読込み ${st[1]}回 / 表示中 ${messages.size}件" },
        modeLabel = { if (keyed) "キーあり" to true else "キーなし" to false },
        toggle = { keyed = !keyed; reset() })
    Column(Modifier.fillMaxSize()) {
        GuideCard(g)
        key(epoch) {
            val state = rememberLazyListState(initialFirstVisibleItemIndex = 59)
            LaunchedEffect(state) {
                snapshotFlow { state.firstVisibleItemIndex }.collect { idx ->
                    if (idx < 10) {
                        delay(250)
                        val s = st[0] - 40; st[0] = s; messages.addAll(0, mk(s, 40)); st[1]++
                    }
                }
            }
            LazyColumn(Modifier.fillMaxSize().nestedScroll(g.connection), state) {
                if (keyed) items(messages, key = { it.id }) { Bubble(it) } else items(messages) { Bubble(it) }
            }
        }
    }
}

/* ⑤ スワイプ・並べ替え */
private class Counters { var drops = 0; var swipes = 0 }

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SwipeRow(id: Int, dragging: Boolean, dragY: () -> Float, counters: Counters, modifier: Modifier,
                     onDelete: () -> Unit, onDragStart: () -> Unit, onDrag: (Float) -> Unit, onDragEnd: () -> Unit) {
    val reveal = with(LocalDensity.current) { 140.dp.toPx() }
    var x by remember { mutableFloatStateOf(0f) }
    val scope = rememberCoroutineScope()
    Box(modifier.fillMaxWidth().height(64.dp).background(C.red).clipToBounds().bottomBorder().then(if (dragging) Modifier.shadow(8.dp) else Modifier)) {
        Row(Modifier.align(Alignment.CenterEnd).width(140.dp).fillMaxHeight()) {
            Box(Modifier.weight(1f).fillMaxHeight().background(C.blue), Alignment.Center) { T("ピン", 13, bold = true, color = Color.White) }
            Box(Modifier.weight(1f).fillMaxHeight().background(C.red).clickable(onClick = onDelete), Alignment.Center) { T("削除", 13, bold = true, color = Color.White) }
        }
        Row(
            Modifier.fillMaxSize().graphicsLayer { translationX = x }.background(if (dragging) C.sub else C.bg)
                .pointerInput(Unit) {
                    var moved = false
                    detectHorizontalDragGestures(
                        onDragStart = { moved = false },
                        onDragEnd = {
                            val target = if (x < -reveal / 2) -reveal else 0f
                            if (moved) counters.swipes++
                            scope.launch { animate(x, target, animationSpec = tween(180)) { v, _ -> x = v } }
                        },
                        onDragCancel = { scope.launch { animate(x, 0f, animationSpec = tween(180)) { v, _ -> x = v } } },
                    ) { change, dx -> change.consume(); moved = true; x = (x + dx).coerceIn(-reveal, 0f) }
                },
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Box(
                Modifier.width(44.dp).fillMaxHeight().pointerInput(Unit) {
                    detectDragGesturesAfterLongPress(
                        onDragStart = { onDragStart() },
                        onDrag = { change, amount -> change.consume(); onDrag(amount.y) },
                        onDragEnd = { onDragEnd() }, onDragCancel = { onDragEnd() },
                    )
                }, contentAlignment = Alignment.Center,
            ) { T("≡", 20, color = C.text3) }
            Box(Modifier.size(36.dp).shadow(3.dp, CircleShape).background(Color.hsv(((id * 53) % 360).toFloat(), 0.65f, 0.85f), CircleShape))
            Column(Modifier.weight(1f)) {
                T("項目 $id", 15, bold = true)
                T(PH[id % PH.size], 13, color = C.text2, maxLines = 1)
            }
            FlowRow(Modifier.size(72.dp, 40.dp).clipToBounds(), horizontalArrangement = Arrangement.spacedBy(2.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                repeat(100) { Box(Modifier.size(7.dp).shadow(2.dp, CircleShape).background(C.yellow, CircleShape)) }
            }
            Spacer(Modifier.width(4.dp))
        }
    }
}

@Composable
private fun ReorderList(ids: SnapshotStateList<Int>, counters: Counters, g: GuideController) {
    val state = rememberLazyListState()
    val scope = rememberCoroutineScope()
    var dragKey by remember { mutableStateOf<Int?>(null) }
    var dragY by remember { mutableFloatStateOf(0f) }
    LaunchedEffect(Unit) {          // 画面端でのオートスクロール
        while (isActive) {
            val key = dragKey
            if (key != null) {
                val info = state.layoutInfo; val cur = info.visibleItemsInfo.firstOrNull { it.key == key }
                if (cur != null) {
                    val center = cur.offset + cur.size / 2f + dragY
                    val margin = cur.size * 1.2f
                    val d = when { center < info.viewportStartOffset + margin -> -18f; center > info.viewportEndOffset - margin -> 18f; else -> 0f }
                    if (d != 0f) dragY += state.scrollBy(d)
                }
            }
            delay(16)
        }
    }
    fun maybeSwap() {
        val key = dragKey ?: return
        val info = state.layoutInfo.visibleItemsInfo
        val cur = info.firstOrNull { it.key == key } ?: return
        val center = cur.offset + cur.size / 2f + dragY
        val target = info.firstOrNull { it.key != key && center >= it.offset && center < it.offset + it.size } ?: return
        val from = ids.indexOf(key); val to = ids.indexOf(target.key as Int)
        if (from < 0 || to < 0) return
        ids.add(to, ids.removeAt(from)); dragY += (cur.offset - target.offset)
    }
    LazyColumn(Modifier.fillMaxSize().nestedScroll(g.connection), state) {
        items(ids, key = { it }) { id ->
            val dragging = dragKey == id
            SwipeRow(
                id, dragging, { dragY }, counters,
                if (dragging) Modifier.zIndex(1f).graphicsLayer { translationY = dragY } else Modifier.animateItem(),
                onDelete = { ids.remove(id) },
                onDragStart = { dragKey = id; dragY = 0f },
                onDrag = { dy -> dragY += dy; maybeSwap() },
                onDragEnd = { if (dragKey != null) counters.drops++; dragKey = null; dragY = 0f },
            )
        }
    }
}

@Composable
fun SwipeScreen() {
    var epoch by remember { mutableIntStateOf(0) }
    val ids = remember { mutableStateListOf<Int>().apply { addAll(0 until 1000) } }
    val counters = remember { Counters() }
    fun reset() { ids.clear(); ids.addAll(0 until 1000); counters.drops = 0; counters.swipes = 0; epoch++ }
    val steps = remember {
        listOf(
            Step("① 並べ替え(自前のドラッグ実装)", "左端の「≡」を長押ししてから上下に動かして離す、を3回やってください。指に行がついてくるか感じてください。", countKey = "drops", countN = 3) { reset() },
            Step("② スワイプ", "行の中ほどを左へスワイプして、ボタンを出してください(3回)。指に行がついてくるか感じてください。", countKey = "swipes", countN = 3) { reset() },
            Step("③ スワイプ + 背景処理", "裏でメインスレッドの処理が走っている状況(1フレームに8ms消費)です。また左へスワイプ(3回)。さっきとの違いを感じてください。", load = 8, countKey = "swipes", countN = 3) { reset() },
        )
    }
    val g = rememberGuide(steps, "Composeのジェスチャーはメインスレッドで動きます。普段は滑らかですが、メインスレッドが忙しいと指への追従も遅れます(React NativeのUIスレッド版とは異なる点)。",
        counts = { mapOf("drops" to counters.drops, "swipes" to counters.swipes) },
        live = { "並べ替え ${counters.drops}回 / スワイプ ${counters.swipes}回" })
    Column(Modifier.fillMaxSize()) {
        GuideCard(g)
        key(epoch) { ReorderList(ids, counters, g) }
    }
}
