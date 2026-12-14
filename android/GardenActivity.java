package garden.huajian.xiaozhu;

import android.app.Activity;
import android.graphics.Insets;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Log;
import android.view.Gravity;
import android.view.WindowInsets;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.BufferedInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

public final class GardenActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private static final ExecutorService NETWORK = Executors.newSingleThreadExecutor();
    private WebView garden;
    private GameUpdates updates;
    private volatile String version;
    private boolean foreground, touched, checking;
    private long lastCheck = -60000;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        updates = new GameUpdates(this);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(0xfffef2d6);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((view, window) -> {
                Insets pad = window.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(pad.left, pad.top, pad.right, pad.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        garden = new WebView(this);
        frame.addView(garden);
        FrameLayout splash = new FrameLayout(this);
        splash.setBackgroundColor(0xfffff0c8);
        TextView loading = new TextView(this);
        loading.setTextColor(0xff784222);
        loading.setGravity(Gravity.CENTER);
        loading.setTextSize(17);
        loading.setText("小猫正在准备花园…");
        int size = Math.round(120 * getResources().getDisplayMetrics().density);
        Drawable kitten = getApplicationInfo().loadIcon(getPackageManager());
        kitten.setBounds(0, 0, size, size);
        loading.setCompoundDrawables(null, kitten, null, null);
        loading.setCompoundDrawablePadding(size / 10);
        splash.addView(loading, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT,
                FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        frame.addView(splash);
        setContentView(frame);
        WebSettings settings = garden.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        garden.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                if (!url.equals(page())) return;
                String label = version.isEmpty() ? "内置版" : version.substring(1, 8);
                view.evaluateJavascript("document.documentElement.dataset.build='" + label + "';" +
                        "!document.querySelector('#launch') && !!document.querySelector('#beds .plot')" +
                        " && !!document.querySelector('nav button') && getComputedStyle(document.querySelector('.scene')).backgroundImage !== 'none'", ok -> {
                    if (isDestroyed() || !url.equals(page())) return;
                    if (!"true".equals(ok) && !version.isEmpty()) {
                        Log.w(GameUpdates.TAG, "Startup failed, rollback " + label);
                        updates.finish(version, false);
                        show(updates.active());
                        return;
                    }
                    if (!version.equals(updates.active())) updates.finish(version, true);
                    Log.i(GameUpdates.TAG, "Opened " + label + " ready=" + ok);
                    view.postVisualStateCallback(1, new WebView.VisualStateCallback() {
                        @Override public void onComplete(long id) { frame.removeView(splash); }
                    });
                    checkUpdates();
                });
            }

            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }

            // 保持旧应用的存档来源。只有原生更新器能联网，游戏页面只读取本地资源。
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith(ORIGIN)) {
                    String path = request.getUrl().getPath().substring(1);
                    if (GameUpdates.allowed(path)) {
                        String mime = path.endsWith(".webp") ? "image/webp" : path.endsWith(".js") ?
                                "application/javascript" : path.endsWith(".css") ? "text/css" : "text/html";
                        Map<String, String> headers = new HashMap<>();
                        headers.put("Cache-Control", "no-store");
                        headers.put("Content-Security-Policy", "default-src 'none'; script-src 'self'; " +
                                "style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'");
                        try {
                            return new WebResourceResponse(mime, mime.equals("image/webp") ? null : "UTF-8",
                                    200, "OK", headers, new BufferedInputStream(updates.open(version, path)));
                        } catch (IOException missing) { Log.w(GameUpdates.TAG, "Missing " + path); }
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
            }
        });
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
        }
    }

    private String page() { return ORIGIN + "index.html?v=" + version; }

    private void show(String release) {
        version = release;
        garden.loadUrl(page());
    }

    @Override protected void onStart() {
        super.onStart();
        foreground = true;
        touched = false;
        if (!updates.next().equals(version)) show(updates.next());
        else checkUpdates();
    }

    @Override protected void onStop() { foreground = false; super.onStop(); }
    @Override public void onUserInteraction() { touched = true; }

    private void checkUpdates() {
        if (checking || SystemClock.elapsedRealtime() - lastCheck < 60000) return;
        checking = true;
        lastCheck = SystemClock.elapsedRealtime();
        NETWORK.execute(() -> {
            try { updates.check(); }
            catch (Exception offline) { Log.i(GameUpdates.TAG, "Using local garden: " + offline); }
            runOnUiThread(() -> {
                checking = false;
                if (!foreground || isDestroyed() || updates.next().equals(version)) return;
                if (!touched) show(updates.next());
                else Toast.makeText(this, "花园已更新，下次打开就能看到啦", Toast.LENGTH_SHORT).show();
            });
        });
    }

    private void back() {
        garden.evaluateJavascript("(() => {const d=document.querySelector('dialog[open]');" +
                "if(d) d.close();return !!d})()", closed -> {
            if (!"true".equals(closed)) moveTaskToBack(true);
        });
    }

    @Override public void onBackPressed() { back(); }
    @Override protected void onPause() { garden.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); garden.onResume(); }
    @Override protected void onDestroy() { garden.destroy(); super.onDestroy(); }
}
