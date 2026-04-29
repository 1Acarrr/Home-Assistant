# 🏠 Smart Home Control System (Akıllı Ev Kontrol Sistemi)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![React Native](https://img.shields.io/badge/React_Native-0.83.0-61DAFB?logo=react&logoColor=white)](https://reactnative.dev/)
[![Firebase](https://img.shields.io/badge/Firebase-Realtime_DB-FFCA28?logo=firebase&logoColor=white)](https://firebase.google.com/)
[![ESP32](https://img.shields.io/badge/ESP32-WROOM--32-E7352C?logo=espressif&logoColor=white)](https://www.espressif.com/)

A comprehensive **Smart Home Automation and Security System** based on the **ESP32** microcontroller, integrated with **Firebase Realtime Database**, and managed via a **React Native** mobile application. Developed as part of a Microprocessors course, this system combines hardware and software layers with modern IoT principles.

---

## 📱 Application Screenshots

<div align="center">
  <img src="assets/screenshots/001.jpg" width="200" alt="Home Screen"/>
  <img src="assets/screenshots/002.jpg" width="200" alt="Security"/>
  <img src="assets/screenshots/003.jpg" width="200" alt="Sensors"/>
  <img src="assets/screenshots/004.jpg" width="200" alt="Settings"/>
  <br/>
  <img src="assets/screenshots/005.jpg" width="200" alt="Control Panel"/>
  <img src="assets/screenshots/006.jpg" width="200" alt="Monitoring"/>
  <img src="assets/screenshots/007.jpg" width="200" alt="Logs"/>
  <img src="assets/screenshots/008.jpg" width="200" alt="Alerts"/>
</div>

---

## 🚀 Key Features

- **💡 Smart Lighting**: Real-time LED control via Firebase and HTTP Server.
- **🔥 Fire Safety**: Smoke and gas detection with MQ-2 sensor and audible alerts.
- **🛡️ Security System**: Motion detection using PIR sensor with instant mobile notifications.
- **⚠️ Earthquake Protection**: Shake detection with MPU6050 and automatic "Disaster Mode" activation.
- **🚪 Smart Door**: Door lock/unlock mechanism controlled by a Servo motor.
- **⚡ Real-time Monitoring**: Live tracking of sensor data through the mobile app.
- **🏗️ Non-Blocking Architecture**: Queue-based software structure to prevent Firebase latency.

---

## 🛠️ Technological Stack

### Hardware Layer
- **ESP32 (WROOM-32)**: Main controller and WiFi unit (240MHz dual-core).
- **Sensors**: MQ-2 (Smoke/Gas), PIR (Motion), MPU6050 (6-Axis Accel/Gyro).
- **Actuators**: Servo Motor (Door), Buzzer (Alarm), LED (Lighting).

### Software Layer
- **Firmware**: C++ / Arduino Framework.
- **Cloud**: Firebase Realtime Database (RTDB).
- **Mobile**: React Native (JavaScript/TypeScript).
- **Protocols**: HTTP REST API, I2C, PWM, WiFi.

---

## 🔌 Hardware Pin Mapping

| Component | Pin (GPIO) | Type | Purpose |
| :--- | :---: | :---: | :--- |
| **LED** | 26 | Output | Lighting Control |
| **Servo Motor** | 25 | PWM | Door Lock Mechanism |
| **Buzzer** | 27 | Output | Audible Warning & Alarm |
| **PIR Sensor** | 33 | Input | Motion Detection |
| **MQ-2 Sensor** | 34 | Analog | Smoke & Gas Detection |
| **MPU6050 (SDA)** | 21 | I2C | Earthquake/Shake Data |
| **MPU6050 (SCL)** | 22 | I2C | Earthquake/Shake Data |

---

## 📡 System Architecture

The system features a hybrid structure that sends direct HTTP requests for latency-sensitive tasks (like toggling lights) while using Firebase for global state synchronization.

```mermaid
graph TD
    A[React Native Mobile App] <-->|Realtime Data Sync| B(Firebase Realtime DB)
    B <-->|REST API / JSON| C[ESP32 Controller]
    C -->|GPIO / PWM| D[LED, Servo, Buzzer]
    E[MQ-2, PIR, MPU6050 Sensors] -->|Analog/I2C| C
    A -->|Direct Command| C
```

---

## ⚙️ Installation and Setup

### 1. ESP32 Setup
1. Open the `esp32_firebase_complete_control.ino` file in Arduino IDE.
2. Update `WIFI_SSID` and `WIFI_PASSWORD` with your credentials.
3. Enter your Firebase `DATABASE_URL` and `DATABASE_SECRET`.
4. Install required libraries (`ArduinoJson`, `ESP32Servo`) and upload the code to your ESP32.

### 2. Mobile App Setup
1. Navigate to the `MyApp` directory: `cd MyApp`
2. Install dependencies: `npm install`
3. Place your Firebase `google-services.json` file in the `android/app/` directory.
4. Launch the application: `npx react-native run-android`

---

## 📈 Performance & Optimization
- **Response Time**: Lighting and servo control < 50ms (via HTTP Server integration).
- **Error Handling**: Automatic WiFi reconnection and background Firebase write queue.
- **Disaster Scenario**: Instant power cutoff and door locking upon earthquake detection.

---

## 👨‍💻 Developer
**İsa Acar**
- 📧 Email: [isacar72@gmail.com](mailto:isacar72@gmail.com)
- 🐙 GitHub: [@1Acarrr](https://github.com/1Acarrr)
- 💼 LinkedIn: [İsa Acar](https://www.linkedin.com/in/isacar/)

---

## 📄 License
This project is licensed under the MIT License - see the `LICENSE` file for details.
