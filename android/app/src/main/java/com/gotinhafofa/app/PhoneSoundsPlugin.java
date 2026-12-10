package com.gotinhafofa.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.database.Cursor;
import android.media.AudioAttributes;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.HashSet;
import java.util.Set;

@CapacitorPlugin(name = "PhoneSounds")
public class PhoneSoundsPlugin extends Plugin {

    private Ringtone activeRingtone = null;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private Runnable stopPreviewRunnable = null;

    @PluginMethod
    public void listSystemSounds(PluginCall call) {
        JSArray sounds = new JSArray();
        Set<String> seenUris = new HashSet<>();

        try {
            Uri defaultNotif = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
            if (defaultNotif != null) {
                JSObject defObj = new JSObject();
                defObj.put("title", "Som padrão do celular");
                defObj.put("uri", defaultNotif.toString());
                defObj.put("kind", "default");
                sounds.put(defObj);
                seenUris.add(defaultNotif.toString());
            }
        } catch (Exception ignored) {}

        collectByType(RingtoneManager.TYPE_NOTIFICATION, "Notificação", 15, sounds, seenUris);
        collectByType(RingtoneManager.TYPE_ALARM, "Alarme", 10, sounds, seenUris);

        JSObject result = new JSObject();
        result.put("sounds", sounds);
        call.resolve(result);
    }

    private void collectByType(
        int type,
        String kindLabel,
        int limit,
        JSArray out,
        Set<String> seenUris
    ) {
        Cursor cursor = null;
        try {
            RingtoneManager manager = new RingtoneManager(getContext());
            manager.setType(type);
            cursor = manager.getCursor();
            int count = 0;
            while (cursor != null && cursor.moveToNext() && count < limit) {
                int pos = cursor.getPosition();
                String title = cursor.getString(RingtoneManager.TITLE_COLUMN_INDEX);
                Uri uri = manager.getRingtoneUri(pos);
                if (uri == null || title == null || title.trim().isEmpty()) continue;

                String uriStr = uri.toString();
                if (seenUris.contains(uriStr)) continue;
                seenUris.add(uriStr);

                JSObject item = new JSObject();
                item.put("title", title.trim());
                item.put("uri", uriStr);
                item.put("kind", kindLabel);
                out.put(item);
                count++;
            }
        } catch (Exception ignored) {
            // Alguns aparelhos restringem um dos tipos; retorna o que estiver disponível
        } finally {
            if (cursor != null && !cursor.isClosed()) {
                try {
                    cursor.close();
                } catch (Exception ignored) {}
            }
        }
    }

    @PluginMethod
    public void previewUri(PluginCall call) {
        String uriStr = call.getString("uri");
        stopActiveRingtone();

        try {
            Uri uri = (uriStr == null || uriStr.isEmpty())
                ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
                : Uri.parse(uriStr);

            if (uri == null) {
                call.reject("Som indisponível");
                return;
            }

            Ringtone ringtone = RingtoneManager.getRingtone(getContext(), uri);
            if (ringtone == null) {
                call.reject("Não foi possível carregar o toque");
                return;
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build();
                ringtone.setAudioAttributes(attrs);
            }

            activeRingtone = ringtone;
            ringtone.play();

            stopPreviewRunnable = this::stopActiveRingtone;
            mainHandler.postDelayed(stopPreviewRunnable, 2800);

            call.resolve();
        } catch (Exception ex) {
            call.reject("Erro ao tocar prévia: " + ex.getMessage());
        }
    }

    @PluginMethod
    public void stopPreview(PluginCall call) {
        stopActiveRingtone();
        call.resolve();
    }

    @PluginMethod
    public void ensureSoundChannel(PluginCall call) {
        String uriStr = call.getString("uri");
        String label = call.getString("label", "Lembretes Gotinha");

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            JSObject out = new JSObject();
            out.put("channelId", "default");
            call.resolve(out);
            return;
        }

        try {
            Uri soundUri = (uriStr == null || uriStr.isEmpty())
                ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
                : Uri.parse(uriStr);

            String key = soundUri != null ? soundUri.toString() : "default";
            String channelId = "gotinha_sys_" + Integer.toHexString(key.hashCode());

            NotificationManager manager =
                (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);

            if (manager != null && manager.getNotificationChannel(channelId) == null) {
                NotificationChannel channel = new NotificationChannel(
                    channelId,
                    "Gotinha • " + label,
                    NotificationManager.IMPORTANCE_HIGH
                );
                channel.enableVibration(true);
                channel.setDescription("Alarmes fofos de hidratação");

                if (soundUri != null) {
                    AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
                    channel.setSound(soundUri, attrs);
                }
                manager.createNotificationChannel(channel);
            }

            JSObject out = new JSObject();
            out.put("channelId", channelId);
            call.resolve(out);
        } catch (Exception ex) {
            call.reject("Falha ao configurar canal de áudio: " + ex.getMessage());
        }
    }

    private void stopActiveRingtone() {
        if (stopPreviewRunnable != null) {
            mainHandler.removeCallbacks(stopPreviewRunnable);
            stopPreviewRunnable = null;
        }
        if (activeRingtone != null) {
            try {
                if (activeRingtone.isPlaying()) {
                    activeRingtone.stop();
                }
            } catch (Exception ignored) {}
            activeRingtone = null;
        }
    }
}
