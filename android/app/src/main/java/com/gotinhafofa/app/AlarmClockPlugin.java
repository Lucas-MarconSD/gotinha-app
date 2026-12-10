package com.gotinhafofa.app;

import android.app.NotificationManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.util.Base64;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import org.json.JSONArray;
import org.json.JSONObject;

/** Ponte entre o app (JS) e o motor nativo de alarmes da Gotinha. */
@CapacitorPlugin(name = "AlarmClock")
public class AlarmClockPlugin extends Plugin {

    private static volatile AlarmClockPlugin instance;

    @Override
    public void load() {
        instance = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (instance == this) instance = null;
        super.handleOnDestroy();
    }

    static JSObject toJs(Bundle b) {
        JSObject out = new JSObject();
        if (b == null) return out;
        out.put("id", b.getInt(AlarmScheduler.EXTRA_ID, 0));
        out.put("at", b.getLong(AlarmScheduler.EXTRA_AT, 0));
        out.put("alarmId", b.getString(AlarmScheduler.EXTRA_ALARM_ID, ""));
        out.put("alarmTime", b.getString(AlarmScheduler.EXTRA_TIME, ""));
        out.put("title", b.getString(AlarmScheduler.EXTRA_TITLE, ""));
        out.put("body", b.getString(AlarmScheduler.EXTRA_BODY, ""));
        out.put("sound", b.getString(AlarmScheduler.EXTRA_SOUND, "bell"));
        return out;
    }

    static void dispatchRinging(Bundle extras) {
        AlarmClockPlugin p = instance;
        if (p != null) p.notifyListeners("alarmRinging", toJs(extras), true);
    }

    static void dispatchStopped() {
        AlarmClockPlugin p = instance;
        if (p != null) p.notifyListeners("alarmStopped", new JSObject(), false);
    }

    private JSONObject itemFromCall(JSONObject src, int id, long at) throws Exception {
        JSONObject item = new JSONObject();
        item.put(AlarmScheduler.EXTRA_ID, id);
        item.put(AlarmScheduler.EXTRA_AT, at);
        item.put(AlarmScheduler.EXTRA_ALARM_ID, src.optString("alarmId", ""));
        item.put(AlarmScheduler.EXTRA_TIME, src.optString("alarmTime", ""));
        item.put(AlarmScheduler.EXTRA_TITLE, src.optString("title", "Gotinha 💧"));
        item.put(AlarmScheduler.EXTRA_BODY, src.optString("body", "Hora de beber água, meu bem!"));
        item.put(AlarmScheduler.EXTRA_SOUND, src.optString("sound", "bell"));
        return item;
    }

    @PluginMethod
    public void scheduleAll(PluginCall call) {
        try {
            JSArray alarms = call.getArray("alarms", new JSArray());
            JSONArray items = new JSONArray();
            for (int i = 0; i < alarms.length(); i++) {
                JSONObject src = alarms.optJSONObject(i);
                if (src == null) continue;
                int id = src.optInt("id", -1);
                long at = src.optLong("at", 0);
                if (id < 0 || at <= 0) continue;
                items.put(itemFromCall(src, id, at));
            }
            int count = AlarmScheduler.replaceAll(getContext(), items);
            JSObject out = new JSObject();
            out.put("scheduled", count);
            out.put("exact", AlarmScheduler.canScheduleExact(getContext()));
            call.resolve(out);
        } catch (Exception ex) {
            call.reject("Não foi possível agendar os alarmes: " + ex.getMessage());
        }
    }

    @PluginMethod
    public void cancelAll(PluginCall call) {
        AlarmScheduler.cancelAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void snooze(PluginCall call) {
        try {
            int minutes = call.getInt("minutes", 10);
            long at = System.currentTimeMillis() + Math.max(1, minutes) * 60_000L;
            AlarmScheduler.upsert(getContext(), itemFromCall(call.getData(), AlarmScheduler.SNOOZE_ID, at));
            AlarmRingService.stop(getContext());
            call.resolve();
        } catch (Exception ex) {
            call.reject("Não foi possível adiar o alarme.");
        }
    }

    @PluginMethod
    public void testAlarm(PluginCall call) {
        try {
            int seconds = call.getInt("seconds", 5);
            long at = System.currentTimeMillis() + Math.max(2, seconds) * 1000L;
            AlarmScheduler.upsert(getContext(), itemFromCall(call.getData(), AlarmScheduler.TEST_ID, at));
            JSObject out = new JSObject();
            out.put("exact", AlarmScheduler.canScheduleExact(getContext()));
            call.resolve(out);
        } catch (Exception ex) {
            call.reject("Não foi possível testar o alarme.");
        }
    }

    @PluginMethod
    public void stopRinging(PluginCall call) {
        AlarmRingService.stop(getContext());
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> {
                if (getActivity() instanceof MainActivity) {
                    ((MainActivity) getActivity()).clearAlarmWindowFlags();
                }
            });
        }
        call.resolve();
    }

    @PluginMethod
    public void getRingingAlarm(PluginCall call) {
        Bundle current = AlarmRingService.currentAlarm;
        JSObject out = new JSObject();
        out.put("ringing", current != null);
        if (current != null) out.put("alarm", toJs(current));
        call.resolve(out);
    }

    @PluginMethod
    public void consumeFiredAlarms(PluginCall call) {
        JSONArray fired = AlarmScheduler.consumeFired(getContext());
        JSArray arr = new JSArray();
        for (int i = 0; i < fired.length(); i++) {
            JSONObject item = fired.optJSONObject(i);
            if (item == null) continue;
            JSObject entry = new JSObject();
            entry.put("alarmId", item.optString(AlarmScheduler.EXTRA_ALARM_ID, ""));
            entry.put("at", item.optLong(AlarmScheduler.EXTRA_AT, 0));
            arr.put(entry);
        }
        JSObject out = new JSObject();
        out.put("fired", arr);
        call.resolve(out);
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject out = new JSObject();
        out.put("exactAllowed", AlarmScheduler.canScheduleExact(getContext()));
        out.put("notificationsEnabled", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        boolean fullScreen = true;
        if (Build.VERSION.SDK_INT >= 34) {
            NotificationManager nm = getContext().getSystemService(NotificationManager.class);
            fullScreen = nm != null && nm.canUseFullScreenIntent();
        }
        out.put("fullScreenAllowed", fullScreen);
        call.resolve(out);
    }

    @PluginMethod
    public void openExactAlarmSettings(PluginCall call) {
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            }
            intent.setData(Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception ex) {
            call.reject("Não foi possível abrir as configurações.");
        }
    }

    @PluginMethod
    public void hasCustomSound(PluginCall call) {
        File file = AlarmScheduler.customSoundFile(getContext(), call.getString("id", ""));
        JSObject out = new JSObject();
        out.put("exists", file.exists() && file.length() > 0);
        call.resolve(out);
    }

    @PluginMethod
    public void saveCustomSound(PluginCall call) {
        String id = call.getString("id", "");
        String base64 = call.getString("base64", "");
        if (id.isEmpty() || base64.isEmpty()) {
            call.reject("Áudio inválido.");
            return;
        }
        try {
            byte[] data = Base64.decode(base64, Base64.DEFAULT);
            File file = AlarmScheduler.customSoundFile(getContext(), id);
            try (FileOutputStream fos = new FileOutputStream(file)) {
                fos.write(data);
            }
            call.resolve();
        } catch (Exception ex) {
            call.reject("Não foi possível salvar o áudio para o alarme.");
        }
    }
}
