package com.pogoshowdown.app;

import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.util.Arrays;

/**
 * The game takes two thumbs at the bottom corners of the screen, which is where Android's
 * gestures live. So: no system bars, the first swipe in from an edge only brings them back for
 * a moment, and the side edges beside the controls belong to the game.
 */
public class MainActivity extends BridgeActivity {
    /** Android ignores anything past 200dp of gesture exclusion on each side */
    private static final int GUARD_TALL_DP = 200;
    private static final int GUARD_WIDE_DP = 48;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams attrs = getWindow().getAttributes();
            attrs.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(attrs);
        }
        immerse();
        View root = getWindow().getDecorView();
        root.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> guardEdges(v));
        // a stray swipe from the edge must not leave the game: Home still does
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                immerse();
            }
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        immerse();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) immerse();
    }

    private void immerse() {
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }

    private void guardEdges(View root) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return;
        float dp = getResources().getDisplayMetrics().density;
        int tall = Math.round(GUARD_TALL_DP * dp);
        int wide = Math.round(GUARD_WIDE_DP * dp);
        int w = root.getWidth();
        int h = root.getHeight();
        root.setSystemGestureExclusionRects(Arrays.asList(new Rect(0, h - tall, wide, h), new Rect(w - wide, h - tall, w, h)));
    }
}
