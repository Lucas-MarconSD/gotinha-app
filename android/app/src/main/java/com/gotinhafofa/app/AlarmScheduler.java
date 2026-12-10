package com.gotinhafofa.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import java.io.File;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Agenda alarmes reais com AlarmManager (setAlarmClock), guarda a lista para
 * reagendar depois de reiniciar o celular e registra quais alarmes já tocaram.
 */
public final class AlarmScheduler {

    static final String PREFS = "gotinha_alarm_prefs";
    static final String KEY_ITEMS = "scheduled_items";
    static final String KEY_FIRED = "fired_items";

    static final String ACTION_FIRE = "com.gotinhafofa.app.ALARM_FIRE";
    static final String ACTION_STOP = "com.gotinhafofa.app.ALARM_STOP";
    static final String ACTION_SNOOZE = "com.gotinhafofa.app.ALARM_SNOOZE";

    static final String EXTRA_ID = "notifId";
    static final String EXTRA_AT = "at";
    static final String EXTRA_ALARM_ID = "alarmId";
    static final String EXTRA_TIME = "alarmTime";
    static final String EXTRA_TITLE = "title";
    static final String EXTRA_BODY = "body";
    static final String EXTRA_SOUND = "sound";

    static final int SNOOZE_ID = 900001;
    static final int TEST_ID = 900002;
    private static final int SPECIAL_ID_START = 900000;
    private static final int SHOW_REQUEST_OFFSET = 500000;

    private AlarmScheduler() {}

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static synchronized JSONArray loadItems(Context ctx) {
        try {
            return new JSONArray(prefs(ctx).getString(KEY_ITEMS, "[]"));
        } catch (JSONException ex) {
            return new JSONArray();
        }
    }

    private static synchronized void saveItems(Context ctx, JSONArray items) {
        prefs(ctx).edit().putString(KEY_ITEMS, items.toString()).apply();
    }

    static boolean canScheduleExact(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        return am != null && am.canScheduleExactAlarms();
    }

    /** Troca todos os alarmes normais, preservando soneca/teste ainda pendentes. */
    static synchronized int replaceAll(Context ctx, JSONArray incoming) {
        long now = System.currentTimeMillis();
        JSONArray previous = loadItems(ctx);
        JSONArray next = new JSONArray();

        for (int i = 0; i < previous.length(); i++) {
            JSONObject item = previous.optJSONObject(i);
            if (item == null) continue;
            int id = item.optInt(EXTRA_ID, -1);
            cancel(ctx, id);
            if (id >= SPECIAL_ID_START && item.optLong(EXTRA_AT, 0) > now) {
                next.put(item);
            }
        }

        for (int i = 0; i < incoming.length(); i++) {
            JSONObject item = incoming.optJSONObject(i);
            if (item == null) continue;
            if (item.optLong(EXTRA_AT, 0) <= now) continue;
            next.put(item);
        }

        saveItems(ctx, next);
        int count = 0;
        for (int i = 0; i < next.length(); i++) {
            if (scheduleItem(ctx, next.optJSONObject(i))) count++;
        }
        return count;
    }

    /** Adiciona ou substitui um alarme pelo id (usado por soneca e teste). */
    static synchronized void upsert(Context ctx, JSONObject item) {
        int id = item.optInt(EXTRA_ID, -1);
        JSONArray items = loadItems(ctx);
        JSONArray next = new JSONArray();
        for (int i = 0; i < items.length(); i++) {
            JSONObject existing = items.optJSONObject(i);
            if (existing != null && existing.optInt(EXTRA_ID, -2) != id) next.put(existing);
        }
        next.put(item);
        saveItems(ctx, next);
        cancel(ctx, id);
        scheduleItem(ctx, item);
    }

    static synchronized void removeStored(Context ctx, int id) {
        JSONArray items = loadItems(ctx);
        JSONArray next = new JSONArray();
        for (int i = 0; i < items.length(); i++) {
            JSONObject existing = items.optJSONObject(i);
            if (existing != null && existing.optInt(EXTRA_ID, -2) != id) next.put(existing);
        }
        saveItems(ctx, next);
    }

    static synchronized void cancelAll(Context ctx) {
        JSONArray items = loadItems(ctx);
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item != null) cancel(ctx, item.optInt(EXTRA_ID, -1));
        }
        saveItems(ctx, new JSONArray());
    }

    /** Reagenda tudo que ainda está no futuro (após reiniciar ou atualizar o app). */
    static synchronized void rescheduleStored(Context ctx) {
        long now = System.currentTimeMillis();
        JSONArray items = loadItems(ctx);
        JSONArray keep = new JSONArray();
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null || item.optLong(EXTRA_AT, 0) <= now) continue;
            keep.put(item);
            scheduleItem(ctx, item);
        }
        saveItems(ctx, keep);
    }

    static Bundle toBundle(JSONObject item) {
        Bundle b = new Bundle();
        b.putInt(EXTRA_ID, item.optInt(EXTRA_ID, 0));
        b.putLong(EXTRA_AT, item.optLong(EXTRA_AT, 0));
        b.putString(EXTRA_ALARM_ID, item.optString(EXTRA_ALARM_ID, ""));
        b.putString(EXTRA_TIME, item.optString(EXTRA_TIME, ""));
        b.putString(EXTRA_TITLE, item.optString(EXTRA_TITLE, "Gotinha 💧"));
        b.putString(EXTRA_BODY, item.optString(EXTRA_BODY, "Hora de beber água, meu bem!"));
        b.putString(EXTRA_SOUND, item.optString(EXTRA_SOUND, "bell"));
        return b;
    }

    private static Intent fireIntent(Context ctx) {
        return new Intent(ctx, AlarmReceiver.class).setAction(ACTION_FIRE);
    }

    static boolean scheduleItem(Context ctx, JSONObject item) {
        if (item == null) return false;
        int id = item.optInt(EXTRA_ID, -1);
        long at = item.optLong(EXTRA_AT, 0);
        if (id < 0 || at <= System.currentTimeMillis()) return false;

        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        if (am == null) return false;

        Intent intent = fireIntent(ctx).putExtras(toBundle(item));
        PendingIntent firePi = PendingIntent.getBroadcast(
            ctx,
            id,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        if (canScheduleExact(ctx)) {
            try {
                Intent show = new Intent(ctx, MainActivity.class)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                PendingIntent showPi = PendingIntent.getActivity(
                    ctx,
                    SHOW_REQUEST_OFFSET + id,
                    show,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, showPi), firePi);
                return true;
            } catch (SecurityException ignored) {
                // Cai no agendamento aproximado abaixo
            }
        }

        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, firePi);
        return true;
    }

    static void cancel(Context ctx, int id) {
        if (id < 0) return;
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(
            ctx,
            id,
            fireIntent(ctx),
            PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
        );
        if (pi != null) {
            if (am != null) am.cancel(pi);
            pi.cancel();
        }
    }

    static synchronized void recordFired(Context ctx, String alarmId, long at) {
        if (alarmId == null || alarmId.isEmpty()) return;
        try {
            JSONArray fired = new JSONArray(prefs(ctx).getString(KEY_FIRED, "[]"));
            JSONObject entry = new JSONObject();
            entry.put(EXTRA_ALARM_ID, alarmId);
            entry.put(EXTRA_AT, at);
            fired.put(entry);
            JSONArray trimmed = new JSONArray();
            int start = Math.max(0, fired.length() - 50);
            for (int i = start; i < fired.length(); i++) trimmed.put(fired.get(i));
            prefs(ctx).edit().putString(KEY_FIRED, trimmed.toString()).apply();
        } catch (JSONException ignored) {}
    }

    static synchronized JSONArray consumeFired(Context ctx) {
        JSONArray fired;
        try {
            fired = new JSONArray(prefs(ctx).getString(KEY_FIRED, "[]"));
        } catch (JSONException ex) {
            fired = new JSONArray();
        }
        prefs(ctx).edit().putString(KEY_FIRED, "[]").apply();
        return fired;
    }

    static File customSoundFile(Context ctx, String id) {
        String safe = id == null ? "" : id.replaceAll("[^A-Za-z0-9_-]", "");
        File dir = new File(ctx.getFilesDir(), "alarm_sounds");
        if (!dir.exists()) dir.mkdirs();
        return new File(dir, safe + ".audio");
    }
}
