package com.gotinhafofa.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothServerSocket;
import android.bluetooth.BluetoothSocket;
import android.content.Intent;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(
    name = "BluetoothSync",
    permissions = {
        @Permission(
            strings = {
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.BLUETOOTH_SCAN
            },
            alias = BluetoothSyncPlugin.BT_ALIAS
        )
    }
)
public class BluetoothSyncPlugin extends Plugin {

    static final String BT_ALIAS = "bluetooth";
    private static final String SERVICE_NAME = "GotinhaSync";
    private static final UUID SYNC_UUID = UUID.fromString("7b8f9c20-5e1d-4c88-9b3a-6f2d8a4b1e07");
    private static final int MAX_PAYLOAD_BYTES = 2 * 1024 * 1024;

    private volatile String latestLocalPayload = "{}";
    private volatile boolean serverRunning = false;
    private BluetoothServerSocket serverSocket = null;
    private Thread acceptThread = null;
    private final ExecutorService clientExecutor = Executors.newSingleThreadExecutor();

    private BluetoothAdapter getBluetoothAdapter() {
        BluetoothManager manager = getContext().getSystemService(BluetoothManager.class);
        return manager != null ? manager.getAdapter() : null;
    }

    private boolean hasBluetoothPermissions() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            return true;
        }
        return getPermissionState(BT_ALIAS) == PermissionState.GRANTED;
    }

    @PluginMethod
    public void setLocalPayload(PluginCall call) {
        String payload = call.getString("payload");
        if (payload != null && !payload.isEmpty()) {
            latestLocalPayload = payload;
        }
        call.resolve();
    }

    @PluginMethod
    public void listPairedDevices(PluginCall call) {
        if (!hasBluetoothPermissions()) {
            requestPermissionForAlias(BT_ALIAS, call, "listDevicesPermissionCallback");
            return;
        }
        resolvePairedDevices(call);
    }

    @PermissionCallback
    private void listDevicesPermissionCallback(PluginCall call) {
        if (!hasBluetoothPermissions()) {
            call.reject("Permissão de Bluetooth negada.");
            return;
        }
        resolvePairedDevices(call);
    }

    @SuppressLint("MissingPermission")
    private void resolvePairedDevices(PluginCall call) {
        BluetoothAdapter adapter = getBluetoothAdapter();
        if (adapter == null) {
            call.reject("Este aparelho não possui Bluetooth.");
            return;
        }
        if (!adapter.isEnabled()) {
            JSObject out = new JSObject();
            out.put("enabled", false);
            out.put("devices", new JSArray());
            call.resolve(out);
            return;
        }

        JSArray devicesArr = new JSArray();
        Set<BluetoothDevice> bonded = adapter.getBondedDevices();
        if (bonded != null) {
            for (BluetoothDevice device : bonded) {
                JSObject item = new JSObject();
                String name = device.getName();
                item.put("name", (name != null && !name.trim().isEmpty()) ? name.trim() : "Aparelho pareado");
                item.put("address", device.getAddress());
                devicesArr.put(item);
            }
        }

        JSObject out = new JSObject();
        out.put("enabled", true);
        out.put("devices", devicesArr);
        call.resolve(out);
    }

    @PluginMethod
    public void startServer(PluginCall call) {
        String payload = call.getString("payload");
        if (payload != null && !payload.isEmpty()) {
            latestLocalPayload = payload;
        }

        boolean silent = Boolean.TRUE.equals(call.getBoolean("silent", false));
        if (!hasBluetoothPermissions()) {
            if (silent) {
                JSObject out = new JSObject();
                out.put("listening", false);
                out.put("enabled", false);
                call.resolve(out);
                return;
            }
            requestPermissionForAlias(BT_ALIAS, call, "startServerPermissionCallback");
            return;
        }
        doStartServer(call);
    }

    @PermissionCallback
    private void startServerPermissionCallback(PluginCall call) {
        if (!hasBluetoothPermissions()) {
            call.reject("Permissão de Bluetooth negada.");
            return;
        }
        doStartServer(call);
    }

    @SuppressLint("MissingPermission")
    private void doStartServer(PluginCall call) {
        BluetoothAdapter adapter = getBluetoothAdapter();
        if (adapter == null) {
            call.reject("Este aparelho não possui Bluetooth.");
            return;
        }
        if (!adapter.isEnabled()) {
            JSObject out = new JSObject();
            out.put("listening", false);
            out.put("enabled", false);
            call.resolve(out);
            return;
        }

        if (serverRunning && serverSocket != null) {
            JSObject out = new JSObject();
            out.put("listening", true);
            out.put("enabled", true);
            call.resolve(out);
            return;
        }

        stopServerInternal();

        try {
            serverSocket = adapter.listenUsingRfcommWithServiceRecord(SERVICE_NAME, SYNC_UUID);
            serverRunning = true;

            acceptThread = new Thread(() -> {
                while (serverRunning && serverSocket != null) {
                    BluetoothSocket client = null;
                    try {
                        client = serverSocket.accept();
                        if (client != null) {
                            handleIncomingConnection(client);
                        }
                    } catch (IOException ex) {
                        if (!serverRunning) break;
                    } finally {
                        if (client != null) {
                            try {
                                client.close();
                            } catch (IOException ignored) {}
                        }
                    }
                }
            }, "GotinhaBtServer");
            acceptThread.setDaemon(true);
            acceptThread.start();

            JSObject out = new JSObject();
            out.put("listening", true);
            out.put("enabled", true);
            call.resolve(out);
        } catch (IOException ex) {
            stopServerInternal();
            call.reject("Não foi possível abrir canal Bluetooth: " + ex.getMessage());
        }
    }

    private void handleIncomingConnection(BluetoothSocket socket) {
        try {
            DataInputStream input = new DataInputStream(socket.getInputStream());
            DataOutputStream output = new DataOutputStream(socket.getOutputStream());

            String incomingPayload = readFrame(input);
            writeFrame(output, latestLocalPayload);

            JSObject event = new JSObject();
            event.put("payload", incomingPayload);
            notifyListeners("syncPayloadReceived", event);
        } catch (IOException ignored) {
            // Conexão interrompida antes de finalizar a troca
        }
    }

    @PluginMethod
    public void stopServer(PluginCall call) {
        stopServerInternal();
        call.resolve();
    }

    @PluginMethod
    public void openBluetoothSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_BLUETOOTH_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception ex) {
            call.reject("Não foi possível abrir as configurações de Bluetooth.");
        }
    }

    @PluginMethod
    public void syncWithDevice(PluginCall call) {
        String address = call.getString("address");
        String payload = call.getString("payload");
        if (address == null || address.trim().isEmpty()) {
            call.reject("Endereço Bluetooth inválido.");
            return;
        }
        if (payload != null && !payload.isEmpty()) {
            latestLocalPayload = payload;
        }

        if (!hasBluetoothPermissions()) {
            requestPermissionForAlias(BT_ALIAS, call, "syncDevicePermissionCallback");
            return;
        }
        doSyncWithDevice(call, address.trim(), latestLocalPayload);
    }

    @PermissionCallback
    private void syncDevicePermissionCallback(PluginCall call) {
        if (!hasBluetoothPermissions()) {
            call.reject("Permissão de Bluetooth negada.");
            return;
        }
        String address = call.getString("address", "");
        String payload = call.getString("payload", latestLocalPayload);
        doSyncWithDevice(call, address.trim(), payload);
    }

    @SuppressLint("MissingPermission")
    private void doSyncWithDevice(PluginCall call, String address, String payload) {
        BluetoothAdapter adapter = getBluetoothAdapter();
        if (adapter == null || !adapter.isEnabled()) {
            call.reject("Ligue o Bluetooth antes de sincronizar.");
            return;
        }

        clientExecutor.execute(() -> {
            BluetoothSocket socket = null;
            try {
                try {
                    adapter.cancelDiscovery();
                } catch (Exception ignored) {}

                BluetoothDevice device = adapter.getRemoteDevice(address);
                socket = device.createRfcommSocketToServiceRecord(SYNC_UUID);
                socket.connect();

                DataOutputStream output = new DataOutputStream(socket.getOutputStream());
                DataInputStream input = new DataInputStream(socket.getInputStream());

                writeFrame(output, payload);
                String remotePayload = readFrame(input);

                JSObject result = new JSObject();
                result.put("remotePayload", remotePayload);
                call.resolve(result);
            } catch (Exception ex) {
                call.reject(
                    "Não conectou no outro aparelho. Confira se o app Gotinha está aberto nele e se os dois já estão pareados no Bluetooth."
                );
            } finally {
                if (socket != null) {
                    try {
                        socket.close();
                    } catch (IOException ignored) {}
                }
            }
        });
    }

    private static void writeFrame(DataOutputStream output, String text) throws IOException {
        byte[] bytes = (text != null ? text : "{}").getBytes(StandardCharsets.UTF_8);
        if (bytes.length > MAX_PAYLOAD_BYTES) {
            throw new IOException("Dados excedem o limite permitido.");
        }
        output.writeInt(bytes.length);
        output.write(bytes);
        output.flush();
    }

    private static String readFrame(DataInputStream input) throws IOException {
        int len = input.readInt();
        if (len < 0 || len > MAX_PAYLOAD_BYTES) {
            throw new IOException("Tamanho de mensagem inválido.");
        }
        byte[] buf = new byte[len];
        input.readFully(buf);
        return new String(buf, StandardCharsets.UTF_8);
    }

    private void stopServerInternal() {
        serverRunning = false;
        if (serverSocket != null) {
            try {
                serverSocket.close();
            } catch (IOException ignored) {}
            serverSocket = null;
        }
        acceptThread = null;
    }

    @Override
    protected void handleOnDestroy() {
        stopServerInternal();
        clientExecutor.shutdownNow();
        super.handleOnDestroy();
    }
}
