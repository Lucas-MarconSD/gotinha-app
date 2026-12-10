package com.gotinhafofa.app;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PhoneSoundsPlugin.class);
        registerPlugin(BluetoothSyncPlugin.class);
        registerPlugin(AlarmClockPlugin.class);
        super.onCreate(savedInstanceState);
        applyAlarmWindowFlags(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        applyAlarmWindowFlags(intent);
    }

    /** Mostra o app por cima da tela de bloqueio enquanto o alarme toca. */
    private void applyAlarmWindowFlags(Intent intent) {
        if (intent == null) return;
        boolean fromAlarm = intent.getBooleanExtra(AlarmRingService.EXTRA_OPEN_RINGING, false);
        if (!fromAlarm || AlarmRingService.currentAlarm == null) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            );
        }
    }

    void clearAlarmWindowFlags() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(false);
            setTurnScreenOn(false);
        } else {
            getWindow().clearFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            );
        }
    }
}
