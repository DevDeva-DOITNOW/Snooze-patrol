# Snooze Patrol

**Anti-sleep glasses that wake a dozing driver and call for help if they don't respond.**

Road Safety Innovation Challenge and Hackathon 2027 · Theme 3: Emergency Care that Saves Crash Victims
Built by Devaagyh Dixit (solo), Class 8, City Montessori School, Gomti Nagar II (Cambridge), Lucknow

**Live app:** https://devdeva-doitnow.github.io/snooze-patrol/app/ · **Repository:** https://github.com/DevDeva-DOITNOW/snooze-patrol

---

## 1. What it does

Snooze Patrol works in three stages:

1. **Wake.** An eye-blink sensor on the glasses watches the driver's eyes. If they stay closed for 5 seconds, the ESP32 sounds a loud buzzer.
2. **Check.** The glasses send an alert to the phone over Bluetooth, and the app starts a 10-second countdown. The driver cancels it by opening their eyes and blinking fast 5 times within 5 seconds. Their hands stay on the wheel.
3. **Call for help.** If nobody cancels, the app opens a pre-filled SOS text message with the phone's GPS location, addressed to the emergency contacts, which is sent with one tap. It then shows the nearest hospitals, the 108 and 112 ambulance numbers, and a step-by-step first-aid checklist for whoever reaches the car.

**Who it is for:** private-car and taxi drivers on the Bareilly (Uttar Pradesh) to Nainital (Uttarakhand) route, where a highway stretch is followed by hill roads.

---

## 2. Repository contents

```
snooze-patrol/
├── README.md                     this file
├── firmware/
│   └── snooze_patrol/
│       └── snooze_patrol.ino     ESP32 code (alarm, 5-blink cancel, Bluetooth alert)
├── app/
│   ├── index.html                companion web app
│   ├── app.js
│   └── style.css
├── docs/
│   ├── wiring.svg                circuit diagram
│   ├── test-results.md           full test log
│   ├── app-alert.png             app countdown screen (test run)
│   └── app-sos.png               app SOS screen (test run, sample location)
└── LICENSE
```

---

## 3. Hardware

| Part | Quantity | Purpose |
|---|---|---|
| Spectacle frame | 1 | Holds the sensor in front of one eye |
| ESP32 development board | 1 | Times the eye closure, sounds the buzzer, sends the Bluetooth alert |
| IR eye-blink sensor module | 1 | Detects whether the eye is open or closed |
| Buzzer | 1 | Loud alarm |
| Battery pack | 1 | Powers the ESP32 and sensor |
| Wires | as needed | Connections |

**Approximate cost:** Rs 1,500 for all parts.

### Wiring

| From | To (ESP32 pin) |
|---|---|
| Blink sensor VCC | 3.3V |
| Blink sensor GND | GND |
| Blink sensor OUT | GPIO 34 |
| Buzzer + | GPIO 25 |
| Buzzer − | GND |

A diagram is in `docs/wiring.svg`. The full test log is in `docs/test-results.md`.

---

## 4. How to run it

### 4.1 Upload the ESP32 code

1. Install the [Arduino IDE](https://www.arduino.cc/en/software).
2. Add ESP32 support: **File → Preferences → Additional Boards Manager URLs**. Add the Espressif ESP32 URL, then install **esp32 by Espressif Systems** from **Tools → Board → Boards Manager**.
3. Open `firmware/snooze_patrol/snooze_patrol.ino`.
4. Pick your board under **Tools → Board**, and its port under **Tools → Port**.
5. Click **Upload**.
6. Open **Serial Monitor** at 115200 baud to watch the sensor readings.

### 4.2 Open the companion app

The app uses **Web Bluetooth**, which only works on secure (HTTPS) pages in **Chrome on Android** (or desktop Chrome).

1. Open the app at https://devdeva-doitnow.github.io/snooze-patrol/app/
2. Tap **Connect glasses** and choose **Snooze Patrol** from the list.
3. Allow location access when asked.
4. Add at least one emergency contact.

### 4.3 Try it

1. Wear the glasses and close your eyes for 5 seconds. The buzzer sounds and the phone starts a 10-second countdown.
2. **To cancel:** open your eyes and blink fast 5 times within 5 seconds.
3. **Without the glasses:** tap **Simulate alert** on the home screen to run the same countdown and SOS.
4. A passenger can also tap **I'm awake – cancel** on the phone during the countdown.
5. **To test the SOS:** keep your eyes closed until the countdown ends. The app opens a pre-filled SMS with your location (tap Send), then shows the hospital list and first-aid steps.

---

## 5. Test results

Tests were run on the prototype glasses before submission.

| Condition | Deliberate eye closures | Alarms triggered | Detection | False alarms (normal blinking, 2 min) |
|---|---|---|---|---|
| Daylight, indoors | 30 | 29 | 97% | 2 |
| Dark room / night | 12 | 10 | 83% | 3 |
| Head turned / looking down | 15 | 13 | 87% | 0 |
| Parked car, engine on | 15 | 15 | 100% | 1 |
| **Total** | **72** | **67** | **93%** | **6 in 8 min** |
| Wearing spectacles | not tested | | | |
| Wearing sunglasses | not tested | | | |

---

## 6. Known limitations

- **The 5-second trigger is long.** At 80 km/h a car travels about 111 m in 5 seconds. A shorter setting still needs testing against the false-alarm rate.
- **Detection is weaker in the dark:** 10 of 12 closures in a dark room.
- **There are false alarms:** 6 in 8 minutes of normal blinking. The countdown and the 5-blink cancel stop these from becoming false SOS calls.
- **Not yet tested** with spectacles or sunglasses.
- **Web Bluetooth** works in Chrome on Android. iPhone browsers do not support it.
- **The SOS needs one tap.** A web app cannot send an SMS by itself, so it opens a pre-filled message that someone must send. A fully unconscious driver with no bystander would not send it; an automatic internet alert is a planned next step.
- **GPS and internet** can be weak on hill roads. The app keeps the last known location and shows helpline numbers that work offline.
- **It detects closed eyes, not attention.** A distracted driver with open eyes is not detected.
- **Not yet tested in rain** or with oncoming headlight glare at night.

---

## 7. Real-world use

- **Road users protected:** private-car and taxi drivers first, then bus and truck drivers; also passengers, other road users and the first bystander at the scene.
- **Who would deploy it:** taxi operators and car-rental companies serving hill routes, and private car owners who drive to the hills.
- **Pilot:** one operator on the Bareilly to Nainital route, measuring alarms per trip and false alarms in real driving.
- **Running it after the pilot:** about Rs 1,500 in parts per pair of glasses; the app is free and needs no app store. Hospital lists and helpline numbers need keeping up to date.
- **Next versions:** a smaller rechargeable clip-on, a shorter tested trigger time, and automatic SOS sending over the internet.

## 8. Credits

- **Statistics:** Road Safety Innovation Challenge and Hackathon 2027 challenge brief (2024 figures).
- **Libraries and tools:** Arduino IDE; ESP32 Arduino core by Espressif Systems (including its BLE library); the browser's Web Bluetooth, Geolocation, Web Audio and Screen Wake Lock APIs; Google Maps links for location and nearby hospitals.
- No other libraries, icon sets or data sets are used.

---

## 9. License

MIT License. See `LICENSE`.
