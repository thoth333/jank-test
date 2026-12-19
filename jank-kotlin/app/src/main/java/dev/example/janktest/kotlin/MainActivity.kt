package dev.example.janktest.kotlin

import android.graphics.Color as AColor
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.text.style.TextAlign

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(statusBarStyle = SystemBarStyle.light(AColor.TRANSPARENT, AColor.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.light(AColor.TRANSPARENT, AColor.TRANSPARENT))
        Perf.start()
        setContent { App() }
    }
}

private val TABS = listOf("① 高速" to "スクロール", "② 可変" to "高さ", "③ 画像" to "メモリ", "④ チャット" to "追加", "⑤ スワイプ" to "並替")

@Composable
fun App() {
    var tab by remember { mutableIntStateOf(0) }
    Column(Modifier.fillMaxSize().background(C.bg).windowInsetsPadding(WindowInsets.systemBars)) {
        Hud()
        Box(Modifier.weight(1f)) {
            key(tab) {
                when (tab) { 0 -> FastScreen(); 1 -> VariableScreen(); 2 -> MediaScreen(); 3 -> ChatScreen(); else -> SwipeScreen() }
            }
        }
        Row(Modifier.fillMaxWidth().drawBehind { drawLine(C.border, Offset(0f, 0f), Offset(size.width, 0f), 1.dp.toPx()) }) {
            TABS.forEachIndexed { i, (a, b) ->
                Box(Modifier.weight(1f).clickable { tab = i }.padding(top = 12.dp, bottom = 14.dp), contentAlignment = Alignment.Center) {
                    T("$a\n$b", 11, bold = i == tab, color = if (i == tab) C.text else C.text2, lineHeight = 14)
                    if (i == tab) Box(Modifier.align(Alignment.BottomCenter).offset(y = 10.dp).width(28.dp).height(4.dp).clip(CircleShape).background(C.blue))
                }
            }
        }
    }
}
