// Snooze Patrol companion web app
// Receives ALERT / CANCEL from the glasses over Web Bluetooth, runs a
// 10-second countdown, then prepares the SOS text, calls and first-aid steps.

// Must match the ESP32 firmware
const DEVICE_NAME = 'Snooze Patrol';
const SERVICE_UUID = '6e5a1001-5b1d-4c3e-9f6a-2b7d0c1e8a01';
const STATUS_UUID = '6e5a1002-5b1d-4c3e-9f6a-2b7d0c1e8a01';
const COUNTDOWN_SECONDS = 10;

const $ = (id) => document.getElementById(id);
let contacts = [];
let lastFix = null;          // {lat, lng, accuracy, time}
let countdownTimer = null;
let beepTimer = null;
let audioCtx = null;
let wakeLock = null;

// ---------- Saved data (kept on this phone only) ----------
function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}

// ---------- Contacts ----------
function renderContacts() {
  const list = $('contact-list');
  list.innerHTML = '';
  if (contacts.length === 0) {
    list.innerHTML = '<li class="hint">No contacts yet.</li>';
    return;
  }
  contacts.forEach((c, i) => {
    const li = document.createElement('li');
    li.textContent = `${c.name} – ${c.phone}`;
    const del = document.createElement('button');
    del.textContent = 'Remove';
    del.onclick = () => { contacts.splice(i, 1); save('contacts', contacts); renderContacts(); };
    li.appendChild(del);
    list.appendChild(li);
  });
}

$('contact-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('contact-name').value.trim();
  const phone = $('contact-phone').value.replace(/[^\d+]/g, '');
  if (!name || phone.length < 10) { alert('Enter a name and a valid mobile number.'); return; }
  contacts.push({ name, phone });
  save('contacts', contacts);
  $('contact-form').reset();
  renderContacts();
});

// ---------- Location ----------
function startLocation() {
  if (!('geolocation' in navigator)) {
    $('gps-status').textContent = 'Location is not available on this browser.';
    return;
  }
  navigator.geolocation.watchPosition(
    (pos) => {
      lastFix = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: Math.round(pos.coords.accuracy),
        time: Date.now(),
      };
      save('lastFix', lastFix);
      $('gps-status').textContent =
        `Location ready (±${lastFix.accuracy} m): ${lastFix.lat.toFixed(5)}, ${lastFix.lng.toFixed(5)}`;
    },
    (err) => {
      $('gps-status').textContent = lastFix
        ? `GPS lost (${err.message}). Using last known location.`
        : `Location error: ${err.message}`;
    },
    { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
  );
}

function mapsLink(fix) {
  return `https://maps.google.com/?q=${fix.lat},${fix.lng}`;
}

// ---------- Bluetooth ----------
async function connectGlasses() {
  if (!navigator.bluetooth) {
    alert('Web Bluetooth is not supported here. Use Chrome on Android.');
    return;
  }
  unlockAudio();
  try {
    $('bt-status').textContent = 'Searching…';
    const device = await navigator.bluetooth.requestDevice({
      filters: [{ name: DEVICE_NAME }],
      optionalServices: [SERVICE_UUID],
    });
    device.addEventListener('gattserverdisconnected', () => {
      $('bt-status').textContent = 'Disconnected – tap Connect again';
    });
    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(SERVICE_UUID);
    const status = await service.getCharacteristic(STATUS_UUID);
    status.addEventListener('characteristicvaluechanged', (e) => {
      const msg = new TextDecoder().decode(e.target.value).trim();
      handleMessage(msg);
    });
    await status.startNotifications();
    $('bt-status').textContent = `Connected to ${device.name}`;
    keepScreenOn();
  } catch (err) {
    $('bt-status').textContent = `Not connected (${err.message})`;
  }
}

function handleMessage(msg) {
  if (msg === 'ALERT') startAlert();
  else if (msg === 'CANCEL') cancelAlert();
}

// ---------- Alert and countdown ----------
function startAlert() {
  if (countdownTimer) return;              // already counting down
  let left = COUNTDOWN_SECONDS;
  $('countdown').textContent = left;
  $('sos').classList.add('hidden');
  $('alert').classList.remove('hidden');
  startBeeping();
  if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 400]);
  countdownTimer = setInterval(() => {
    left -= 1;
    $('countdown').textContent = left;
    if (left <= 0) {
      stopCountdown();
      showSOS();
    }
  }, 1000);
}

function cancelAlert() {
  stopCountdown();
  stopBeeping();
  $('alert').classList.add('hidden');
}

function stopCountdown() {
  clearInterval(countdownTimer);
  countdownTimer = null;
}

// ---------- SOS ----------
function showSOS() {
  stopBeeping();
  $('alert').classList.add('hidden');
  $('sos').classList.remove('hidden');

  const fix = lastFix || load('lastFix', null);
  let text = 'SOS from Snooze Patrol: the driver did not respond to the drowsiness alarm and may need help.';
  if (fix) {
    const age = Math.round((Date.now() - fix.time) / 60000);
    text += ` Location: ${mapsLink(fix)} (±${fix.accuracy} m${age > 1 ? `, ${age} min old` : ''})`;
    $('sos-location').textContent = `Location: ${fix.lat.toFixed(5)}, ${fix.lng.toFixed(5)}`;
    $('hospitals').href = `https://www.google.com/maps/search/hospital/@${fix.lat},${fix.lng},13z`;
  } else {
    text += ' Location not available.';
    $('sos-location').textContent = 'Location not available.';
    $('hospitals').href = 'https://www.google.com/maps/search/hospital+near+me';
  }

  const numbers = contacts.map((c) => c.phone).join(',');
  $('send-sms').href = `sms:${numbers}?body=${encodeURIComponent(text)}`;
  if (!numbers) $('send-sms').textContent = 'Send SOS text (no contacts saved)';
  else $('send-sms').textContent = 'Send SOS text';
}

// ---------- Phone alarm sound ----------
function unlockAudio() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch { audioCtx = null; }
}

function beep() {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.frequency.value = 880;
  gain.gain.value = 0.3;
  osc.connect(gain).connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.25);
}

function startBeeping() { beep(); beepTimer = setInterval(beep, 600); }
function stopBeeping() { clearInterval(beepTimer); beepTimer = null; }

// ---------- Keep the screen awake while driving ----------
async function keepScreenOn() {
  try {
    if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
  } catch { /* not supported or refused */ }
}
document.addEventListener('visibilitychange', () => {
  if (wakeLock !== null && document.visibilityState === 'visible') keepScreenOn();
});

// ---------- Buttons ----------
$('connect').addEventListener('click', connectGlasses);
$('simulate').addEventListener('click', () => { unlockAudio(); startAlert(); });
$('cancel').addEventListener('click', cancelAlert);
$('close-sos').addEventListener('click', () => $('sos').classList.add('hidden'));

// ---------- Start ----------
contacts = load('contacts', []);
renderContacts();
startLocation();
