/*
  Snooze Patrol - ESP32 firmware
  Road Safety Innovation Challenge and Hackathon 2027

  What it does
  1. Reads an IR eye-blink sensor.
  2. If the eye stays closed for 5 seconds, it turns the buzzer on and sends
     "ALERT" to the phone over Bluetooth Low Energy (BLE).
  3. If the driver opens their eyes and blinks fast 5 times within 5 seconds,
     it turns the buzzer off and sends "CANCEL".
  The phone app runs the 10-second countdown and prepares the SOS.

  Board: any ESP32 dev board, using the "esp32 by Espressif Systems" core.

  CHECK BEFORE UPLOADING
  - The pin numbers below must match your wiring.
  - EYE_CLOSED_LEVEL: open Serial Monitor (115200 baud), close your eye and
    see whether the sensor reads 1 or 0. Set EYE_CLOSED_LEVEL to that value.
  - Active buzzer (beeps on its own when powered): leave as is.
    Passive buzzer (needs a tone): set PASSIVE_BUZZER to true.
*/

#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>

// ---------- Settings ----------
const int  SENSOR_PIN        = 34;    // blink sensor OUT
const int  BUZZER_PIN        = 25;    // buzzer +
const int  EYE_CLOSED_LEVEL  = HIGH;  // reading when the eye is closed
const bool PASSIVE_BUZZER    = false;

const unsigned long CLOSED_ALARM_MS = 5000;  // eyes closed this long -> alarm
const unsigned long BLINK_MAX_MS    = 600;   // a closure shorter than this counts as a blink
const int           CANCEL_BLINKS   = 5;     // blinks needed to cancel
const unsigned long CANCEL_WINDOW_MS = 5000; // ...within this time
const unsigned long DEBOUNCE_MS     = 30;

// BLE names: the app looks for these exact values
#define DEVICE_NAME  "Snooze Patrol"
#define SERVICE_UUID "6e5a1001-5b1d-4c3e-9f6a-2b7d0c1e8a01"
#define STATUS_UUID  "6e5a1002-5b1d-4c3e-9f6a-2b7d0c1e8a01"

// ---------- State ----------
BLECharacteristic *statusChar = nullptr;
bool phoneConnected = false;

bool eyeClosed = false;              // debounced eye state
bool lastRaw = false;
unsigned long rawChangedAt = 0;
unsigned long closedSince = 0;

bool alarmOn = false;
int  blinkCount = 0;
unsigned long firstBlinkAt = 0;

// ---------- BLE ----------
class ServerCallbacks : public BLEServerCallbacks {
  void onConnect(BLEServer *server) override {
    phoneConnected = true;
    Serial.println("Phone connected");
  }
  void onDisconnect(BLEServer *server) override {
    phoneConnected = false;
    Serial.println("Phone disconnected, advertising again");
    BLEDevice::startAdvertising();
  }
};

void sendStatus(const char *msg) {
  Serial.print("Send: ");
  Serial.println(msg);
  if (statusChar != nullptr) {
    statusChar->setValue((uint8_t *)msg, strlen(msg));
    if (phoneConnected) statusChar->notify();
  }
}

void setupBLE() {
  BLEDevice::init(DEVICE_NAME);
  BLEServer *server = BLEDevice::createServer();
  server->setCallbacks(new ServerCallbacks());

  BLEService *service = server->createService(SERVICE_UUID);
  statusChar = service->createCharacteristic(
      STATUS_UUID,
      BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY);
  statusChar->addDescriptor(new BLE2902());
  statusChar->setValue("OK");
  service->start();

  BLEAdvertising *adv = BLEDevice::getAdvertising();
  adv->addServiceUUID(SERVICE_UUID);
  adv->setScanResponse(true);
  BLEDevice::startAdvertising();
  Serial.println("Advertising as \"" DEVICE_NAME "\"");
}

// ---------- Buzzer ----------
void buzzer(bool on) {
  if (PASSIVE_BUZZER) {
    if (on) tone(BUZZER_PIN, 2500);
    else noTone(BUZZER_PIN);
  } else {
    digitalWrite(BUZZER_PIN, on ? HIGH : LOW);
  }
}

void startAlarm() {
  alarmOn = true;
  blinkCount = 0;
  buzzer(true);
  sendStatus("ALERT");
}

void cancelAlarm() {
  alarmOn = false;
  blinkCount = 0;
  buzzer(false);
  sendStatus("CANCEL");
}

// ---------- Setup and loop ----------
void setup() {
  Serial.begin(115200);
  pinMode(SENSOR_PIN, INPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  buzzer(false);
  setupBLE();
}

void loop() {
  unsigned long now = millis();
  bool raw = (digitalRead(SENSOR_PIN) == EYE_CLOSED_LEVEL);

  // Debounce: accept a change only after it has been steady for DEBOUNCE_MS
  if (raw != lastRaw) {
    lastRaw = raw;
    rawChangedAt = now;
  }

  if ((now - rawChangedAt) >= DEBOUNCE_MS && raw != eyeClosed) {
    eyeClosed = raw;

    if (eyeClosed) {
      closedSince = now;                       // eye just closed
    } else {
      unsigned long closedFor = now - closedSince;  // eye just opened
      if (alarmOn && closedFor < BLINK_MAX_MS) {
        // a quick blink while the alarm is on
        if (blinkCount == 0 || (now - firstBlinkAt) > CANCEL_WINDOW_MS) {
          blinkCount = 0;
          firstBlinkAt = now;
        }
        blinkCount++;
        Serial.print("Cancel blink ");
        Serial.println(blinkCount);
        if (blinkCount >= CANCEL_BLINKS) cancelAlarm();
      }
    }
  }

  // Eyes closed too long -> alarm
  if (!alarmOn && eyeClosed && (now - closedSince) >= CLOSED_ALARM_MS) {
    startAlarm();
  }

  delay(5);
}
