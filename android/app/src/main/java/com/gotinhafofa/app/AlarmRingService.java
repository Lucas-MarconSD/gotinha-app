package com.gotinhafofa.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import java.io.File;

/**
 * Toca o alarme de verdade: som em loop no volume de ALARME (funciona mesmo com o
 * celular no silencioso/vibrar), vibração e notificação de tela cheia com botões.
 */
public class AlarmRingService extends Service {

    static final String CHANNEL_ID = "gotinha_alarm_ring_v1";
    static final String FALLBACK_CHANNEL_ID = "gotinha_alarm_fallback_v1";
    static final int NOTIF_ID = 4242;
    static final String EXTRA_OPEN_RINGING = "gotinhaAlarmRinging";
    private static final long MAX_RING_MS = 60_000L;

    static volatile Bundle currentAlarm = null;

    private MediaPlayer player;
    private Vibrator vibrator;
    private PowerManager.WakeLock wakeLock;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable timeoutRunnable = this::onRingTimeout;

    static void start(Context ctx, Bundle extras) {
        Intent intent = new Intent(ctx, AlarmRingService.class)
            .setAction(AlarmScheduler.ACTION_FIRE)
            .putExtras(extras);
        try {
            ContextCompat.startForegroundService(ctx, intent);
        } catch (Exception ex) {
            postFallbackNotification(ctx, extras);
        }
    }

    static void stop(Context ctx) {
        currentAlarm = null;
        ctx.stopService(new Intent(ctx, AlarmRingService.class));
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm != null) nm.cancel(NOTIF_ID);
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            stopSelf();
            return START_NOT_STICKY;
        }

        Bundle extras = intent.getExtras() != null ? intent.getExtras() : new Bundle();
        ensureChannels(this);
        Notification notification = buildRingingNotification(this, extras);

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIF_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(NOTIF_ID, notification);
            }
        } catch (Exception ex) {
            postFallbackNotification(this, extras);
            stopSelf();
            return START_NOT_STICKY;
        }

        stopPlayback();
        currentAlarm = extras;
        acquireWakeLock();
        startSound(extras.getString(AlarmScheduler.EXTRA_SOUND, "bell"));
        startVibration();

        handler.removeCallbacks(timeoutRunnable);
        handler.postDelayed(timeoutRunnable, MAX_RING_MS);

        AlarmClockPlugin.dispatchRinging(extras);
        return START_NOT_STICKY;
    }

    private void onRingTimeout() {
        Bundle extras = currentAlarm;
        stopPlayback();
        currentAlarm = null;
        try {
            stopForeground(STOP_FOREGROUND_DETACH);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null && extras != null) {
                nm.notify(NOTIF_ID, buildMissedNotification(this, extras));
            }
        } catch (Exception ignored) {}
        AlarmClockPlugin.dispatchStopped();
        stopSelf();
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(timeoutRunnable);
        stopPlayback();
        currentAlarm = null;
        AlarmClockPlugin.dispatchStopped();
        super.onDestroy();
    }

    private void acquireWakeLock() {
        try {
            PowerManager pm = getSystemService(PowerManager.class);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Gotinha:AlarmRing");
                wakeLock.acquire(MAX_RING_MS + 5_000L);
            }
        } catch (Exception ignored) {}
    }

    private Uri resolveSoundUri(String sound) {
        String value = (sound == null || sound.isEmpty()) ? "bell" : sound;

        if (value.equals("bell") || value.equals("droplet") || value.equals("lullaby")) {
            int resId = getResources().getIdentifier(value, "raw", getPackageName());
            if (resId != 0) return Uri.parse("android.resource://" + getPackageName() + "/" + resId);
        }

        if (value.startsWith("system:")) {
            String uri = value.substring(7);
            if (!uri.isEmpty()) return Uri.parse(uri);
        }

        if (value.startsWith("custom:")) {
            File file = AlarmScheduler.customSoundFile(this, value.substring(7));
            if (file.exists() && file.length() > 0) return Uri.fromFile(file);
        }

        return defaultAlarmUri();
    }

    private Uri defaultAlarmUri() {
        Uri uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (uri == null) uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        if (uri == null) uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        return uri;
    }

    private void startSound(String sound) {
        if (tryPlay(resolveSoundUri(sound))) return;
        if (tryPlay(defaultAlarmUri())) return;
        int bellId = getResources().getIdentifier("bell", "raw", getPackageName());
        if (bellId != 0) tryPlay(Uri.parse("android.resource://" + getPackageName() + "/" + bellId));
    }

    private boolean tryPlay(Uri uri) {
        if (uri == null) return false;
        MediaPlayer mp = new MediaPlayer();
        try {
            mp.setAudioAttributes(
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            );
            mp.setDataSource(this, uri);
            mp.setLooping(true);
            mp.prepare();
            mp.start();
            player = mp;
            return true;
        } catch (Exception ex) {
            try {
                mp.release();
            } catch (Exception ignored) {}
            return false;
        }
    }

    private void startVibration() {
        try {
            vibrator = getSystemService(Vibrator.class);
            if (vibrator == null || !vibrator.hasVibrator()) return;
            long[] pattern = new long[] { 0, 700, 600 };
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0), attrs);
            } else {
                vibrator.vibrate(pattern, 0, attrs);
            }
        } catch (Exception ignored) {}
    }

    private void stopPlayback() {
        if (player != null) {
            try {
                if (player.isPlaying()) player.stop();
            } catch (Exception ignored) {}
            try {
                player.release();
            } catch (Exception ignored) {}
            player = null;
        }
        if (vibrator != null) {
            try {
                vibrator.cancel();
            } catch (Exception ignored) {}
            vibrator = null;
        }
        if (wakeLock != null) {
            try {
                if (wakeLock.isHeld()) wakeLock.release();
            } catch (Exception ignored) {}
            wakeLock = null;
        }
    }

    static void ensureChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return;

        if (nm.getNotificationChannel(CHANNEL_ID) == null) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Alarmes tocando",
                NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("Alarme da Gotinha tocando agora");
            channel.setSound(null, null); // O som toca pelo próprio serviço, no volume de alarme
            channel.enableVibration(false);
            channel.setBypassDnd(true);
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(channel);
        }

        if (nm.getNotificationChannel(FALLBACK_CHANNEL_ID) == null) {
            NotificationChannel fallback = new NotificationChannel(
                FALLBACK_CHANNEL_ID,
                "Alarmes (reserva)",
                NotificationManager.IMPORTANCE_HIGH
            );
            fallback.setDescription("Usado se o Android bloquear o alarme em tela cheia");
            Uri sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
            if (sound == null) sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
            fallback.setSound(
                sound,
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            );
            fallback.enableVibration(true);
            fallback.setBypassDnd(true);
            fallback.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(fallback);
        }
    }

    private static PendingIntent openAppIntent(Context ctx) {
        Intent open = new Intent(ctx, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .putExtra(EXTRA_OPEN_RINGING, true);
        return PendingIntent.getActivity(
            ctx,
            4243,
            open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static NotificationCompat.Builder baseBuilder(Context ctx, String channelId, Bundle extras) {
        String title = extras.getString(AlarmScheduler.EXTRA_TITLE, "Gotinha 💧");
        String body = extras.getString(AlarmScheduler.EXTRA_BODY, "Hora de beber água, meu bem!");
        return new NotificationCompat.Builder(ctx, channelId)
            .setSmallIcon(R.drawable.ic_stat_gotinha)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(openAppIntent(ctx));
    }

    static Notification buildRingingNotification(Context ctx, Bundle extras) {
        PendingIntent stopPi = PendingIntent.getBroadcast(
            ctx,
            4244,
            new Intent(ctx, AlarmReceiver.class).setAction(AlarmScheduler.ACTION_STOP),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        PendingIntent snoozePi = PendingIntent.getBroadcast(
            ctx,
            4245,
            new Intent(ctx, AlarmReceiver.class).setAction(AlarmScheduler.ACTION_SNOOZE).putExtras(extras),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        return baseBuilder(ctx, CHANNEL_ID, extras)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setOngoing(true)
            .setAutoCancel(false)
            .setFullScreenIntent(openAppIntent(ctx), true)
            .addAction(0, "💧 Parar", stopPi)
            .addAction(0, "😴 Soneca 10 min", snoozePi)
            .build();
    }

    static Notification buildMissedNotification(Context ctx, Bundle extras) {
        return baseBuilder(ctx, CHANNEL_ID, extras)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setSubText("Lembrete de água 💙")
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .build();
    }

    static void postFallbackNotification(Context ctx, Bundle extras) {
        try {
            ensureChannels(ctx);
            Notification n = baseBuilder(ctx, FALLBACK_CHANNEL_ID, extras)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setAutoCancel(true)
                .setFullScreenIntent(openAppIntent(ctx), true)
                .build();
            n.flags |= Notification.FLAG_INSISTENT; // Repete o som até ela tocar na notificação
            NotificationManager nm = ctx.getSystemService(NotificationManager.class);
            if (nm != null) nm.notify(NOTIF_ID, n);
        } catch (Exception ignored) {}
    }
}
