package dev.example.janktest.capacitor2;

import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.InputDevice;
import android.view.MotionEvent;
import android.view.VelocityTracker;
import android.view.ViewConfiguration;
import android.webkit.JavascriptInterface;

import com.getcapacitor.BridgeActivity;

/**
 * WebViewの慣性スクロールはネイティブのリストより遠くまで飛ぶ。比較を公平にするため、
 * 縦スワイプの指を離した瞬間に標準のフリングを止め(ACTION_CANCEL)、測った速度を 1/slow にした
 * 短い合成スワイプを送って、WebView自身に慣性を起こさせる。
 * slow は intent extra "slow" (float) で上書き可能。
 */
public class MainActivity extends BridgeActivity {
    private float slow = 1.1f;
    private volatile boolean damp = true;
    private VelocityTracker vt;
    private float downX, downY;
    private boolean moved;
    private final Handler handler = new Handler(Looper.getMainLooper());

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        slow = getIntent().getFloatExtra("slow", slow);
        getBridge().getWebView().addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void setFlingDamp(boolean on) { damp = on; }
        }, "JankNative");
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent ev) {
        if (!damp || slow <= 0f) return super.dispatchTouchEvent(ev);
        ViewConfiguration vc = ViewConfiguration.get(this);
        int a = ev.getActionMasked();
        if (a == MotionEvent.ACTION_DOWN) {
            if (vt != null) vt.recycle();
            vt = VelocityTracker.obtain();
            downX = ev.getX(); downY = ev.getY(); moved = false;
        }
        if (vt != null) vt.addMovement(ev);
        if (a == MotionEvent.ACTION_MOVE && !moved) {
            float dy = Math.abs(ev.getY() - downY), dx = Math.abs(ev.getX() - downX);
            if (dy > vc.getScaledTouchSlop() * 2 && dy > dx) moved = true;
        }
        if (a == MotionEvent.ACTION_UP && moved && vt != null) {
            vt.computeCurrentVelocity(1000, vc.getScaledMaximumFlingVelocity());
            float vy = vt.getYVelocity();
            vt.recycle(); vt = null;
            if (Math.abs(vy) > vc.getScaledMinimumFlingVelocity()) {
                float x = downX, y = downY; // 最初に指を置いた位置(=リスト上)から再生する
                MotionEvent c = MotionEvent.obtain(ev);
                c.setAction(MotionEvent.ACTION_CANCEL);
                boolean r = super.dispatchTouchEvent(c);
                c.recycle();
                replay(x, y, vy / slow);
                return r;
            }
        }
        if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) {
            if (vt != null) { vt.recycle(); vt = null; }
        }
        return super.dispatchTouchEvent(ev);
    }

    private void replay(final float x, final float y, final float v) {
        final long down = SystemClock.uptimeMillis();
        send(MotionEvent.ACTION_DOWN, down, down, x, y);
        for (int i = 1; i <= 6; i++) {
            final int k = i;
            handler.postDelayed(() -> {
                long t = SystemClock.uptimeMillis();
                float yy = Math.max(1f, Math.min(getResources().getDisplayMetrics().heightPixels - 1f, y + v * (k * 0.008f)));
                send(k < 6 ? MotionEvent.ACTION_MOVE : MotionEvent.ACTION_UP, down, t, x, yy);
            }, k * 8L);
        }
    }

    private void send(int action, long downTime, long eventTime, float x, float y) {
        MotionEvent e = MotionEvent.obtain(downTime, eventTime, action, x, y, 0);
        e.setSource(InputDevice.SOURCE_TOUCHSCREEN);
        super.dispatchTouchEvent(e);
        e.recycle();
    }
}
