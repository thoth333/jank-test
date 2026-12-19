package dev.example.janktest.kotlin

import android.os.Debug
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import coil.request.ImageRequest
import coil.size.Size

private fun Modifier.bottomBorder() = drawBehind { drawLine(C.border, Offset(0f, size.height), Offset(size.width, size.height), 1.dp.toPx()) }

/* ① 高速スクロール */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun FastRow(i: Int, cost: Int) {
    Row(
        Modifier.fillMaxWidth().height(76.dp).background(C.bg).bottomBorder().padding(horizontal = 16.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(Modifier.size(40.dp).shadow(4.dp, CircleShape).background(Color.hsv(((i * 37) % 360).toFloat(), 0.65f, 0.85f), CircleShape))
        Column(Modifier.weight(1f)) {
            T("ユーザー$i", 15, bold = true)
            T(PH[i % PH.size], 15, color = C.text2, maxLines = 1)
        }
        FlowRow(Modifier.size(96.dp, 56.dp).clipToBounds(), horizontalArrangement = Arrangement.spacedBy(2.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            repeat(cost) { Box(Modifier.size(8.dp).shadow(2.dp, CircleShape).background(C.blue, CircleShape)) }
        }
    }
}

@Composable
fun FastScreen() {
    var epoch by remember { mutableIntStateOf(0) }
    var cost by remember { mutableIntStateOf(100) }
    val steps = remember {
        listOf(
            Step("① 標準のリスト(LazyColumn)", "指で画面を何度も強くはじいて、高速スクロールしてください。行が空白になったり、遅れて出てくるのを見てください。", distDp = 25000f) { cost = 100; epoch++ },
            Step("② 背景処理があると", "裏でメインスレッドの処理が走っている状況(1フレームに8ms消費)にしました。もう一度強くはじいてみてください。", load = 8, distDp = 20000f) { cost = 100; epoch++ },
        )
    }
    val g = rememberGuide(steps, "ネイティブ(Compose)は、スクロールの慣性と行の生成が同じ仕組みで動くため、空白はほとんど出ません。ただしメインスレッドが忙しいと、フレーム落ちとして表れます。",
        modeLabel = { "LazyColumn" to true })
    Column(Modifier.fillMaxSize()) {
        GuideCard(g)
        key(epoch) {
            LazyColumn(Modifier.fillMaxSize().nestedScroll(g.connection), rememberLazyListState()) {
                items(50000, key = { it }) { FastRow(it, cost) }
            }
        }
    }
}

/* ② 高さがバラバラ */
private class VItem(val i: Int, val text: String, val imgH: Int)

@Composable
fun VariableScreen() {
    val data = remember {
        val r = rng(7)
        List(3000) { i -> VItem(i, lorem(r, 1 + (r() * r() * 9).toInt()), if (r() < 0.2) 60 + (r() * 140).toInt() else 0) }
    }
    var epoch by remember { mutableIntStateOf(0) }
    val steps = remember {
        listOf(
            Step("① ネイティブのリスト(標準)", "指を下へなぞって、上方向へゆっくりスクロールしてください。高さがバラバラでも、見ている内容がずれないかを感じてください。", distDp = 4000f) { epoch++ },
            Step("② 背景処理があると", "裏でメインスレッドの処理が走っている状況(1フレームに8ms消費)です。同じように上へスクロールしてください。", load = 8, distDp = 4000f) { epoch++ },
        )
    }
    val g = rememberGuide(steps, "LazyColumnは高さが不明な行でも、見ている行を基準に位置を保ちます。Webで必要だった補正や事前計測はいりませんでした。")
    Column(Modifier.fillMaxSize()) {
        GuideCard(g)
        key(epoch) {
            LazyColumn(Modifier.fillMaxSize().nestedScroll(g.connection), rememberLazyListState(initialFirstVisibleItemIndex = 1500)) {
                items(data, key = { it.i }) { it0 ->
                    Column(Modifier.fillMaxWidth().background(C.bg).bottomBorder().padding(horizontal = 16.dp, vertical = 12.dp)) {
                        T("#${it0.i} ユーザー${it0.i % 97}", 15, bold = true)
                        T(it0.text, 15, modifier = Modifier.padding(top = 4.dp), lineHeight = 20)
                        if (it0.imgH > 0) Box(Modifier.padding(top = 12.dp).fillMaxWidth().height(it0.imgH.dp).clip(RoundedCornerShape(16.dp))
                            .background(C.fill).border(1.dp, C.borderStrong, RoundedCornerShape(16.dp)))
                    }
                }
            }
        }
    }
}

/* ③ 画像とメモリ */
@Composable
private fun MediaCard(i: Int, original: Boolean) {
    val ctx = LocalContext.current
    Column(Modifier.fillMaxWidth().background(C.bg).bottomBorder().padding(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 16.dp)) {
        T("投稿 #$i", 15, bold = true, modifier = Modifier.padding(bottom = 8.dp))
        val shape = RoundedCornerShape(16.dp)
        val model: Any = if (original)
            ImageRequest.Builder(ctx).data("file:///android_asset/img${i % 8}.jpg").size(Size.ORIGINAL).build()
        else "file:///android_asset/img${i % 8}.jpg"
        AsyncImage(model, null, Modifier.fillMaxWidth().aspectRatio(1f).clip(shape).background(C.fill).border(1.dp, C.borderStrong, shape), contentScale = ContentScale.Crop)
    }
}

@Composable
fun MediaScreen() {
    var mode by remember { mutableStateOf("all") }
    var epoch by remember { mutableIntStateOf(0) }
    val steps = remember {
        listOf(
            Step("① 全部マウント+原寸デコード", "2400pxの画像40枚を、全部いっぺんに原寸で読み込みます。下へスクロールして、重さやメモリの増え方を感じてください。(アプリが落ちることがあります)", distDp = 12000f) { mode = "all"; epoch++ },
            Step("② 標準(LazyColumn + 画面サイズでデコード)", "画像150枚を、見える分だけ画面サイズに縮小して読み込みます。ひたすら下へスクロールし続けてください。メモリはほぼ一定です。", distDp = 40000f) { mode = "lazy"; epoch++ },
        )
    }
    val g = rememberGuide(steps, "表示サイズに縮小してデコードし、画面外の行を破棄すれば、画像が何枚あってもメモリは安定します。実メモリは adb shell dumpsys meminfo dev.example.janktest.kotlin でも確認できます。",
        live = { val mi = Debug.MemoryInfo(); Debug.getMemoryInfo(mi); "アプリの実メモリ(PSS): ${mi.totalPss / 1024} MB" },
        modeLabel = { if (mode == "all") "全マウント・原寸" to false else "LazyColumn・標準" to true },
        toggle = { mode = if (mode == "all") "lazy" else "all"; epoch++ })
    Column(Modifier.fillMaxSize()) {
        GuideCard(g)
        key(epoch) {
            if (mode == "all") {
                Column(Modifier.fillMaxSize().nestedScroll(g.connection).verticalScroll(rememberScrollState())) { repeat(40) { MediaCard(it, true) } }
            } else {
                LazyColumn(Modifier.fillMaxSize().nestedScroll(g.connection)) { items(150, key = { it }) { MediaCard(it, false) } }
            }
        }
    }
}
