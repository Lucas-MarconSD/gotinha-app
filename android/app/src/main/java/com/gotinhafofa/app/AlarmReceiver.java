package com.gotinhafofa.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import org.json.JSONException;
import org.json.JSONObject;

/** Recebe o disparo do alarme e as ações "Parar" / "Soneca" da notificação. */
public class AlarmReceiver extends BroadcastReceiver {

    private static final long SNOOZE_MS = 10 * 60 * 1000L;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        Bundle extras = intent.getExtras() != null ? intent.getExtras() : new Bundle();

        if (AlarmScheduler.ACTION_FIRE.equals(action)) {
            int id = extras.getInt(AlarmScheduler.EXTRA_ID, -1);
            AlarmScheduler.removeStored(context, id);
            AlarmScheduler.recordFired(
                context,
                extras.getString(AlarmScheduler.EXTRA_ALARM_ID),
                extras.getLong(AlarmScheduler.EXTRA_AT, System.currentTimeMillis())
            );
            AlarmRingService.start(context, extras);
            return;
        }

        if (AlarmScheduler.ACTION_STOP.equals(action)) {
            AlarmRingService.stop(context);
            return;
        }

        if (AlarmScheduler.ACTION_SNOOZE.equals(action)) {
            scheduleSnooze(context, extras, SNOOZE_MS);
            AlarmRingService.stop(context);
        }
    }

    static void scheduleSnooze(Context context, Bundle extras, long delayMs) {
        try {
            JSONObject item = new JSONObject();
            item.put(AlarmScheduler.EXTRA_ID, AlarmScheduler.SNOOZE_ID);
            item.put(AlarmScheduler.EXTRA_AT, System.currentTimeMillis() + delayMs);
            item.put(AlarmScheduler.EXTRA_ALARM_ID, extras.getString(AlarmScheduler.EXTRA_ALARM_ID, ""));
            item.put(AlarmScheduler.EXTRA_TIME, extras.getString(AlarmScheduler.EXTRA_TIME, ""));
            item.put(AlarmScheduler.EXTRA_TITLE, "Gotinha 💧 (Soneca)");
            item.put(
                AlarmScheduler.EXTRA_BODY,
                extras.getString(AlarmScheduler.EXTRA_BODY, "Hora de beber água, meu bem!")
            );
            item.put(AlarmScheduler.EXTRA_SOUND, extras.getString(AlarmScheduler.EXTRA_SOUND, "bell"));
            AlarmScheduler.upsert(context, item);
        } catch (JSONException ignored) {}
    }
}
