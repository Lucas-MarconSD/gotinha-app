(() => {
  'use strict';

  const STORAGE_KEY = 'gotinha_fofa_state_v1';
  const TOMBSTONE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
  const RING_CIRCUMFERENCE = 2 * Math.PI * 92; // r=92 -> ~578.05

  const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const MONTHS_PT = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const CATEGORIES = {
    all: { label: 'Tudo', emoji: '✨' },
    autocuidado: { label: 'Autocuidado', emoji: '🌸' },
    saude: { label: 'Saúde & Água', emoji: '💧' },
    estudos: { label: 'Estudos / Trabalho', emoji: '📚' },
    lazer: { label: 'Lazer & Amor', emoji: '💖' },
    compromissos: { label: 'Compromissos', emoji: '🎀' }
  };

  const SOUND_LABELS = {
    bell: 'Sininho doce',
    droplet: 'Gotinha mágica',
    lullaby: 'Melodia carinhosa',
    system: 'Som do celular'
  };

  const LOVE_NOTES = [
    'Um golinho de água deixa seu dia mais leve 💙',
    'Você merece cuidado, descanso e muita hidratação 🌸',
    'Sua pele, sua energia e seu coração agradecem ✨',
    'Cada copinho é um abraço de carinho em você 💜',
    'Não esqueça: você é incrível e merece se cuidar 💖',
    'Pequenos hábitos constroem dias maravilhosos 🦋'
  ];

  // Utilitários de data local (evita desvios de fuso horário UTC)
  function toDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(date, offset) {
    const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    copy.setDate(copy.getDate() + offset);
    return copy;
  }

  function getStartOfWeek(date) {
    const day = date.getDay(); // 0 (Dom) - 6 (Sáb)
    return addDays(date, -day);
  }

  function formatMl(ml) {
    return `${ml.toLocaleString('pt-BR')} ml`;
  }

  function formatLiters(ml) {
    const liters = (ml / 1000).toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2
    });
    return `${liters} L`;
  }

  function createId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function createDefaultState() {
    const today = new Date();
    const todayKey = toDateKey(today);
    const tomorrowKey = toDateKey(addDays(today, 1));
    const twoDaysKey = toDateKey(addDays(today, 2));

    const nowTs = Date.now();
    return {
      profile: {
        name: 'meu bem',
        dailyGoalMl: 2200,
        updatedAt: nowTs
      },
      waterLogsByDate: {
        [todayKey]: []
      },
      alarms: [
        {
          id: 'al_1',
          time: '08:30',
          label: 'Bom dia! Primeiro copo de água 💧',
          days: [0, 1, 2, 3, 4, 5, 6],
          sound: 'bell',
          enabled: true
        },
        {
          id: 'al_2',
          time: '11:00',
          label: 'Pausa fofa para hidratar ✨',
          days: [1, 2, 3, 4, 5],
          sound: 'droplet',
          enabled: true
        },
        {
          id: 'al_3',
          time: '14:30',
          label: 'Hora da água da tarde 🌸',
          days: [0, 1, 2, 3, 4, 5, 6],
          sound: 'lullaby',
          enabled: true
        },
        {
          id: 'al_4',
          time: '17:30',
          label: 'Quase lá! Mais um golinho 💜',
          days: [0, 1, 2, 3, 4, 5, 6],
          sound: 'droplet',
          enabled: true
        },
        {
          id: 'al_5',
          time: '20:30',
          label: 'Água leve antes de relaxar 🌙',
          days: [0, 1, 2, 3, 4, 5, 6],
          sound: 'lullaby',
          enabled: false
        }
      ],
      events: [
        {
          id: 'ev_1',
          title: 'Skincare da manhã + primeiro copo',
          date: todayKey,
          start: '08:30',
          end: '09:00',
          category: 'autocuidado',
          notes: 'Protetor solar e água fresquinha 🌸',
          repeatWeekly: true,
          done: false,
          completedDates: []
        },
        {
          id: 'ev_2',
          title: 'Encher a garrafinha de 500 ml',
          date: todayKey,
          start: '13:30',
          end: '',
          category: 'saude',
          notes: 'Deixar pertinho da mesa para lembrar',
          repeatWeekly: false,
          done: false,
          completedDates: []
        },
        {
          id: 'ev_3',
          title: 'Momento relax & chazinho',
          date: todayKey,
          start: '19:30',
          end: '20:15',
          category: 'lazer',
          notes: 'Sem pressa, só carinho e descanso 💖',
          repeatWeekly: false,
          done: false,
          completedDates: []
        },
        {
          id: 'ev_4',
          title: 'Organizar metas da semana',
          date: tomorrowKey,
          start: '10:00',
          end: '10:45',
          category: 'estudos',
          notes: 'Revisar anotações com calma',
          repeatWeekly: false,
          done: false,
          completedDates: []
        },
        {
          id: 'ev_5',
          title: 'Passeio fofo / encontro especial',
          date: twoDaysKey,
          start: '18:00',
          end: '20:00',
          category: 'lazer',
          notes: 'Levar garrafinha na bolsa 💕',
          repeatWeekly: false,
          done: false,
          completedDates: []
        }
      ],
      deletedIds: {}
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const fallback = createDefaultState();
      return {
        profile: {
          name: parsed?.profile?.name || fallback.profile.name,
          dailyGoalMl: Number(parsed?.profile?.dailyGoalMl) || 2200,
          updatedAt: Number(parsed?.profile?.updatedAt) || 0
        },
        waterLogsByDate: parsed?.waterLogsByDate && typeof parsed.waterLogsByDate === 'object'
          ? parsed.waterLogsByDate
          : {},
        alarms: Array.isArray(parsed?.alarms) ? parsed.alarms : fallback.alarms,
        events: Array.isArray(parsed?.events) ? parsed.events : fallback.events,
        deletedIds: parsed?.deletedIds && typeof parsed.deletedIds === 'object'
          ? parsed.deletedIds
          : {}
      };
    } catch {
      return createDefaultState();
    }
  }

  function markDeletedId(id) {
    if (!id) return;
    if (!state.deletedIds || typeof state.deletedIds !== 'object') {
      state.deletedIds = {};
    }
    state.deletedIds[id] = Date.now();
  }

  function pruneOldDeletedIds() {
    if (!state.deletedIds) return;
    const cutoff = Date.now() - TOMBSTONE_TTL_MS;
    Object.keys(state.deletedIds).forEach((id) => {
      if ((Number(state.deletedIds[id]) || 0) < cutoff) {
        delete state.deletedIds[id];
      }
    });
  }

  function saveState() {
    pruneOldDeletedIds();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignora erro caso armazenamento esteja cheio ou bloqueado
    }
    const btPlugin = getBluetoothSyncPlugin();
    if (btPlugin) {
      btPlugin.setLocalPayload({ payload: JSON.stringify(state) }).catch(() => {});
    }
  }

  // Estado em memória
  let state = loadState();
  let activeTab = 'home';
  let noteIndex = 0;
  let selectedDateKey = toDateKey(new Date());
  let currentWeekStart = getStartOfWeek(new Date());
  let activeCategoryFilter = 'all';
  let lastFocusedElement = null;
  let toastTimer = null;
  let drinkAnimTimer = null;
  let kissAnimTimer = null;
  let fireworksTimer = null;
  let audioCtx = null;
  let ringingAlarmId = null;
  const firedMinuteKeys = new Set();
  const snoozedAlarms = new Map(); // alarmId -> timestamp ms

  // Elementos principais
  const el = {
    greeting: document.getElementById('header-greeting'),
    headerDate: document.getElementById('header-date'),
    loveNoteBtn: document.getElementById('love-note-btn'),
    loveNoteText: document.getElementById('love-note-text'),
    goalLabel: document.getElementById('goal-label'),
    ringWrapper: document.getElementById('ring-wrapper'),
    ringWaterFill: document.getElementById('ring-water-fill'),
    ringCircle: document.getElementById('progress-ring-circle'),
    ringMl: document.getElementById('ring-ml-value'),
    ringPercent: document.getElementById('ring-percent-label'),
    hydrationSubtitle: document.getElementById('hydration-status-subtitle'),
    statRemaining: document.getElementById('stat-remaining'),
    statCount: document.getElementById('stat-count'),
    mascotStage: document.getElementById('mascot-stage'),
    mascotLiquidLevel: document.getElementById('mascot-liquid-level'),
    fireworksLayer: document.getElementById('fireworks-layer'),
    burstContainer: document.getElementById('celebration-burst'),
    btnUndoWater: document.getElementById('btn-undo-water'),
    waterLogList: document.getElementById('water-log-list'),
    todayLogSummary: document.getElementById('today-log-summary'),
    hydrationWeekGrid: document.getElementById('hydration-week-grid'),
    weeklyStreakBadge: document.getElementById('weekly-streak-badge'),
    alarmsList: document.getElementById('alarms-list'),
    alarmsSummaryText: document.getElementById('alarms-summary-text'),
    notifBtnLabel: document.getElementById('notif-btn-label'),
    agendaMonthLabel: document.getElementById('agenda-month-label'),
    weekStrip: document.getElementById('week-strip'),
    agendaCategoryFilter: document.getElementById('agenda-category-filter'),
    selectedDayTitle: document.getElementById('selected-day-title'),
    selectedDayCount: document.getElementById('selected-day-count'),
    agendaList: document.getElementById('agenda-list'),
    badgeAlarms: document.getElementById('badge-alarms'),
    badgeAgenda: document.getElementById('badge-agenda'),
    toast: document.getElementById('app-toast'),
    toastIcon: document.getElementById('toast-icon'),
    toastMessage: document.getElementById('toast-message'),
    btStatusText: document.getElementById('bt-status-text'),
    btDevicesList: document.getElementById('bt-devices-list')
  };

  // Sincronização direta via Bluetooth (Android)
  let btSyncBusy = false;

  function getBluetoothSyncPlugin() {
    const cap = window.Capacitor;
    if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) {
      return null;
    }
    return cap.Plugins?.BluetoothSync || null;
  }

  function applyMergedRemotePayload(rawJson, sourceLabel = 'Bluetooth') {
    if (!rawJson) return;
    try {
      const remote = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      state = mergeLocalAndRemoteState(state, remote);
      saveState();
      renderAll();
      syncNativeAlarms(false);
      if (el.btStatusText) {
        const nowStr = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        el.btStatusText.textContent = `Sincronizado via ${sourceLabel} às ${nowStr} ✓`;
      }
      showToast(`Dados sincronizados por ${sourceLabel}! 💖`, '📶');
    } catch {
      showToast('Os dados recebidos estavam incompletos. Tente novamente.', '⚠️');
    }
  }

  async function ensureBluetoothServerAndList() {
    const btPlugin = getBluetoothSyncPlugin();
    if (!btPlugin) {
      if (el.btStatusText) {
        el.btStatusText.textContent = 'Disponível no app instalado no celular (Gotinha.apk)';
      }
      if (el.btDevicesList) el.btDevicesList.innerHTML = '';
      return;
    }

    if (el.btStatusText) el.btStatusText.textContent = 'Verificando Bluetooth...';
    try {
      const serverRes = await btPlugin.startServer({ payload: JSON.stringify(state) });
      const listRes = await btPlugin.listPairedDevices();

      if (!listRes?.enabled) {
        if (el.btStatusText) el.btStatusText.textContent = 'Ligue o Bluetooth do celular para conectar';
        if (el.btDevicesList) {
          el.btDevicesList.innerHTML = '<p class="field-hint">Bluetooth desligado neste aparelho.</p>';
        }
        return;
      }

      if (el.btStatusText) {
        el.btStatusText.textContent = serverRes?.listening
          ? 'Pronto para receber e enviar via Bluetooth 📶'
          : 'Bluetooth ativo — escolha o aparelho abaixo';
      }

      const devices = Array.isArray(listRes.devices) ? listRes.devices : [];
      el.btDevicesList.innerHTML = '';
      if (devices.length === 0) {
        el.btDevicesList.innerHTML =
          '<p class="field-hint">Nenhum aparelho pareado ainda. Toque em "⚙️ Parear" para conectar os dois celulares uma vez.</p>';
        return;
      }

      devices.forEach((dev) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'bt-device-btn';

        const left = document.createElement('div');
        const nameEl = document.createElement('strong');
        nameEl.className = 'bt-device-name';
        nameEl.textContent = `📱 ${dev.name}`;
        const addrEl = document.createElement('span');
        addrEl.className = 'bt-device-addr';
        addrEl.textContent = dev.address;
        left.append(nameEl, addrEl);

        const badge = document.createElement('span');
        badge.className = 'bt-device-action';
        badge.textContent = 'Sincronizar';

        btn.append(left, badge);
        btn.addEventListener('click', () => syncWithBluetoothDevice(dev));
        el.btDevicesList.appendChild(btn);
      });
    } catch (err) {
      if (el.btStatusText) {
        el.btStatusText.textContent = err?.message || 'Permita o acesso ao Bluetooth para sincronizar';
      }
    }
  }

  async function syncWithBluetoothDevice(device) {
    const btPlugin = getBluetoothSyncPlugin();
    if (!btPlugin || btSyncBusy) return;

    btSyncBusy = true;
    if (el.btStatusText) el.btStatusText.textContent = `Conectando com ${device.name}...`;
    try {
      const res = await btPlugin.syncWithDevice({
        address: device.address,
        payload: JSON.stringify(state)
      });
      if (res?.remotePayload) {
        applyMergedRemotePayload(res.remotePayload, device.name);
      }
    } catch (err) {
      if (el.btStatusText) el.btStatusText.textContent = 'Falha ao conectar no outro aparelho';
      showToast(err?.message || 'Não foi possível conectar via Bluetooth', '⚠️');
    } finally {
      btSyncBusy = false;
    }
  }

  // Mesclagem de dados por ID e atualização mais recente (para sincronização via Bluetooth)
  function mergeArrayByIdLocal(baseArr, incomingArr, deletedIds) {
    const map = new Map();
    (baseArr || []).forEach((item) => {
      if (item && item.id) map.set(item.id, item);
    });
    (incomingArr || []).forEach((item) => {
      if (!item || !item.id) return;
      const existing = map.get(item.id);
      if (!existing || (Number(item.updatedAt) || 0) >= (Number(existing.updatedAt) || 0)) {
        map.set(item.id, item);
      }
    });
    const out = [];
    map.forEach((item) => {
      if ((deletedIds[item.id] || 0) > (Number(item.updatedAt) || 0)) return;
      out.push(item);
    });
    return out;
  }

  function mergeLocalAndRemoteState(localState, remoteState) {
    if (!remoteState || typeof remoteState !== 'object') return localState;
    const deletedIds = { ...(localState.deletedIds || {}) };
    if (remoteState.deletedIds && typeof remoteState.deletedIds === 'object') {
      Object.entries(remoteState.deletedIds).forEach(([id, ts]) => {
        deletedIds[id] = Math.max(deletedIds[id] || 0, Number(ts) || 0);
      });
    }

    const remoteProfile = remoteState.profile || {};
    const profile = (Number(remoteProfile.updatedAt) || 0) >= (Number(localState.profile?.updatedAt) || 0)
      ? {
          name: remoteProfile.name || localState.profile.name,
          dailyGoalMl: Number(remoteProfile.dailyGoalMl) || localState.profile.dailyGoalMl,
          updatedAt: Number(remoteProfile.updatedAt) || 0
        }
      : localState.profile;

    const allDates = new Set([
      ...Object.keys(localState.waterLogsByDate || {}),
      ...Object.keys(remoteState.waterLogsByDate || {})
    ]);
    const waterLogsByDate = {};
    allDates.forEach((dateKey) => {
      const merged = mergeArrayByIdLocal(
        localState.waterLogsByDate?.[dateKey] || [],
        remoteState.waterLogsByDate?.[dateKey] || [],
        deletedIds
      );
      merged.sort((a, b) => (Number(a.updatedAt) || 0) - (Number(b.updatedAt) || 0));
      if (merged.length > 0 || dateKey === toDateKey(new Date())) {
        waterLogsByDate[dateKey] = merged;
      }
    });

    const alarms = mergeArrayByIdLocal(localState.alarms, remoteState.alarms, deletedIds);
    const events = mergeArrayByIdLocal(localState.events, remoteState.events, deletedIds);

    return {
      profile,
      waterLogsByDate,
      alarms,
      events,
      deletedIds
    };
  }

  // Som suave via Web Audio API, toques do celular (PhoneSounds) e áudios personalizados (IndexedDB)
  const AUDIO_DB_NAME = 'gotinha_audio_db';
  const AUDIO_STORE_NAME = 'sounds';
  let activeAudioElement = null;
  let activeObjectUrl = null;
  let previewStopTimer = null;
  let cachedPhoneSounds = [];

  function getPhoneSoundsPlugin() {
    const cap = window.Capacitor;
    if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) {
      return null;
    }
    return cap.Plugins?.PhoneSounds || null;
  }

  function openAudioDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB indisponível'));
        return;
      }
      const req = indexedDB.open(AUDIO_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(AUDIO_STORE_NAME)) {
          db.createObjectStore(AUDIO_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveCustomAudio(id, blob, name) {
    const db = await openAudioDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
      tx.objectStore(AUDIO_STORE_NAME).put({ id, blob, name, updatedAt: Date.now() });
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  }

  async function getCustomAudio(id) {
    try {
      const db = await openAudioDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(AUDIO_STORE_NAME, 'readonly');
        const req = tx.objectStore(AUDIO_STORE_NAME).get(id);
        req.onsuccess = () => {
          db.close();
          resolve(req.result || null);
        };
        req.onerror = () => {
          db.close();
          reject(req.error);
        };
      });
    } catch {
      return null;
    }
  }

  function setPreviewStopVisible(visible) {
    const stopBtn = document.getElementById('btn-stop-sound-preview');
    if (stopBtn) stopBtn.hidden = !visible;
  }

  function stopAllAudioPreviews() {
    clearTimeout(previewStopTimer);
    if (activeAudioElement) {
      try {
        activeAudioElement.pause();
        activeAudioElement.currentTime = 0;
      } catch {
        // Ignora erro
      }
      activeAudioElement = null;
    }
    if (activeObjectUrl) {
      try {
        URL.revokeObjectURL(activeObjectUrl);
      } catch {
        // Ignora erro
      }
      activeObjectUrl = null;
    }
    const phonePlugin = getPhoneSoundsPlugin();
    if (phonePlugin) {
      phonePlugin.stopPreview().catch(() => {});
    }
    setPreviewStopVisible(false);
  }

  function ensureAudioContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playChime(style = 'bell') {
    const ctx = ensureAudioContext();
    if (!ctx) return;

    const melodies = {
      bell: [
        { freq: 659.25, delay: 0, dur: 0.28 },
        { freq: 880.0, delay: 0.16, dur: 0.36 },
        { freq: 1046.5, delay: 0.34, dur: 0.48 }
      ],
      droplet: [
        { freq: 523.25, delay: 0, dur: 0.16 },
        { freq: 783.99, delay: 0.12, dur: 0.2 },
        { freq: 1174.66, delay: 0.25, dur: 0.34 }
      ],
      lullaby: [
        { freq: 587.33, delay: 0, dur: 0.25 },
        { freq: 659.25, delay: 0.22, dur: 0.25 },
        { freq: 783.99, delay: 0.44, dur: 0.45 },
        { freq: 659.25, delay: 0.72, dur: 0.45 }
      ],
      system: [
        { freq: 783.99, delay: 0, dur: 0.14 },
        { freq: 1046.5, delay: 0.14, dur: 0.26 }
      ]
    };

    const notes = melodies[style] || melodies.bell;
    const now = ctx.currentTime;

    notes.forEach(({ freq, delay, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = style === 'lullaby' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + delay);

      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.11, now + delay + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    });
  }

  async function playAlarmSound(soundValue = 'bell', options = {}) {
    const { preview = false } = options;
    stopAllAudioPreviews();

    if (soundValue && soundValue.startsWith('custom:')) {
      const audioId = soundValue.slice(7);
      const record = await getCustomAudio(audioId);
      if (record?.blob) {
        activeObjectUrl = URL.createObjectURL(record.blob);
        activeAudioElement = new Audio(activeObjectUrl);
        activeAudioElement.onended = () => stopAllAudioPreviews();
        setPreviewStopVisible(true);
        try {
          await activeAudioElement.play();
          if (preview) {
            previewStopTimer = setTimeout(() => stopAllAudioPreviews(), 5000);
          }
          return;
        } catch {
          stopAllAudioPreviews();
        }
      }
      playChime('bell');
      return;
    }

    if (soundValue === 'system' || (soundValue && soundValue.startsWith('system:'))) {
      const uri = soundValue.startsWith('system:') ? soundValue.slice(7) : '';
      const phonePlugin = getPhoneSoundsPlugin();
      if (phonePlugin) {
        setPreviewStopVisible(true);
        try {
          await phonePlugin.previewUri({ uri });
          previewStopTimer = setTimeout(() => setPreviewStopVisible(false), 2900);
          return;
        } catch {
          setPreviewStopVisible(false);
        }
      }
      playChime('system');
      if (preview && !phonePlugin) {
        showToast('No celular (APK), toca o toque oficial do sistema 📱', '🔔');
      }
      return;
    }

    playChime(soundValue || 'bell');
  }

  // Toast visual
  function showToast(message, icon = '💧') {
    clearTimeout(toastTimer);
    el.toastIcon.textContent = icon;
    el.toastMessage.textContent = message;
    el.toast.hidden = false;
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, 3000);
  }

  // Modais acessíveis
  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    lastFocusedElement = document.activeElement;
    modal.hidden = false;
    const firstFocusable = modal.querySelector('input:not([type="hidden"]), select, button:not([data-close-modal])');
    if (firstFocusable) {
      requestAnimationFrame(() => firstFocusable.focus());
    }
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.hidden = true;
    if (modalId === 'modal-alarm' || modalId === 'modal-event' || modalId === 'modal-alarm-ring') {
      stopAllAudioPreviews();
    }
    if (modalId === 'modal-alarm-ring') {
      ringingAlarmId = null;
      const alarmClock = getAlarmClockPlugin();
      if (alarmClock) alarmClock.stopRinging().catch(() => {});
    }
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
      lastFocusedElement.focus();
      lastFocusedElement = null;
    }
  }

  // Navegação por abas
  function switchTab(tabName) {
    activeTab = tabName;
    const views = {
      home: document.getElementById('view-home'),
      alarms: document.getElementById('view-alarms'),
      agenda: document.getElementById('view-agenda')
    };

    document.querySelectorAll('.nav-tab').forEach((btn) => {
      const isSelected = btn.dataset.tab === tabName;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-selected', String(isSelected));
    });

    Object.entries(views).forEach(([key, section]) => {
      section.hidden = key !== tabName;
      section.classList.toggle('is-active', key === tabName);
    });
  }

  // Cabeçalho e saudação contextual
  function renderHeader() {
    const now = new Date();
    const hour = now.getHours();
    let period = 'Oi';
    if (hour < 12) period = 'Bom dia';
    else if (hour < 18) period = 'Boa tarde';
    else period = 'Boa noite';

    const name = state.profile.name.trim() || 'meu bem';
    el.greeting.textContent = `${period}, ${name}! 💖`;

    const formattedDate = now.toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    });
    el.headerDate.textContent = formattedDate;
  }

  function cycleLoveNote(customMessage) {
    if (customMessage) {
      el.loveNoteText.textContent = customMessage;
      return;
    }
    noteIndex = (noteIndex + 1) % LOVE_NOTES.length;
    el.loveNoteText.textContent = LOVE_NOTES[noteIndex];
  }

  // Hidratação
  function getTodayLogs() {
    const key = toDateKey(new Date());
    if (!Array.isArray(state.waterLogsByDate[key])) {
      state.waterLogsByDate[key] = [];
    }
    return state.waterLogsByDate[key];
  }

  function getTotalForDate(dateKey) {
    const logs = state.waterLogsByDate[dateKey];
    if (!Array.isArray(logs)) return 0;
    return logs.reduce((sum, item) => sum + Number(item.ml || 0), 0);
  }

  function updateMascotExpression(percent) {
    el.ringWrapper.classList.toggle('is-desert', percent === 0);
    el.ringWrapper.classList.toggle('is-half', percent >= 50 && percent < 100);
    el.ringWrapper.classList.toggle('is-goal', percent >= 100);
    if (percent < 100) {
      el.ringWrapper.classList.remove('is-kissing');
    }
  }

  function triggerKiss() {
    clearTimeout(kissAnimTimer);
    el.ringWrapper.classList.remove('is-kissing');
    void el.ringWrapper.offsetWidth;
    el.ringWrapper.classList.add('is-kissing');
    kissAnimTimer = setTimeout(() => {
      el.ringWrapper.classList.remove('is-kissing');
    }, 2200);
  }

  function triggerFireworks(burstCount = 5) {
    if (!el.fireworksLayer) return;
    clearTimeout(fireworksTimer);
    el.fireworksLayer.innerHTML = '';

    const spots = [
      { x: '16%', y: '22%', color: '#FF8EC0', delay: 0 },
      { x: '84%', y: '20%', color: '#69C4FF', delay: 160 },
      { x: '50%', y: '8%', color: '#FFD166', delay: 320 },
      { x: '18%', y: '78%', color: '#B899FF', delay: 460 },
      { x: '84%', y: '76%', color: '#FF8EC0', delay: 620 }
    ];

    spots.slice(0, burstCount).forEach((spot) => {
      const burst = document.createElement('div');
      burst.className = 'firework-burst';
      burst.style.setProperty('--fx', spot.x);
      burst.style.setProperty('--fy', spot.y);

      const rays = 8;
      for (let i = 0; i < rays; i += 1) {
        const spark = document.createElement('span');
        spark.className = 'firework-spark';
        spark.style.setProperty('--deg', `${(360 / rays) * i}deg`);
        spark.style.setProperty('--dist', i % 2 === 0 ? '-28px' : '-20px');
        spark.style.setProperty('--fc', spot.color);
        spark.style.setProperty('--fd', `${spot.delay}ms`);
        burst.appendChild(spark);
      }
      el.fireworksLayer.appendChild(burst);
    });

    fireworksTimer = setTimeout(() => {
      if (el.fireworksLayer) el.fireworksLayer.innerHTML = '';
    }, 1900);
  }

  function triggerVisualBurst(goalJustCompleted) {
    clearTimeout(drinkAnimTimer);
    el.ringWrapper.classList.remove('is-drinking');
    void el.ringWrapper.offsetWidth;
    el.ringWrapper.classList.add('is-drinking');

    const symbols = goalJustCompleted
      ? ['💧', '💖', '✨', '😘', '💙', '🎆', '💜', '🌸']
      : ['💧', '💙', '✨', '🌸'];

    el.burstContainer.innerHTML = '';
    symbols.forEach((sym, i) => {
      const span = document.createElement('span');
      span.className = 'burst-particle';
      span.textContent = sym;
      const angle = (Math.PI * 2 * i) / symbols.length;
      const dist = goalJustCompleted ? 96 : 70;
      span.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
      span.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
      el.burstContainer.appendChild(span);
    });

    if (goalJustCompleted) {
      triggerFireworks(5);
      setTimeout(() => triggerKiss(), 550);
    }

    drinkAnimTimer = setTimeout(() => {
      el.ringWrapper.classList.remove('is-drinking');
      el.burstContainer.innerHTML = '';
    }, 950);
  }

  function renderHydration() {
    const goal = state.profile.dailyGoalMl;
    const logs = getTodayLogs();
    const total = logs.reduce((sum, entry) => sum + entry.ml, 0);
    const ratio = Math.min(1, total / goal);
    const percent = Math.round((total / goal) * 100);
    const remaining = Math.max(0, goal - total);

    el.goalLabel.textContent = formatLiters(goal);
    el.ringCircle.style.strokeDasharray = String(RING_CIRCUMFERENCE);
    el.ringCircle.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - ratio));
    const waterOffset = ratio === 0 ? 100 : Math.round((1 - ratio) * 90 + 6);
    el.ringWaterFill.style.setProperty('--water-offset', `${waterOffset}%`);
    if (el.mascotLiquidLevel) {
      const mascotY = Math.round(74 - ratio * 78);
      el.mascotLiquidLevel.style.setProperty('--mascot-fill-y', `${mascotY}px`);
    }

    el.ringMl.textContent = formatMl(total);
    el.ringPercent.textContent = `${percent}% da meta`;
    el.statRemaining.textContent = remaining === 0 ? 'Meta batida! 🎉' : formatMl(remaining);
    el.statCount.textContent = `${logs.length} ${logs.length === 1 ? 'registro' : 'registros'}`;

    if (percent === 0) {
      el.hydrationSubtitle.textContent = 'Socorro, tô no deserto! Me dá um golinho? 🌵☀️';
    } else if (percent < 50) {
      el.hydrationSubtitle.textContent = 'Saindo do deserto! Continue no seu ritmo 💙';
    } else if (percent < 100) {
      el.hydrationSubtitle.textContent = 'Ficando fortinha! Já passou da metade 💪✨';
    } else {
      el.hydrationSubtitle.textContent = 'Meta batida! Toda feliz e mandando beijinho 😘💖';
    }

    updateMascotExpression(percent);
    el.btnUndoWater.disabled = logs.length === 0;

    renderWeeklyHydrationDots(goal);
    renderTodayWaterLogs(logs);
  }

  function renderWeeklyHydrationDots(goal) {
    const today = new Date();
    const todayKey = toDateKey(today);
    const weekStart = getStartOfWeek(today);
    let goalDaysCount = 0;

    el.hydrationWeekGrid.innerHTML = '';
    for (let i = 0; i < 7; i += 1) {
      const date = addDays(weekStart, i);
      const key = toDateKey(date);
      const total = getTotalForDate(key);
      const hitGoal = total >= goal;
      if (hitGoal) goalDaysCount += 1;

      const item = document.createElement('div');
      item.className = `week-dot-item${key === todayKey ? ' is-today' : ''}`;

      const lbl = document.createElement('span');
      lbl.className = 'week-dot-label';
      lbl.textContent = WEEKDAYS_SHORT[date.getDay()];

      const bubble = document.createElement('span');
      bubble.className = 'week-dot-bubble';
      if (hitGoal) {
        bubble.classList.add('is-goal');
        bubble.textContent = '💖';
        bubble.title = `${WEEKDAYS_SHORT[date.getDay()]}: ${formatMl(total)} (Meta!)`;
      } else if (total > 0) {
        bubble.classList.add('is-partial');
        bubble.textContent = '💧';
        bubble.title = `${WEEKDAYS_SHORT[date.getDay()]}: ${formatMl(total)}`;
      } else {
        bubble.textContent = '·';
        bubble.title = `${WEEKDAYS_SHORT[date.getDay()]}: 0 ml`;
      }

      item.append(lbl, bubble);
      el.hydrationWeekGrid.appendChild(item);
    }

    el.weeklyStreakBadge.textContent = `${goalDaysCount} ${goalDaysCount === 1 ? 'dia' : 'dias'} na meta`;
  }

  function renderTodayWaterLogs(logs) {
    el.waterLogList.innerHTML = '';
    if (logs.length === 0) {
      el.todayLogSummary.textContent = 'Nenhum registro ainda';
      const empty = document.createElement('li');
      empty.className = 'empty-state';
      empty.innerHTML =
        '<span class="empty-state-emoji" aria-hidden="true">🫧</span>' +
        '<p class="empty-state-title">Nenhum copinho registrado hoje</p>' +
        '<p class="empty-state-sub">Toque em +200 ml, +300 ml ou +500 ml para começar!</p>';
      el.waterLogList.appendChild(empty);
      return;
    }

    const total = logs.reduce((s, x) => s + x.ml, 0);
    el.todayLogSummary.textContent = `${logs.length} ${logs.length === 1 ? 'vez' : 'vezes'} • ${formatMl(total)}`;

    [...logs].reverse().forEach((entry) => {
      const li = document.createElement('li');
      li.className = 'water-log-item';

      const left = document.createElement('div');
      left.className = 'water-log-left';

      const icon = document.createElement('span');
      icon.className = 'water-log-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = entry.ml >= 500 ? '🧴' : entry.ml >= 300 ? '☕' : '🥛';

      const info = document.createElement('div');
      const amount = document.createElement('strong');
      amount.className = 'water-log-amount';
      amount.textContent = `+${formatMl(entry.ml)}`;

      const meta = document.createElement('span');
      meta.className = 'water-log-meta';
      meta.textContent = `${entry.label || 'Água'} • ${entry.time}`;

      info.append(amount, meta);
      left.append(icon, info);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'tiny-remove-btn';
      delBtn.setAttribute('aria-label', `Remover registro de ${entry.ml} ml às ${entry.time}`);
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', () => removeWaterEntry(entry.id));

      li.append(left, delBtn);
      el.waterLogList.appendChild(li);
    });
  }

  function logWater(ml, label = 'Água') {
    const amount = Math.max(25, Math.min(2000, Math.round(Number(ml))));
    if (!amount) return;

    const logs = getTodayLogs();
    const prevTotal = logs.reduce((s, x) => s + x.ml, 0);
    const goal = state.profile.dailyGoalMl;

    const now = new Date();
    const timeStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    logs.push({
      id: createId('w'),
      ml: amount,
      label,
      time: timeStr,
      updatedAt: Date.now()
    });

    saveState();
    renderHydration();

    const newTotal = prevTotal + amount;
    const goalJustCompleted = prevTotal < goal && newTotal >= goal;
    triggerVisualBurst(goalJustCompleted);

    if (goalJustCompleted) {
      playChime('lullaby');
      showToast('Parabéns! Meta batida — fogos e beijinho pra você! 😘🎆', '💖');
      cycleLoveNote('Meta de hoje batida! Que orgulho de você, meu amor ✨💖');
    } else {
      playChime('droplet');
      showToast(`+${formatMl(amount)} registrados! Continue assim ✨`, '💧');
    }
  }

  function undoLastWater() {
    const logs = getTodayLogs();
    if (logs.length === 0) return;
    const removed = logs.pop();
    markDeletedId(removed?.id);
    saveState();
    renderHydration();
    showToast(`Registro de ${formatMl(removed.ml)} desfeito`, '↩️');
  }

  function removeWaterEntry(entryId) {
    const key = toDateKey(new Date());
    const logs = getTodayLogs();
    state.waterLogsByDate[key] = logs.filter((item) => item.id !== entryId);
    markDeletedId(entryId);
    saveState();
    renderHydration();
    showToast('Registro removido', '🫧');
  }

  // Alarmes
  function formatDaysLabel(days) {
    if (!Array.isArray(days) || days.length === 0) return 'Somente uma vez';
    if (days.length === 7) return 'Todos os dias';
    const sorted = [...days].sort((a, b) => a - b);
    if (sorted.join(',') === '1,2,3,4,5') return 'Segunda a Sexta';
    if (sorted.join(',') === '0,6') return 'Fim de semana';
    return sorted.map((d) => WEEKDAYS_SHORT[d]).join(', ');
  }

  function formatIntervalLabel(minutes) {
    const mins = Math.max(15, Math.min(480, Math.round(Number(minutes) || 60)));
    if (mins % 60 === 0) {
      const h = mins / 60;
      return h === 1 ? '1h' : `${h}h`;
    }
    if (mins > 60) {
      const h = Math.floor(mins / 60);
      const rest = mins % 60;
      return `${h}h${String(rest).padStart(2, '0')}`;
    }
    return `${mins} min`;
  }

  function getAlarmSortKey(alarm) {
    return alarm?.mode === 'interval' ? (alarm.startTime || '08:00') : (alarm?.time || '09:00');
  }

  function renderAlarms() {
    const sorted = [...state.alarms].sort((a, b) => getAlarmSortKey(a).localeCompare(getAlarmSortKey(b)));
    const activeCount = sorted.filter((a) => a.enabled).length;

    el.alarmsSummaryText.textContent = activeCount > 0
      ? `${activeCount} ${activeCount === 1 ? 'alarme ativo' : 'alarmes ativos'} para cuidar de você`
      : 'Nenhum alarme ligado no momento';

    el.badgeAlarms.textContent = String(activeCount);
    el.badgeAlarms.hidden = activeCount === 0;

    el.alarmsList.innerHTML = '';
    if (sorted.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'card empty-state';
      empty.innerHTML =
        '<span class="empty-state-emoji" aria-hidden="true">⏰</span>' +
        '<p class="empty-state-title">Sem alarmes cadastrados</p>' +
        '<p class="empty-state-sub">Crie um lembrete carinhoso tocando em "+ Novo".</p>';
      el.alarmsList.appendChild(empty);
      return;
    }

    sorted.forEach((alarm) => {
      const isInterval = alarm.mode === 'interval';
      const displayTime = isInterval
        ? `A cada ${formatIntervalLabel(alarm.intervalMinutes || 60)}`
        : alarm.time;

      const card = document.createElement('article');
      card.className = `alarm-card${alarm.enabled ? '' : ' is-off'}`;

      const info = document.createElement('div');
      info.className = 'alarm-info';

      const timeRow = document.createElement('div');
      timeRow.className = 'alarm-time-row';

      const timeEl = document.createElement('strong');
      timeEl.className = 'alarm-time';
      timeEl.textContent = isInterval ? `🔁 ${displayTime}` : displayTime;

      const soundTag = document.createElement('button');
      soundTag.type = 'button';
      soundTag.className = 'alarm-sound-tag';
      const labelTxt = alarm.soundLabel || SOUND_LABELS[alarm.sound] || 'Sininho doce';
      soundTag.textContent = `🔊 ${labelTxt}`;
      soundTag.title = 'Toque para ouvir o som deste alarme';
      soundTag.addEventListener('click', () => {
        playAlarmSound(alarm.sound || 'bell', { preview: true });
      });

      timeRow.append(timeEl, soundTag);

      const labelEl = document.createElement('p');
      labelEl.className = 'alarm-label';
      labelEl.textContent = alarm.label;

      const daysEl = document.createElement('span');
      daysEl.className = 'alarm-days';
      const daysTxt = (isInterval && (!Array.isArray(alarm.days) || alarm.days.length === 0))
        ? 'Somente hoje'
        : formatDaysLabel(alarm.days);
      daysEl.textContent = isInterval
        ? `${alarm.startTime || '08:00'} às ${alarm.endTime || '22:00'} • ${daysTxt}`
        : daysTxt;

      info.append(timeRow, labelEl, daysEl);
      if (alarm.respectAgenda) {
        const agBadge = document.createElement('span');
        agBadge.className = 'alarm-agenda-badge';
        agBadge.textContent = '🔕 Pausa nos compromissos da Agenda';
        info.appendChild(agBadge);
      }

      const controls = document.createElement('div');
      controls.className = 'alarm-controls';

      const switchBtn = document.createElement('button');
      switchBtn.type = 'button';
      switchBtn.className = 'switch-btn';
      switchBtn.setAttribute('role', 'switch');
      switchBtn.setAttribute('aria-checked', String(Boolean(alarm.enabled)));
      switchBtn.setAttribute('aria-label', `${alarm.enabled ? 'Desativar' : 'Ativar'} alarme ${displayTime}`);
      switchBtn.innerHTML = '<span class="switch-thumb"></span>';
      switchBtn.addEventListener('click', () => toggleAlarm(alarm.id));

      const miniActions = document.createElement('div');
      miniActions.className = 'alarm-mini-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'icon-action-btn';
      editBtn.setAttribute('aria-label', `Editar alarme ${displayTime}`);
      editBtn.textContent = '✏️';
      editBtn.addEventListener('click', () => openAlarmModal(alarm));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-action-btn';
      delBtn.setAttribute('aria-label', `Excluir alarme ${displayTime}`);
      delBtn.textContent = '🗑️';
      delBtn.addEventListener('click', () => deleteAlarm(alarm.id));

      miniActions.append(editBtn, delBtn);
      controls.append(switchBtn, miniActions);
      card.append(info, controls);
      el.alarmsList.appendChild(card);
    });
  }

  function toggleAlarm(alarmId) {
    const alarm = state.alarms.find((a) => a.id === alarmId);
    if (!alarm) return;
    alarm.enabled = !alarm.enabled;
    alarm.updatedAt = Date.now();
    saveState();
    renderAlarms();
    syncNativeAlarms(false);
    showToast(
      alarm.enabled ? `Alarme das ${alarm.time} ativado!` : `Alarme das ${alarm.time} pausado`,
      alarm.enabled ? '🔔' : '🌙'
    );
  }

  function deleteAlarm(alarmId) {
    state.alarms = state.alarms.filter((a) => a.id !== alarmId);
    markDeletedId(alarmId);
    saveState();
    renderAlarms();
    syncNativeAlarms(false);
    showToast('Alarme removido', '🗑️');
  }

  function getSelectedAlarmSoundLabel(soundValue, fallbackLabel = '') {
    if (fallbackLabel) return fallbackLabel;
    if (SOUND_LABELS[soundValue]) return SOUND_LABELS[soundValue];
    if (soundValue && soundValue.startsWith('system:')) {
      const found = cachedPhoneSounds.find((s) => `system:${s.uri}` === soundValue);
      return found ? found.title : 'Som do celular';
    }
    if (soundValue && soundValue.startsWith('custom:')) {
      return 'Áudio personalizado';
    }
    return 'Sininho doce';
  }

  function setAlarmSoundSelection(soundValue, soundLabel) {
    const cleanVal = soundValue || 'bell';
    const cleanLabel = getSelectedAlarmSoundLabel(cleanVal, soundLabel);
    document.getElementById('alarm-sound').value = cleanVal;
    document.getElementById('alarm-sound-label').value = cleanLabel;

    document.querySelectorAll('.sound-option-btn').forEach((btn) => {
      const isMatch = btn.dataset.sound === cleanVal;
      btn.setAttribute('aria-pressed', String(isMatch));
    });

    const noteEl = document.getElementById('custom-sound-note');
    if (noteEl) {
      if (cleanVal.startsWith('custom:')) {
        noteEl.textContent = '🎵 Esse áudio fica salvo no aparelho e toca no volume de alarme (mesmo com a tela bloqueada).';
        noteEl.hidden = false;
      } else {
        noteEl.hidden = true;
      }
    }
  }

  async function ensurePhoneSoundsCached() {
    const phonePlugin = getPhoneSoundsPlugin();
    if (!phonePlugin) return [];
    if (cachedPhoneSounds.length === 0) {
      try {
        const res = await phonePlugin.listSystemSounds();
        cachedPhoneSounds = Array.isArray(res?.sounds) ? res.sounds : [];
      } catch {
        cachedPhoneSounds = [];
      }
    }
    return cachedPhoneSounds;
  }

  async function renderPhoneSystemSounds() {
    const section = document.getElementById('phone-sounds-section');
    const list = document.getElementById('phone-sounds-list');
    if (!section || !list) return;

    await ensurePhoneSoundsCached();
    if (cachedPhoneSounds.length === 0) {
      section.hidden = true;
      return;
    }

    section.hidden = false;
    list.innerHTML = '';
    const currentSound = document.getElementById('alarm-sound').value;

    cachedPhoneSounds.forEach((item) => {
      const soundKey = item.kind === 'default' ? 'system' : `system:${item.uri}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sound-option-btn';
      btn.dataset.sound = soundKey;
      btn.dataset.label = item.title;
      btn.setAttribute('aria-pressed', String(currentSound === soundKey));
      btn.textContent = `${item.kind === 'Alarme' ? '⏰' : '🔔'} ${item.title}`;
      btn.addEventListener('click', () => {
        setAlarmSoundSelection(soundKey, item.title);
        playAlarmSound(soundKey, { preview: true });
      });
      list.appendChild(btn);
    });
  }

  function setAlarmModalMode(mode) {
    const cleanMode = mode === 'interval' ? 'interval' : 'fixed';
    const modeInput = document.getElementById('alarm-mode');
    const fixedGroup = document.getElementById('alarm-fixed-group');
    const intervalGroup = document.getElementById('alarm-interval-group');
    if (modeInput) modeInput.value = cleanMode;
    if (fixedGroup) fixedGroup.hidden = cleanMode === 'interval';
    if (intervalGroup) intervalGroup.hidden = cleanMode !== 'interval';
    document.querySelectorAll('#alarm-mode-toggle .mode-switch-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === cleanMode));
    });
  }

  function setAlarmIntervalMinutes(rawMinutes, syncInput = true) {
    const parsed = Math.round(Number(rawMinutes));
    const valid = Number.isFinite(parsed) && parsed >= 15 && parsed <= 480 ? parsed : 60;
    const input = document.getElementById('alarm-interval-minutes');
    if (input && syncInput) input.value = String(valid);
    document.querySelectorAll('.interval-chip').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.minutes) === parsed));
    });
  }

  async function openAlarmModal(alarm = null) {
    stopAllAudioPreviews();
    const chosenSound = alarm?.sound || 'bell';
    const chosenLabel = getSelectedAlarmSoundLabel(chosenSound, alarm?.soundLabel || '');
    const mode = alarm?.mode === 'interval' ? 'interval' : 'fixed';

    document.getElementById('modal-alarm-title').textContent = alarm ? 'Editar alarme' : 'Novo alarme fofo';
    document.getElementById('alarm-id').value = alarm ? alarm.id : '';
    document.getElementById('alarm-time').value = alarm?.time || '09:00';
    document.getElementById('alarm-start-time').value = alarm?.startTime || '08:00';
    document.getElementById('alarm-end-time').value = alarm?.endTime || '22:00';
    document.getElementById('alarm-respect-agenda').checked = Boolean(alarm?.respectAgenda);
    document.getElementById('alarm-label').value = alarm ? alarm.label : 'Hora de beber água! 💧';

    setAlarmModalMode(mode);
    setAlarmIntervalMinutes(alarm?.intervalMinutes || 60, true);

    const customBtn = document.getElementById('btn-play-custom-sound');
    if (chosenSound.startsWith('custom:')) {
      const rec = await getCustomAudio(chosenSound.slice(7));
      const label = rec?.name || chosenLabel || 'Áudio personalizado';
      customBtn.dataset.sound = chosenSound;
      customBtn.dataset.label = label;
      customBtn.textContent = `🎵 ${label}`;
      customBtn.hidden = false;
    } else {
      customBtn.hidden = true;
    }

    const selectedDays = new Set(alarm ? alarm.days : [0, 1, 2, 3, 4, 5, 6]);
    document.querySelectorAll('#alarm-days-picker .day-toggle').forEach((btn) => {
      const dayNum = Number(btn.dataset.day);
      btn.setAttribute('aria-pressed', String(selectedDays.has(dayNum)));
    });

    await renderPhoneSystemSounds();
    setAlarmSoundSelection(chosenSound, chosenLabel);
    openModal('modal-alarm');
  }

  function getLocalNotificationsPlugin() {
    const cap = window.Capacitor;
    if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) {
      return null;
    }
    return cap.Plugins?.LocalNotifications || null;
  }

  // Motor nativo de alarmes (toca no volume de ALARME, mesmo no silencioso e com o app fechado)
  function getAlarmClockPlugin() {
    const cap = window.Capacitor;
    if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) {
      return null;
    }
    return cap.Plugins?.AlarmClock || null;
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        resolve(result.includes(',') ? result.split(',')[1] : result);
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  async function ensureCustomSoundExported(alarmClock, soundValue) {
    if (!alarmClock || !soundValue || !soundValue.startsWith('custom:')) return;
    const id = soundValue.slice(7);
    try {
      const has = await alarmClock.hasCustomSound({ id });
      if (has?.exists) return;
      const record = await getCustomAudio(id);
      if (!record?.blob) return;
      const base64 = await blobToBase64(record.blob);
      await alarmClock.saveCustomSound({ id, base64 });
    } catch {
      // Se falhar, o alarme usa o toque padrão de alarme do celular
    }
  }

  function parseHmToMinutes(hm) {
    if (!hm || !hm.includes(':')) return null;
    const [h, m] = hm.split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
    return h * 60 + m;
  }

  function formatMinutesHm(totalMinutes) {
    const clean = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
    const hh = String(Math.floor(clean / 60)).padStart(2, '0');
    const mm = String(clean % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  function isMinuteBlockedByAgenda(dateKey, minuteOfDay) {
    const dayEvents = getEventsForDate(dateKey);
    return dayEvents.some((ev) => {
      if (isEventDoneOnDate(ev, dateKey) || !ev.start) return false;
      const startMin = parseHmToMinutes(ev.start);
      if (startMin === null) return false;
      const endParsed = ev.end ? parseHmToMinutes(ev.end) : null;
      const endMin = endParsed !== null && endParsed > startMin ? endParsed : startMin + 30;
      return minuteOfDay >= startMin && minuteOfDay < endMin;
    });
  }

  function buildEventAlarmTargetDate(dateKey, startHm, offsetMin) {
    const baseDate = parseDateKey(dateKey);
    const startMin = parseHmToMinutes(startHm);
    if (!baseDate || startMin === null) return null;
    const target = new Date(
      baseDate.getFullYear(),
      baseDate.getMonth(),
      baseDate.getDate(),
      Math.floor(startMin / 60),
      startMin % 60,
      0,
      0
    );
    target.setMinutes(target.getMinutes() - (Number(offsetMin) || 0));
    return target;
  }

  function collectUpcomingOccurrences(now = new Date(), maxTotal = 60) {
    const items = [];
    const nowMs = now.getTime();

    for (const alarm of state.alarms) {
      if (!alarm.enabled) continue;
      const sound = alarm.sound || 'bell';
      const daysSet = Array.isArray(alarm.days) && alarm.days.length > 0 ? new Set(alarm.days) : null;

      if (alarm.mode === 'interval') {
        const startMin = parseHmToMinutes(alarm.startTime || '08:00');
        const endMin = parseHmToMinutes(alarm.endTime || '22:00');
        const intervalMin = Math.max(15, Math.min(480, Math.round(Number(alarm.intervalMinutes) || 60)));
        if (startMin === null || endMin === null || endMin < startMin) continue;

        const maxDays = daysSet ? 7 : 1;
        for (let offset = 0; offset < maxDays; offset += 1) {
          const dayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
          if (daysSet && !daysSet.has(dayDate.getDay())) continue;
          const dateKey = toDateKey(dayDate);

          for (let m = startMin; m <= endMin; m += intervalMin) {
            const target = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), Math.floor(m / 60), m % 60, 0, 0);
            if (target.getTime() <= nowMs) continue;
            if (alarm.respectAgenda && isMinuteBlockedByAgenda(dateKey, m)) continue;

            items.push({
              at: target.getTime(),
              title: 'Gotinha 💧',
              body: alarm.label || 'Hora de beber água, meu bem!',
              alarmId: alarm.id,
              alarmTime: formatMinutesHm(m),
              sound
            });
          }
        }
        continue;
      }

      if (!alarm.time) continue;
      const fixedMin = parseHmToMinutes(alarm.time);
      if (fixedMin === null) continue;

      for (let offset = 0; offset < 14; offset += 1) {
        const target = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() + offset,
          Math.floor(fixedMin / 60),
          fixedMin % 60,
          0,
          0
        );
        if (target.getTime() <= nowMs) continue;
        if (daysSet && !daysSet.has(target.getDay())) continue;

        items.push({
          at: target.getTime(),
          title: 'Gotinha 💧',
          body: alarm.label || 'Hora de beber água, meu bem!',
          alarmId: alarm.id,
          alarmTime: alarm.time,
          sound
        });
        if (!daysSet) break;
      }
    }

    for (const ev of state.events) {
      if (!ev.alarmEnabled || !ev.date || !ev.start) continue;
      const offsetMin = Math.max(0, Number(ev.alarmOffsetMin) || 0);
      const sound = ev.alarmSound || 'bell';
      const bodyText = offsetMin > 0 ? `${ev.title} (em ${offsetMin} min)` : ev.title;

      if (!ev.repeatWeekly) {
        if (ev.done) continue;
        const target = buildEventAlarmTargetDate(ev.date, ev.start, offsetMin);
        if (!target || target.getTime() <= nowMs) continue;
        items.push({
          at: target.getTime(),
          title: 'Gotinha 📅',
          body: bodyText,
          alarmId: `ev:${ev.id}`,
          alarmTime: ev.start,
          sound
        });
        continue;
      }

      const evWeekday = parseDateKey(ev.date).getDay();
      for (let offset = 0; offset < 14; offset += 1) {
        const dayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
        const dateKey = toDateKey(dayDate);
        if (dateKey < ev.date || dayDate.getDay() !== evWeekday) continue;
        if (isEventDoneOnDate(ev, dateKey)) continue;
        const target = buildEventAlarmTargetDate(dateKey, ev.start, offsetMin);
        if (!target || target.getTime() <= nowMs) continue;
        items.push({
          at: target.getTime(),
          title: 'Gotinha 📅',
          body: bodyText,
          alarmId: `ev:${ev.id}`,
          alarmTime: ev.start,
          sound
        });
      }
    }

    items.sort((a, b) => a.at - b.at);
    return items.slice(0, maxTotal);
  }

  async function syncAlarmClockAlarms(alarmClock, requestIfNeeded = false) {
    const notifPlugin = getLocalNotificationsPlugin();
    if (notifPlugin) {
      await ensureNativeNotificationPermission(requestIfNeeded);
      try {
        // Remove lembretes antigos (versões anteriores usavam notificação simples, sem som de alarme)
        const pending = await notifPlugin.getPending();
        if (pending?.notifications?.length) {
          await notifPlugin.cancel({ notifications: pending.notifications });
        }
      } catch {
        // Ignora
      }
    }

    try {
      const slots = collectUpcomingOccurrences(new Date(), 60);
      const uniqueCustomSounds = [...new Set(slots.map((s) => s.sound).filter((s) => s && s.startsWith('custom:')))];
      for (const sound of uniqueCustomSounds) {
        await ensureCustomSoundExported(alarmClock, sound);
      }
      const items = slots.map((slot, index) => ({
        ...slot,
        id: 1000 + index
      }));

      await alarmClock.scheduleAll({ alarms: items });
    } catch {
      // Ignora falhas de agendamento
    }
    updateNotificationButtonState();
  }

  // Alarmes "uma vez" que tocaram com o app fechado são desligados ao abrir o app
  async function applyFiredNativeAlarms() {
    const alarmClock = getAlarmClockPlugin();
    if (!alarmClock) return;
    try {
      const res = await alarmClock.consumeFiredAlarms();
      const fired = Array.isArray(res?.fired) ? res.fired : [];
      let changed = false;
      fired.forEach(({ alarmId }) => {
        if (!alarmId || alarmId.startsWith('ev:')) return;
        const alarm = state.alarms.find((a) => a.id === alarmId);
        if (alarm && alarm.enabled && alarm.mode !== 'interval' && (!Array.isArray(alarm.days) || alarm.days.length === 0)) {
          alarm.enabled = false;
          alarm.updatedAt = Date.now();
          changed = true;
        }
      });
      if (changed) {
        saveState();
        renderAlarms();
      }
    } catch {
      // Ignora
    }
  }

  function findRingingItemById(alarmId, fallback = {}) {
    if (alarmId && alarmId.startsWith('ev:')) {
      const evId = alarmId.slice(3);
      const ev = state.events.find((item) => item.id === evId);
      if (ev) {
        return {
          id: alarmId,
          time: ev.start || fallback.alarmTime || '',
          label: fallback.body || ev.title,
          sound: ev.alarmSound || fallback.sound || 'bell',
          days: [0, 1, 2, 3, 4, 5, 6],
          isEventAlarm: true
        };
      }
    }
    const found = state.alarms.find((a) => a.id === alarmId);
    if (found) return found;
    return {
      id: alarmId || 'native',
      time: fallback.alarmTime || '',
      label: fallback.body || 'Hora de beber água! 💧',
      sound: fallback.sound || 'bell',
      days: [0, 1, 2, 3, 4, 5, 6],
      isEventAlarm: Boolean(alarmId && alarmId.startsWith('ev:'))
    };
  }

  function showNativeRingingPopup(data) {
    if (!data) return;
    const nowHm = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const alarm = findRingingItemById(data.alarmId, data);
    triggerAlarmPopup(alarm, data.alarmTime || alarm.time || nowHm);
  }

  async function checkNativeRingingAlarm() {
    const alarmClock = getAlarmClockPlugin();
    if (!alarmClock) return;
    try {
      const res = await alarmClock.getRingingAlarm();
      if (res?.ringing && res.alarm) showNativeRingingPopup(res.alarm);
    } catch {
      // Ignora
    }
  }

  async function ensureNativeNotificationPermission(requestIfNeeded = false) {
    const plugin = getLocalNotificationsPlugin();
    if (!plugin) return false;
    try {
      let perm = await plugin.checkPermissions();
      if (perm.display !== 'granted' && requestIfNeeded) {
        perm = await plugin.requestPermissions();
      }
      return perm.display === 'granted';
    } catch {
      return false;
    }
  }

  async function resolveNativeAlarmSoundConfig(plugin, alarm) {
    const sound = alarm?.sound || 'bell';
    const phonePlugin = getPhoneSoundsPlugin();

    if (sound === 'bell' || sound === 'droplet' || sound === 'lullaby') {
      const channelId = `gotinha_chime_${sound}_v2`;
      try {
        await plugin.createChannel({
          id: channelId,
          name: `Gotinha • ${SOUND_LABELS[sound]}`,
          importance: 4,
          sound: `${sound}.wav`,
          vibration: true
        });
        return { channelId, sound: `${sound}.wav` };
      } catch {
        return { sound: `${sound}.wav` };
      }
    }

    if (sound === 'system' || sound.startsWith('system:')) {
      const uri = sound.startsWith('system:') ? sound.slice(7) : '';
      if (phonePlugin) {
        try {
          const res = await phonePlugin.ensureSoundChannel({
            uri,
            label: alarm?.soundLabel || 'Som do celular'
          });
          if (res?.channelId) {
            return { channelId: res.channelId };
          }
        } catch {
          // Usa fallback padrão
        }
      }
      return {};
    }

    if (phonePlugin) {
      try {
        const res = await phonePlugin.ensureSoundChannel({
          uri: '',
          label: 'Som padrão do celular'
        });
        if (res?.channelId) return { channelId: res.channelId };
      } catch {
        // Usa fallback
      }
    }
    return {};
  }

  async function syncNativeAlarms(requestIfNeeded = false) {
    const alarmClock = getAlarmClockPlugin();
    if (alarmClock) {
      await syncAlarmClockAlarms(alarmClock, requestIfNeeded);
      return;
    }

    const plugin = getLocalNotificationsPlugin();
    if (!plugin) return;

    const granted = await ensureNativeNotificationPermission(requestIfNeeded);
    if (!granted) {
      updateNotificationButtonState();
      return;
    }

    try {
      const pending = await plugin.getPending();
      if (pending?.notifications?.length) {
        await plugin.cancel({ notifications: pending.notifications });
      }

      const slots = collectUpcomingOccurrences(new Date(), 60);
      const soundCfgCache = new Map();
      const notifications = [];

      for (let i = 0; i < slots.length; i += 1) {
        const slot = slots[i];
        const soundKey = slot.sound || 'bell';
        if (!soundCfgCache.has(soundKey)) {
          soundCfgCache.set(soundKey, await resolveNativeAlarmSoundConfig(plugin, { sound: soundKey }));
        }
        const soundCfg = soundCfgCache.get(soundKey) || {};
        const notif = {
          id: 1000 + i,
          title: slot.title,
          body: slot.body,
          schedule: {
            at: new Date(slot.at),
            allowWhileIdle: true
          },
          extra: {
            alarmId: slot.alarmId,
            alarmTime: slot.alarmTime
          }
        };
        if (soundCfg.channelId) notif.channelId = soundCfg.channelId;
        if (soundCfg.sound) notif.sound = soundCfg.sound;
        notifications.push(notif);
      }

      if (notifications.length > 0) {
        await plugin.schedule({ notifications });
      }
    } catch {
      // Ignora falhas de agendamento caso permissão exata esteja restrita
    }

    updateNotificationButtonState();
  }

  async function scheduleNativeSnooze(alarm) {
    const alarmClock = getAlarmClockPlugin();
    if (alarmClock && alarm) {
      await alarmClock
        .snooze({
          minutes: 10,
          alarmId: alarm.id,
          alarmTime: alarm.time,
          title: 'Gotinha 💧 (Soneca)',
          body: alarm.label || 'Hora de beber água!',
          sound: alarm.sound || 'bell'
        })
        .catch(() => {});
      return;
    }

    const plugin = getLocalNotificationsPlugin();
    if (!plugin || !alarm) return;
    const granted = await ensureNativeNotificationPermission(false);
    if (!granted) return;

    try {
      const soundCfg = await resolveNativeAlarmSoundConfig(plugin, alarm);
      const notif = {
        id: 900001,
        title: 'Gotinha 💧 (Soneca)',
        body: alarm.label || 'Hora de beber água!',
        schedule: {
          at: new Date(Date.now() + 10 * 60 * 1000),
          allowWhileIdle: true
        },
        extra: {
          alarmId: alarm.id,
          alarmTime: alarm.time
        }
      };
      if (soundCfg.channelId) notif.channelId = soundCfg.channelId;
      if (soundCfg.sound) notif.sound = soundCfg.sound;
      await plugin.schedule({ notifications: [notif] });
    } catch {
      // Ignora erro caso falhe
    }
  }

  function updateNotificationButtonState() {
    const nativePlugin = getLocalNotificationsPlugin();
    if (nativePlugin) {
      ensureNativeNotificationPermission(false).then((granted) => {
        el.notifBtnLabel.textContent = granted ? 'Avisos nativos ativos ✓' : 'Ativar avisos no celular';
      });
      return;
    }

    if (!('Notification' in window)) {
      el.notifBtnLabel.textContent = 'Avisos no app';
      return;
    }
    if (Notification.permission === 'granted') {
      el.notifBtnLabel.textContent = 'Avisos ativos ✓';
    } else if (Notification.permission === 'denied') {
      el.notifBtnLabel.textContent = 'Avisos bloqueados';
    } else {
      el.notifBtnLabel.textContent = 'Ativar avisos';
    }
  }

  function checkScheduledAlarms() {
    // No celular quem dispara é o motor nativo (evita alarme duplicado)
    if (getAlarmClockPlugin()) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const currentHm = `${hh}:${mm}`;
    const todayKey = toDateKey(now);
    const weekday = now.getDay();
    const nowMs = now.getTime();
    const currentMinute = now.getHours() * 60 + now.getMinutes();

    // Verifica sonecas (adiados por 10 min)
    for (const [alarmId, targetMs] of snoozedAlarms.entries()) {
      if (nowMs >= targetMs) {
        snoozedAlarms.delete(alarmId);
        const alarm = findRingingItemById(alarmId);
        if (alarm) triggerAlarmPopup(alarm, currentHm);
        return;
      }
    }

    for (const alarm of state.alarms) {
      if (!alarm.enabled) continue;
      if (Array.isArray(alarm.days) && alarm.days.length > 0 && !alarm.days.includes(weekday)) {
        continue;
      }

      if (alarm.mode === 'interval') {
        const startMin = parseHmToMinutes(alarm.startTime || '08:00');
        const endMin = parseHmToMinutes(alarm.endTime || '22:00');
        const intervalMin = Math.max(15, Math.min(480, Math.round(Number(alarm.intervalMinutes) || 60)));
        if (startMin === null || endMin === null || currentMinute < startMin || currentMinute > endMin) continue;
        if ((currentMinute - startMin) % intervalMin !== 0) continue;
        if (alarm.respectAgenda && isMinuteBlockedByAgenda(todayKey, currentMinute)) continue;

        const fireKey = `${alarm.id}@${todayKey}_${currentHm}`;
        if (firedMinuteKeys.has(fireKey)) continue;
        firedMinuteKeys.add(fireKey);
        triggerAlarmPopup(alarm, currentHm);
        return;
      }

      if (alarm.time !== currentHm) continue;
      const fireKey = `${alarm.id}@${todayKey}_${currentHm}`;
      if (firedMinuteKeys.has(fireKey)) continue;
      firedMinuteKeys.add(fireKey);

      triggerAlarmPopup(alarm, alarm.time);
      return;
    }

    for (const ev of state.events) {
      if (!ev.alarmEnabled || !ev.start || !ev.date) continue;
      const checkDates = ev.repeatWeekly ? [todayKey] : [ev.date];
      for (const dateKey of checkDates) {
        if (ev.repeatWeekly && (dateKey < ev.date || parseDateKey(ev.date).getDay() !== weekday)) continue;
        if (isEventDoneOnDate(ev, dateKey)) continue;
        const target = buildEventAlarmTargetDate(dateKey, ev.start, ev.alarmOffsetMin || 0);
        if (!target || toDateKey(target) !== todayKey) continue;
        const targetHm = formatMinutesHm(target.getHours() * 60 + target.getMinutes());
        if (targetHm !== currentHm) continue;

        const fireKey = `ev:${ev.id}@${todayKey}_${currentHm}`;
        if (firedMinuteKeys.has(fireKey)) continue;
        firedMinuteKeys.add(fireKey);
        triggerAlarmPopup(findRingingItemById(`ev:${ev.id}`), ev.start);
        return;
      }
    }
  }

  const RING_AMOUNT_STORAGE_KEY = 'gotinha_ring_ml';

  function getSavedRingWaterAmount() {
    try {
      const saved = Number(localStorage.getItem(RING_AMOUNT_STORAGE_KEY));
      if (Number.isFinite(saved) && saved >= 10 && saved <= 5000) return Math.round(saved);
    } catch {
      // Ignora erro
    }
    return 200;
  }

  function updateRingWaterUI(rawVal, syncInput = true) {
    const parsed = Math.round(Number(rawVal));
    const validMl = Number.isFinite(parsed) && parsed >= 10 && parsed <= 5000 ? parsed : 200;
    const input = document.getElementById('ring-water-ml');
    const drinkBtn = document.getElementById('btn-ring-drink');
    if (input && syncInput) input.value = String(validMl);
    if (drinkBtn) {
      const displayMl = Number.isFinite(parsed) && parsed > 0 ? Math.min(5000, parsed) : validMl;
      drinkBtn.textContent = `Já bebi +${displayMl} ml 💧`;
    }
    document.querySelectorAll('.ring-water-preset').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.ml) === parsed));
    });
  }

  function triggerAlarmPopup(alarm, displayTime) {
    ringingAlarmId = alarm.id;
    const isEventAlarm = Boolean(alarm.isEventAlarm || (alarm.id && String(alarm.id).startsWith('ev:')));
    document.getElementById('ringing-alarm-time').textContent = displayTime;
    document.getElementById('ringing-alarm-title').textContent = alarm.label;
    document.getElementById('ringing-alarm-subtitle').textContent = isEventAlarm
      ? `Compromisso da sua agenda, ${state.profile.name}! Aproveita e toma uma água 💙`
      : `Oi, ${state.profile.name}! Um golinho de água faz muito bem 💙`;
    updateRingWaterUI(getSavedRingWaterAmount(), true);

    // No APK o som já está tocando pelo motor nativo, no volume de alarme
    if (!getAlarmClockPlugin()) {
      playAlarmSound(alarm.sound || 'bell', { preview: false });
    }
    openModal('modal-alarm-ring');

    if (!isEventAlarm && alarm.mode !== 'interval' && (!Array.isArray(alarm.days) || alarm.days.length === 0)) {
      alarm.enabled = false;
      saveState();
      renderAlarms();
    }

    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('Gotinha 💧', {
          body: alarm.label,
          icon: './assets/icon.svg'
        });
      } catch {
        // Ignora erro caso ambiente bloqueie Notification direto
      }
    }
  }

  // Agenda Semanal Interativa
  function getEventsForDate(dateKey) {
    const targetDate = parseDateKey(dateKey);
    const targetWeekday = targetDate.getDay();

    return state.events
      .filter((ev) => {
        if (ev.date === dateKey) return true;
        if (ev.repeatWeekly && ev.date <= dateKey) {
          return parseDateKey(ev.date).getDay() === targetWeekday;
        }
        return false;
      })
      .sort((a, b) => (a.start || '99:99').localeCompare(b.start || '99:99'));
  }

  function isEventDoneOnDate(ev, dateKey) {
    if (ev.repeatWeekly) {
      return Array.isArray(ev.completedDates) && ev.completedDates.includes(dateKey);
    }
    return Boolean(ev.done);
  }

  function renderAgenda() {
    const weekEnd = addDays(currentWeekStart, 6);
    const startMonth = MONTHS_PT[currentWeekStart.getMonth()];
    const endMonth = MONTHS_PT[weekEnd.getMonth()];
    const year = weekEnd.getFullYear();

    el.agendaMonthLabel.textContent = startMonth === endMonth
      ? `${startMonth} ${year}`
      : `${startMonth.slice(0, 3)} / ${endMonth.slice(0, 3)} ${year}`;

    const todayKey = toDateKey(new Date());
    el.weekStrip.innerHTML = '';

    for (let i = 0; i < 7; i += 1) {
      const date = addDays(currentWeekStart, i);
      const key = toDateKey(date);
      const dayEvents = getEventsForDate(key);

      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'day-pill';
      if (key === todayKey) pill.classList.add('is-today');
      if (key === selectedDateKey) pill.classList.add('is-selected');
      pill.setAttribute('role', 'option');
      pill.setAttribute('aria-selected', String(key === selectedDateKey));

      const nameSpan = document.createElement('span');
      nameSpan.className = 'day-pill-name';
      nameSpan.textContent = WEEKDAYS_SHORT[date.getDay()];

      const numSpan = document.createElement('span');
      numSpan.className = 'day-pill-num';
      numSpan.textContent = String(date.getDate());

      const dotsWrap = document.createElement('span');
      dotsWrap.className = 'day-pill-dots';
      const catColorMap = {
        autocuidado: '#f67ab4',
        saude: '#57b8f5',
        estudos: '#9c79f2',
        lazer: '#f38a72',
        compromissos: '#7685ea'
      };
      dayEvents.slice(0, 3).forEach((ev) => {
        const dot = document.createElement('span');
        dot.className = 'day-event-dot';
        dot.style.background = catColorMap[ev.category] || '#9c79f2';
        dotsWrap.appendChild(dot);
      });

      pill.append(nameSpan, numSpan, dotsWrap);
      pill.addEventListener('click', () => {
        selectedDateKey = key;
        renderAgenda();
      });

      el.weekStrip.appendChild(pill);
    }

    renderCategoryFilters();
    renderSelectedDaySchedule(todayKey);
    updateAgendaBadge(todayKey);
  }

  function renderCategoryFilters() {
    el.agendaCategoryFilter.innerHTML = '';
    Object.entries(CATEGORIES).forEach(([key, meta]) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `cat-filter-chip${activeCategoryFilter === key ? ' is-active' : ''}`;
      chip.setAttribute('aria-pressed', String(activeCategoryFilter === key));
      chip.textContent = `${meta.emoji} ${meta.label}`;
      chip.addEventListener('click', () => {
        activeCategoryFilter = key;
        renderAgenda();
      });
      el.agendaCategoryFilter.appendChild(chip);
    });
  }

  function renderSelectedDaySchedule(todayKey) {
    const selectedDate = parseDateKey(selectedDateKey);
    const formatted = selectedDate.toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'short'
    });
    const prefix = selectedDateKey === todayKey ? 'Hoje • ' : '';
    el.selectedDayTitle.textContent = `${prefix}${formatted.charAt(0).toUpperCase()}${formatted.slice(1)}`;

    let dayEvents = getEventsForDate(selectedDateKey);
    if (activeCategoryFilter !== 'all') {
      dayEvents = dayEvents.filter((ev) => ev.category === activeCategoryFilter);
    }

    el.selectedDayCount.textContent = `${dayEvents.length} ${dayEvents.length === 1 ? 'compromisso' : 'compromissos'}`;
    el.agendaList.innerHTML = '';

    if (dayEvents.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.innerHTML =
        '<span class="empty-state-emoji" aria-hidden="true">🌷</span>' +
        '<p class="empty-state-title">Dia livre e tranquilinho</p>' +
        '<p class="empty-state-sub">Toque em "+ Agendar" para adicionar algo especial.</p>';
      el.agendaList.appendChild(empty);
      return;
    }

    dayEvents.forEach((ev) => {
      const done = isEventDoneOnDate(ev, selectedDateKey);
      const catMeta = CATEGORIES[ev.category] || CATEGORIES.compromissos;

      const card = document.createElement('article');
      card.className = `event-card${done ? ' is-done' : ''}`;

      const bar = document.createElement('div');
      bar.className = `event-accent-bar bar-${ev.category}`;

      const body = document.createElement('div');
      body.className = 'event-body';

      const topRow = document.createElement('div');
      topRow.className = 'event-top-row';

      const timeEl = document.createElement('span');
      timeEl.className = 'event-time';
      timeEl.textContent = ev.end ? `${ev.start} – ${ev.end}` : ev.start;

      const catPill = document.createElement('span');
      catPill.className = `event-cat-pill cat-${ev.category}`;
      catPill.textContent = `${catMeta.emoji} ${catMeta.label}`;

      topRow.append(timeEl, catPill);

      if (ev.repeatWeekly) {
        const repBadge = document.createElement('span');
        repBadge.className = 'muted-hint';
        repBadge.textContent = '↻ Semanal';
        topRow.appendChild(repBadge);
      }

      const titleEl = document.createElement('h3');
      titleEl.className = 'event-title';
      titleEl.textContent = ev.title;

      body.append(topRow, titleEl);

      if (ev.notes) {
        const notesEl = document.createElement('p');
        notesEl.className = 'event-notes';
        notesEl.textContent = ev.notes;
        body.appendChild(notesEl);
      }

      if (ev.alarmEnabled) {
        const alarmBtn = document.createElement('button');
        alarmBtn.type = 'button';
        alarmBtn.className = 'event-alarm-pill';
        const soundName = ev.alarmSoundLabel || getSelectedAlarmSoundLabel(ev.alarmSound || 'bell');
        const offsetTxt = ev.alarmOffsetMin > 0 ? ` (${ev.alarmOffsetMin} min antes)` : '';
        alarmBtn.textContent = `🔔 ${soundName}${offsetTxt}`;
        alarmBtn.title = 'Toque para ouvir o som desse lembrete';
        alarmBtn.addEventListener('click', () => {
          playAlarmSound(ev.alarmSound || 'bell', { preview: true });
        });
        body.appendChild(alarmBtn);
      }

      const actions = document.createElement('div');
      actions.className = 'event-actions';

      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = `event-check-btn${done ? ' is-checked' : ''}`;
      checkBtn.setAttribute('aria-label', `${done ? 'Desmarcar' : 'Concluir'} ${ev.title}`);
      checkBtn.setAttribute('aria-pressed', String(done));
      checkBtn.textContent = '✓';
      checkBtn.addEventListener('click', () => toggleEventDone(ev.id, selectedDateKey));

      const miniActions = document.createElement('div');
      miniActions.className = 'alarm-mini-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'icon-action-btn';
      editBtn.setAttribute('aria-label', `Editar ${ev.title}`);
      editBtn.textContent = '✏️';
      editBtn.addEventListener('click', () => openEventModal(ev));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-action-btn';
      delBtn.setAttribute('aria-label', `Excluir ${ev.title}`);
      delBtn.textContent = '🗑️';
      delBtn.addEventListener('click', () => deleteEvent(ev.id));

      miniActions.append(editBtn, delBtn);
      actions.append(checkBtn, miniActions);
      card.append(bar, body, actions);
      el.agendaList.appendChild(card);
    });
  }

  function updateAgendaBadge(todayKey) {
    const todayEvents = getEventsForDate(todayKey);
    const pendingCount = todayEvents.filter((ev) => !isEventDoneOnDate(ev, todayKey)).length;
    el.badgeAgenda.textContent = String(pendingCount);
    el.badgeAgenda.hidden = pendingCount === 0;
  }

  function toggleEventDone(eventId, dateKey) {
    const ev = state.events.find((item) => item.id === eventId);
    if (!ev) return;

    let nowDone = false;
    if (ev.repeatWeekly) {
      if (!Array.isArray(ev.completedDates)) ev.completedDates = [];
      const idx = ev.completedDates.indexOf(dateKey);
      if (idx >= 0) {
        ev.completedDates.splice(idx, 1);
      } else {
        ev.completedDates.push(dateKey);
        nowDone = true;
      }
    } else {
      ev.done = !ev.done;
      nowDone = ev.done;
    }
    ev.updatedAt = Date.now();

    saveState();
    renderAgenda();
    syncNativeAlarms(false);
    if (nowDone) {
      playChime('droplet');
      showToast('Compromisso concluído! Arrasou ✨', '🌸');
    }
  }

  function deleteEvent(eventId) {
    state.events = state.events.filter((ev) => ev.id !== eventId);
    markDeletedId(eventId);
    saveState();
    renderAgenda();
    syncNativeAlarms(false);
    showToast('Item removido da agenda', '🗑️');
  }

  async function populateEventSoundSelect(selectedSound = 'bell', customLabel = '') {
    const select = document.getElementById('event-alarm-sound');
    if (!select) return;
    await ensurePhoneSoundsCached();
    select.innerHTML = '';

    const options = [
      { value: 'bell', label: '🔔 Sininho doce' },
      { value: 'droplet', label: '💧 Gotinha mágica' },
      { value: 'lullaby', label: '🌸 Melodia carinhosa' },
      { value: 'system', label: '📱 Som do celular' }
    ];

    cachedPhoneSounds.forEach((item) => {
      if (item.kind === 'default') return;
      options.push({
        value: `system:${item.uri}`,
        label: `${item.kind === 'Alarme' ? '⏰' : '🔔'} ${item.title}`
      });
    });

    if (selectedSound && !options.some((o) => o.value === selectedSound)) {
      options.push({
        value: selectedSound,
        label: `🎵 ${customLabel || getSelectedAlarmSoundLabel(selectedSound)}`
      });
    }

    options.forEach((opt) => {
      const elOpt = document.createElement('option');
      elOpt.value = opt.value;
      elOpt.textContent = opt.label;
      select.appendChild(elOpt);
    });
    select.value = selectedSound || 'bell';
  }

  async function openEventModal(ev = null) {
    stopAllAudioPreviews();
    document.getElementById('modal-event-title').textContent = ev ? 'Editar item da agenda' : 'Novo item na agenda';
    document.getElementById('event-id').value = ev ? ev.id : '';
    document.getElementById('event-title').value = ev ? ev.title : '';
    document.getElementById('event-date').value = ev ? ev.date : selectedDateKey;
    document.getElementById('event-category').value = ev ? ev.category : 'autocuidado';
    document.getElementById('event-start').value = ev ? ev.start : '09:00';
    document.getElementById('event-end').value = ev ? (ev.end || '') : '';
    document.getElementById('event-notes').value = ev ? (ev.notes || '') : '';
    document.getElementById('event-repeat-weekly').checked = ev ? Boolean(ev.repeatWeekly) : false;

    const alarmEnabled = ev ? Boolean(ev.alarmEnabled) : true;
    document.getElementById('event-alarm-enabled').checked = alarmEnabled;
    document.getElementById('event-alarm-offset').value = String(ev?.alarmOffsetMin || 0);
    document.getElementById('event-alarm-config').hidden = !alarmEnabled;
    await populateEventSoundSelect(ev?.alarmSound || 'bell', ev?.alarmSoundLabel || '');
    openModal('modal-event');
  }

  // Ligação de eventos da interface
  function bindEvents() {
    // Abas inferiores + setas do teclado
    const tabs = Array.from(document.querySelectorAll('.nav-tab'));
    tabs.forEach((btn, idx) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') {
          const next = tabs[(idx + 1) % tabs.length];
          next.focus();
          switchTab(next.dataset.tab);
        } else if (e.key === 'ArrowLeft') {
          const prev = tabs[(idx - 1 + tabs.length) % tabs.length];
          prev.focus();
          switchTab(prev.dataset.tab);
        }
      });
    });

    // Mensagem carinhosa
    el.loveNoteBtn.addEventListener('click', () => cycleLoveNote());

    // Interação carinhosa ao tocar na Gotinha
    if (el.mascotStage) {
      el.mascotStage.addEventListener('click', () => {
        const total = getTodayLogs().reduce((s, x) => s + x.ml, 0);
        const pct = Math.round((total / state.profile.dailyGoalMl) * 100);
        if (pct >= 100) {
          playChime('lullaby');
          triggerFireworks(3);
          triggerKiss();
          showToast('Mwah! Beijinho da Gotinha toda feliz! 😘💖', '🎆');
        } else if (pct === 0) {
          playChime('droplet');
          showToast('Estou evaporando no deserto! Toma um copinho 🌵☀️', '💧');
        } else if (pct >= 50) {
          playChime('droplet');
          showToast('Tô ficando cada vez mais forte! Falta pouco 💪✨', '💜');
        } else {
          playChime('droplet');
          showToast('Adorei esse gole! Continua que já chego na metade 💙', '💧');
        }
      });
    }

    // Registro rápido de água (200, 300, 500 ml)
    document.querySelectorAll('.quick-drink-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        btn.classList.add('is-popped');
        setTimeout(() => btn.classList.remove('is-popped'), 180);
        logWater(Number(btn.dataset.ml), btn.dataset.label);
      });
    });

    el.btnUndoWater.addEventListener('click', undoLastWater);

    // Valor personalizado de água
    document.getElementById('btn-custom-water').addEventListener('click', () => {
      openModal('modal-custom-water');
    });

    document.querySelectorAll('.water-preset').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('custom-water-ml').value = btn.dataset.ml;
      });
    });

    document.getElementById('form-custom-water').addEventListener('submit', (e) => {
      e.preventDefault();
      const ml = Number(document.getElementById('custom-water-ml').value);
      closeModal('modal-custom-water');
      logWater(ml, 'Copo personalizado');
    });

    // Configurações / Personalização e Bluetooth
    const openSettings = () => {
      document.getElementById('setting-name').value = state.profile.name;
      document.getElementById('setting-goal').value = state.profile.dailyGoalMl;
      openModal('modal-settings');
      ensureBluetoothServerAndList();
    };
    document.getElementById('btn-open-settings').addEventListener('click', openSettings);
    document.getElementById('btn-goal-badge').addEventListener('click', openSettings);

    document.getElementById('btn-bt-refresh').addEventListener('click', ensureBluetoothServerAndList);
    document.getElementById('btn-bt-settings').addEventListener('click', async () => {
      const btPlugin = getBluetoothSyncPlugin();
      if (!btPlugin) {
        showToast('Abra o Bluetooth nas configurações do seu celular 📱', '📶');
        return;
      }
      try {
        await btPlugin.openBluetoothSettings();
      } catch {
        showToast('Abra as Configurações → Bluetooth do aparelho', '📱');
      }
    });

    document.querySelectorAll('.goal-preset').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('setting-goal').value = btn.dataset.goal;
      });
    });

    document.getElementById('form-settings').addEventListener('submit', (e) => {
      e.preventDefault();
      const nameVal = document.getElementById('setting-name').value.trim();
      const goalVal = Number(document.getElementById('setting-goal').value);
      state.profile.name = nameVal || 'meu bem';
      state.profile.dailyGoalMl = Math.max(800, Math.min(5000, goalVal || 2200));
      state.profile.updatedAt = Date.now();
      saveState();
      renderHeader();
      renderHydration();
      closeModal('modal-settings');
      showToast('Cantinho atualizado com carinho! 💖', '✨');
    });

    document.getElementById('btn-reset-demo').addEventListener('click', () => {
      state = createDefaultState();
      selectedDateKey = toDateKey(new Date());
      currentWeekStart = getStartOfWeek(new Date());
      saveState();
      renderAll();
      syncNativeAlarms(false);
      closeModal('modal-settings');
      showToast('Dados de exemplo restaurados!', '🌸');
    });

    // Alarmes
    document.getElementById('btn-new-alarm').addEventListener('click', () => openAlarmModal());

    document.getElementById('btn-test-chime').addEventListener('click', async () => {
      const firstEnabled = state.alarms.find((a) => a.enabled);
      const soundToTest = firstEnabled?.sound || 'bell';
      const alarmClock = getAlarmClockPlugin();
      if (alarmClock) {
        await ensureNativeNotificationPermission(true);
        await ensureCustomSoundExported(alarmClock, soundToTest);
        try {
          await alarmClock.testAlarm({
            seconds: 5,
            alarmId: 'teste',
            alarmTime: '',
            title: 'Gotinha 💧 (Teste)',
            body: 'Teste de alarme: assim que vai tocar! 💙',
            sound: soundToTest
          });
          showToast('O alarme de teste toca em 5 segundos. Pode bloquear a tela! 🔔', '⏰');
        } catch {
          showToast('Não foi possível testar o alarme', '⚠️');
        }
        return;
      }
      playAlarmSound(soundToTest, { preview: true });
      showToast(`Tocando: ${getSelectedAlarmSoundLabel(soundToTest, firstEnabled?.soundLabel)} 🔔`, '🎵');
    });

    // Seleção de toques com prévia instantânea ao clicar
    document.querySelectorAll('#alarm-sound-picker .sound-option-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.sound;
        const lbl = btn.dataset.label;
        setAlarmSoundSelection(val, lbl);
        playAlarmSound(val, { preview: true });
      });
    });

    document.getElementById('btn-stop-sound-preview').addEventListener('click', stopAllAudioPreviews);

    const customFileInput = document.getElementById('custom-sound-file');
    const customPlayBtn = document.getElementById('btn-play-custom-sound');

    document.getElementById('btn-pick-custom-sound').addEventListener('click', () => {
      customFileInput.value = '';
      customFileInput.click();
    });

    customPlayBtn.addEventListener('click', () => {
      const val = customPlayBtn.dataset.sound;
      const lbl = customPlayBtn.dataset.label;
      if (!val) return;
      setAlarmSoundSelection(val, lbl);
      playAlarmSound(val, { preview: true });
    });

    customFileInput.addEventListener('change', async () => {
      const file = customFileInput.files?.[0];
      if (!file) return;
      if (file.size > 8 * 1024 * 1024) {
        showToast('Escolha um áudio menor que 8 MB para salvar no celular', '⚠️');
        return;
      }

      const audioId = createId('snd');
      const soundKey = `custom:${audioId}`;
      const cleanName = file.name.replace(/\.[^/.]+$/, '').slice(0, 32) || 'Áudio do celular';

      try {
        await saveCustomAudio(audioId, file, cleanName);
        customPlayBtn.dataset.sound = soundKey;
        customPlayBtn.dataset.label = cleanName;
        customPlayBtn.textContent = `🎵 ${cleanName}`;
        customPlayBtn.hidden = false;
        setAlarmSoundSelection(soundKey, cleanName);
        playAlarmSound(soundKey, { preview: true });
        showToast(`Som "${cleanName}" selecionado! 🎵`, '✨');
      } catch {
        showToast('Não foi possível salvar esse áudio', '⚠️');
      }
    });

    document.getElementById('btn-enable-notifications').addEventListener('click', async () => {
      const nativePlugin = getLocalNotificationsPlugin();
      if (nativePlugin) {
        const granted = await ensureNativeNotificationPermission(true);
        const alarmClock = getAlarmClockPlugin();
        if (alarmClock) {
          try {
            const status = await alarmClock.getStatus();
            if (status && status.exactAllowed === false) {
              showToast('Ative "Alarmes e lembretes" para a Gotinha tocar na hora certa ⏰', '⚠️');
              await alarmClock.openExactAlarmSettings();
            }
          } catch {
            // Ignora
          }
        }
        if (granted) {
          await syncNativeAlarms(false);
          showToast('Alarmes nativos ativados no celular! 🔔', '💌');
        } else {
          showToast('Permita as notificações nas configurações do Android 📱', '⚠️');
        }
        return;
      }

      if (!('Notification' in window)) {
        showToast('Este navegador usa alertas visuais aqui dentro do app 💖', '💌');
        return;
      }
      try {
        const res = await Notification.requestPermission();
        updateNotificationButtonState();
        if (res === 'granted') {
          showToast('Avisos fofos ativados! 💌', '🔔');
        } else {
          showToast('Sem problemas! Os alertas continuam aparecendo no app 💙', '💧');
        }
      } catch {
        showToast('Abra o app via link HTTPS para ativar notificações do sistema', '📱');
      }
    });

    document.querySelectorAll('#alarm-suggestions .suggestion-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('alarm-label').value = btn.dataset.suggest;
      });
    });

    document.querySelectorAll('#alarm-days-picker .day-toggle').forEach((btn) => {
      btn.addEventListener('click', () => {
        const current = btn.getAttribute('aria-pressed') === 'true';
        btn.setAttribute('aria-pressed', String(!current));
      });
    });

    document.querySelectorAll('#alarm-mode-toggle .mode-switch-btn').forEach((btn) => {
      btn.addEventListener('click', () => setAlarmModalMode(btn.dataset.mode));
    });

    document.querySelectorAll('.interval-chip').forEach((btn) => {
      btn.addEventListener('click', () => setAlarmIntervalMinutes(btn.dataset.minutes, true));
    });

    document.getElementById('alarm-interval-minutes').addEventListener('input', (e) => {
      setAlarmIntervalMinutes(e.target.value, false);
    });

    document.getElementById('form-alarm').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('alarm-id').value;
      const mode = document.getElementById('alarm-mode').value === 'interval' ? 'interval' : 'fixed';
      const time = document.getElementById('alarm-time').value || '09:00';
      const startTime = document.getElementById('alarm-start-time').value || '08:00';
      const endTime = document.getElementById('alarm-end-time').value || '22:00';
      const rawInterval = Math.round(Number(document.getElementById('alarm-interval-minutes').value));
      const intervalMinutes = Number.isFinite(rawInterval) ? Math.max(15, Math.min(480, rawInterval)) : 60;
      const respectAgenda = document.getElementById('alarm-respect-agenda').checked;

      if (mode === 'interval') {
        const sMin = parseHmToMinutes(startTime);
        const eMin = parseHmToMinutes(endTime);
        if (sMin === null || eMin === null || eMin < sMin) {
          showToast('O horário final precisa ser depois do horário inicial ⏰', '⚠️');
          return;
        }
      }

      const label = document.getElementById('alarm-label').value.trim() || 'Hora de beber água! 💧';
      const sound = document.getElementById('alarm-sound').value || 'bell';
      const soundLabel = document.getElementById('alarm-sound-label').value || getSelectedAlarmSoundLabel(sound);
      const days = Array.from(document.querySelectorAll('#alarm-days-picker .day-toggle'))
        .filter((b) => b.getAttribute('aria-pressed') === 'true')
        .map((b) => Number(b.dataset.day));

      const fields = {
        mode,
        time: mode === 'interval' ? startTime : time,
        startTime,
        endTime,
        intervalMinutes,
        respectAgenda,
        label,
        days,
        sound,
        soundLabel,
        updatedAt: Date.now()
      };

      if (id) {
        const existing = state.alarms.find((a) => a.id === id);
        if (existing) Object.assign(existing, fields);
      } else {
        state.alarms.push({
          id: createId('al'),
          ...fields,
          enabled: true
        });
      }

      saveState();
      renderAlarms();
      syncNativeAlarms(true);
      closeModal('modal-alarm');
      showToast(id ? 'Alarme atualizado!' : 'Alarme criado com carinho!', '⏰');
    });

    // Ações do alarme tocando
    document.querySelectorAll('.ring-water-preset').forEach((btn) => {
      btn.addEventListener('click', () => {
        updateRingWaterUI(btn.dataset.ml, true);
      });
    });

    document.getElementById('ring-water-ml').addEventListener('input', (e) => {
      updateRingWaterUI(e.target.value, false);
    });

    document.getElementById('btn-ring-drink').addEventListener('click', () => {
      const raw = Math.round(Number(document.getElementById('ring-water-ml')?.value));
      const ml = Number.isFinite(raw) ? Math.max(10, Math.min(5000, raw)) : 200;
      try {
        localStorage.setItem(RING_AMOUNT_STORAGE_KEY, String(ml));
      } catch {
        // Ignora erro
      }
      stopAllAudioPreviews();
      closeModal('modal-alarm-ring');
      logWater(ml, 'Lembrete do alarme');
    });

    document.getElementById('btn-ring-snooze').addEventListener('click', () => {
      stopAllAudioPreviews();
      if (ringingAlarmId) {
        const alarm = findRingingItemById(ringingAlarmId);
        if (!getAlarmClockPlugin()) {
          snoozedAlarms.set(ringingAlarmId, Date.now() + 10 * 60 * 1000);
        }
        scheduleNativeSnooze(alarm);
      }
      closeModal('modal-alarm-ring');
      showToast('Alarme adiado por 10 minutinhos 💤', '⏰');
    });

    document.getElementById('btn-ring-dismiss').addEventListener('click', () => {
      stopAllAudioPreviews();
      closeModal('modal-alarm-ring');
    });

    // Agenda
    document.getElementById('btn-prev-week').addEventListener('click', () => {
      currentWeekStart = addDays(currentWeekStart, -7);
      selectedDateKey = toDateKey(currentWeekStart);
      renderAgenda();
    });

    document.getElementById('btn-next-week').addEventListener('click', () => {
      currentWeekStart = addDays(currentWeekStart, 7);
      selectedDateKey = toDateKey(currentWeekStart);
      renderAgenda();
    });

    document.getElementById('btn-today-week').addEventListener('click', () => {
      const today = new Date();
      currentWeekStart = getStartOfWeek(today);
      selectedDateKey = toDateKey(today);
      renderAgenda();
    });

    document.getElementById('btn-new-event').addEventListener('click', () => openEventModal());

    document.getElementById('event-alarm-enabled').addEventListener('change', (e) => {
      document.getElementById('event-alarm-config').hidden = !e.target.checked;
    });

    document.getElementById('btn-preview-event-sound').addEventListener('click', () => {
      const sound = document.getElementById('event-alarm-sound').value || 'bell';
      playAlarmSound(sound, { preview: true });
    });

    document.getElementById('form-event').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('event-id').value;
      const title = document.getElementById('event-title').value.trim();
      const date = document.getElementById('event-date').value;
      const category = document.getElementById('event-category').value;
      const start = document.getElementById('event-start').value;
      const end = document.getElementById('event-end').value;
      const notes = document.getElementById('event-notes').value.trim();
      const repeatWeekly = document.getElementById('event-repeat-weekly').checked;
      const alarmEnabled = document.getElementById('event-alarm-enabled').checked;
      const alarmOffsetMin = Number(document.getElementById('event-alarm-offset').value) || 0;
      const soundSelect = document.getElementById('event-alarm-sound');
      const alarmSound = soundSelect.value || 'bell';
      const alarmSoundLabel = soundSelect.selectedOptions?.[0]?.textContent?.replace(/^[^\wÀ-ÿ]+\s*/u, '') ||
        getSelectedAlarmSoundLabel(alarmSound);

      if (!title || !date || !start) return;

      const evFields = {
        title,
        date,
        start,
        end,
        category,
        notes,
        repeatWeekly,
        alarmEnabled,
        alarmOffsetMin,
        alarmSound,
        alarmSoundLabel,
        updatedAt: Date.now()
      };

      if (id) {
        const existing = state.events.find((item) => item.id === id);
        if (existing) Object.assign(existing, evFields);
      } else {
        state.events.push({
          id: createId('ev'),
          ...evFields,
          done: false,
          completedDates: []
        });
      }

      selectedDateKey = date;
      currentWeekStart = getStartOfWeek(parseDateKey(date));
      saveState();
      renderAgenda();
      syncNativeAlarms(alarmEnabled);
      closeModal('modal-event');
      showToast(id ? 'Agenda atualizada!' : 'Adicionado à agenda!', '📅');
    });

    // Fechar modais via botão, backdrop ou ESC
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const openDialog = document.querySelector('.modal-backdrop:not([hidden])');
        if (openDialog) closeModal(openDialog.id);
      }
    });
  }

  function renderAll() {
    renderHeader();
    renderHydration();
    renderAlarms();
    renderAgenda();
    updateNotificationButtonState();
  }

  function registerServiceWorkerSafely() {
    if (getLocalNotificationsPlugin()) return;
    if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function initNativeListeners() {
    const alarmClock = getAlarmClockPlugin();
    if (alarmClock) {
      try {
        alarmClock.addListener('alarmRinging', (data) => showNativeRingingPopup(data));
        alarmClock.addListener('alarmStopped', () => {
          const ringModal = document.getElementById('modal-alarm-ring');
          if (ringModal && !ringModal.hidden) {
            ringModal.hidden = true;
            ringingAlarmId = null;
          }
        });
      } catch {
        // Listener opcional
      }
      applyFiredNativeAlarms().finally(() => {
        syncNativeAlarms(true);
        checkNativeRingingAlarm();
      });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          applyFiredNativeAlarms();
          checkNativeRingingAlarm();
        }
      });
    }

    const plugin = getLocalNotificationsPlugin();
    if (plugin && !alarmClock) {
      syncNativeAlarms(true);
      try {
        plugin.addListener('localNotificationReceived', (notification) => {
          const extra = notification?.extra || {};
          const alarm = state.alarms.find((a) => a.id === extra.alarmId) || {
            id: extra.alarmId || 'native',
            time: extra.alarmTime || new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
            label: notification?.body || 'Hora de beber água! 💧',
            sound: 'bell'
          };
          triggerAlarmPopup(alarm, alarm.time);
        });
      } catch {
        // Listener opcional
      }
    }

    const btPlugin = getBluetoothSyncPlugin();
    if (btPlugin) {
      const startSilentBtServer = () => {
        btPlugin.startServer({ payload: JSON.stringify(state), silent: true }).catch(() => {});
      };
      btPlugin.setLocalPayload({ payload: JSON.stringify(state) }).catch(() => {});
      startSilentBtServer();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          startSilentBtServer();
        }
      });
      try {
        btPlugin.addListener('syncPayloadReceived', (event) => {
          if (event?.payload) {
            applyMergedRemotePayload(event.payload, 'Bluetooth');
          }
        });
      } catch {
        // Listener opcional
      }
    }
  }

  function init() {
    bindEvents();
    renderAll();
    registerServiceWorkerSafely();
    initNativeListeners();

    // Verifica alarmes a cada 10s e atualiza saudação/virada do dia
    let lastKnownDateKey = toDateKey(new Date());
    setInterval(() => {
      const currentDateKey = toDateKey(new Date());
      if (currentDateKey !== lastKnownDateKey) {
        lastKnownDateKey = currentDateKey;
        selectedDateKey = currentDateKey;
        currentWeekStart = getStartOfWeek(new Date());
        renderAll();
      }
      checkScheduledAlarms();
    }, 10000);
  }

  init();
})();
