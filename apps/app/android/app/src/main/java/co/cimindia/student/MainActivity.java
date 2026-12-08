package co.cimindia.student;

import android.content.pm.ActivityInfo;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.widget.FrameLayout;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

/** The whole app is the live website. Only what a website cannot do for itself is added here. */
public class MainActivity extends BridgeActivity {

    private View fullScreen;
    private WebChromeClient.CustomViewCallback leave;
    private OnBackPressedCallback backFromVideo;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(GoogleSignInPlugin.class);
        super.onCreate(savedInstanceState);
        // No screenshots or screen recording anywhere in the app, and a blank card in Recent apps
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);

        // Follow the phone's large-text setting only a little, so labels are not cut off
        float scale = Math.min(getResources().getConfiguration().fontScale, 1.15f);
        getBridge().getWebView().getSettings().setTextZoom(Math.round(scale * 100));

        backFromVideo = new OnBackPressedCallback(false) {
            @Override
            public void handleOnBackPressed() {
                closeFullScreen();
            }
        };
        getOnBackPressedDispatcher().addCallback(this, backFromVideo);

        // Capacitor refuses full screen by default; lesson videos need it
        getBridge().getWebView().setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                if (fullScreen != null) {
                    callback.onCustomViewHidden();
                    return;
                }
                fullScreen = view;
                leave = callback;
                ((ViewGroup) getWindow().getDecorView()).addView(view, new FrameLayout.LayoutParams(-1, -1));
                setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), view);
                bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                bars.hide(WindowInsetsCompat.Type.systemBars());
                backFromVideo.setEnabled(true);
            }

            @Override
            public void onHideCustomView() {
                closeFullScreen();
            }
        });
    }

    // A full screen video swallows the back key before the callback above can see it
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (fullScreen != null && event.getKeyCode() == KeyEvent.KEYCODE_BACK) {
            if (event.getAction() == KeyEvent.ACTION_UP) closeFullScreen();
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    private void closeFullScreen() {
        if (fullScreen == null) return;
        ((ViewGroup) getWindow().getDecorView()).removeView(fullScreen);
        fullScreen = null;
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView()).show(WindowInsetsCompat.Type.systemBars());
        backFromVideo.setEnabled(false);
        leave.onCustomViewHidden();
    }
}
