# 🏠 Akıllı Ev Kontrol Sistemi (Smart Home Control System)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![React Native](https://img.shields.io/badge/React_Native-0.83.0-61DAFB?logo=react&logoColor=white)](https://reactnative.dev/)
[![Firebase](https://img.shields.io/badge/Firebase-Realtime_DB-FFCA28?logo=firebase&logoColor=white)](https://firebase.google.com/)
[![ESP32](https://img.shields.io/badge/ESP32-WROOM--32-E7352C?logo=espressif&logoColor=white)](https://www.espressif.com/)

Bu proje, **ESP32** mikroişlemci tabanlı, **Firebase Realtime Database** entegrasyonlu ve **React Native** mobil uygulaması ile yönetilen kapsamlı bir **Akıllı Ev Otomasyon ve Güvenlik Sistemi**'dir. Mikroişlemciler dersi kapsamında geliştirilen bu sistem, hem donanım hem de yazılım katmanlarını modern IoT prensipleriyle birleştirir.

---

## 📱 Uygulama Görselleri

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

## 🚀 Temel Özellikler

- **💡 Akıllı Aydınlatma**: Firebase ve HTTP Server üzerinden anlık LED kontrolü.
- **🔥 Yangın Güvenliği**: MQ-2 sensörü ile duman/gaz algılama ve sesli uyarı.
- **🛡️ Güvenlik Sistemi**: PIR sensörü ile hareket algılama ve anlık bildirimler.
- **⚠️ Deprem Koruma**: MPU6050 ile sarsıntı algılama ve otomatik "Afet Modu" aktivasyonu.
- **🚪 Akıllı Kapı**: Servo motor kontrollü kapı açma/kapatma sistemi.
- **⚡ Gerçek Zamanlı İzleme**: Sensör verilerinin mobil uygulama üzerinden anlık takibi.
- **🏗️ Non-Blocking Mimari**: Firebase gecikmelerini önleyen Queue tabanlı yazılım yapısı.

---

## 🛠️ Teknolojik Altyapı

### Donanım Katmanı
- **ESP32 (WROOM-32)**: Ana işlemci ve WiFi birimi (240MHz dual-core).
- **Sensörler**: MQ-2 (Duman/Gaz), PIR (Hareket), MPU6050 (6-Eksen İvme/Jiroskop).
- **Aktüatörler**: Servo Motor (Kapı), Buzzer (Sesli Alarm), LED (Aydınlatma).

### Yazılım Katmanı
- **Firmware**: C++ / Arduino Framework.
- **Bulut**: Firebase Realtime Database (RTDB).
- **Mobil**: React Native (JavaScript/TypeScript).
- **Protokoller**: HTTP REST API, I2C, PWM, WiFi.

---

## 🔌 Donanım Bağlantı Şeması

| Bileşen | Pin (GPIO) | Tip | Görev |
| :--- | :---: | :---: | :--- |
| **LED** | 26 | Output | Aydınlatma Kontrolü |
| **Servo Motor** | 25 | PWM | Kapı Kilidi / Mekanizması |
| **Buzzer** | 27 | Output | Sesli Uyarı ve Alarm |
| **PIR Sensör** | 33 | Input | Hareket Algılama |
| **MQ-2 Sensör** | 34 | Analog | Duman ve Gaz Algılama |
| **MPU6050 (SDA)** | 21 | I2C | Sarsıntı (Deprem) Verisi |
| **MPU6050 (SCL)** | 22 | I2C | Sarsıntı (Deprem) Verisi |

---

## 📡 Sistem Mimarisi

Sistem, Firebase'in gecikme yaratabileceği durumlarda (örneğin ışık açma) doğrudan HTTP isteği gönderen, ancak durum senkronizasyonu için Firebase'i kullanan hibrit bir yapıya sahiptir.

```mermaid
graph TD
    A[React Native Mobil Uygulama] <-->|Realtime Data Sync| B(Firebase Realtime DB)
    B <-->|REST API / JSON| C[ESP32 Denetleyici]
    C -->|GPIO / PWM| D[LED, Servo, Buzzer]
    E[MQ-2, PIR, MPU6050 Sensörleri] -->|Analog/I2C| C
    A -->|Direct Command| C
```

---

## ⚙️ Kurulum ve Çalıştırma

### 1. ESP32 Kurulumu
1. `esp32_firebase_complete_control.ino` dosyasını Arduino IDE ile açın.
2. Kod içerisindeki `WIFI_SSID` ve `WIFI_PASSWORD` bilgilerini güncelleyin.
3. Firebase `DATABASE_URL` ve `DATABASE_SECRET` bilgilerini girin.
4. `ArduinoJson` ve `ESP32Servo` kütüphanelerini yükledikten sonra kodu karta yükleyin.

### 2. Mobil Uygulama Kurulumu
1. `MyApp` klasörüne girin: `cd MyApp`
2. Paketleri yükleyin: `npm install`
3. Firebase projenizden aldığınız `google-services.json` dosyasını `android/app/` dizinine yerleştirin.
4. Uygulamayı başlatın: `npx react-native run-android`

---

## 📈 Performans ve Optimizasyon
- **Tepki Süresi**: Aydınlatma ve servo kontrolü < 50ms (HTTP Server entegrasyonu).
- **Hata Yönetimi**: WiFi kopmalarında otomatik yeniden bağlanma ve Firebase yazma kuyruğu.
- **Afet Senaryosu**: Deprem algılandığı anda tüm elektrik sistemini kesme ve kapıları kilitleme özelliği.

---

## 👨‍💻 Geliştirici
**İsa Acar**
- 📧 Email: [isacar72@gmail.com](mailto:isacar72@gmail.com)
- 🐙 GitHub: [@1Acarrr](https://github.com/1Acarrr)
- 💼 LinkedIn: [İsa Acar](https://www.linkedin.com/in/isacar/)

---

## 📄 Lisans
Bu proje MIT Lisansı ile lisanslanmıştır. Detaylar için `LICENSE` dosyasına göz atabilirsiniz.
