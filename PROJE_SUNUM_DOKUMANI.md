# Akıllı Ev Kontrol Sistemi
## Mikroişlemciler Dersi Proje Sunumu

---

## İçindekiler

1. [Proje Özeti](#proje-özeti)
2. [Proje Amacı](#proje-amacı)
3. [Kullanılan Teknolojiler](#kullanılan-teknolojiler)
4. [Donanım Bileşenleri](#donanım-bileşenleri)
5. [Yazılım Mimarisi](#yazılım-mimarisi)
6. [Sistem Özellikleri](#sistem-özellikleri)
7. [Teknik Detaylar](#teknik-detaylar)
8. [Sonuç ve Değerlendirme](#sonuç-ve-değerlendirme)

---

## Proje Özeti

Bu proje, **ESP32 mikroişlemci** tabanlı bir **Akıllı Ev Kontrol Sistemi** geliştirmeyi amaçlamaktadır. Sistem, çeşitli sensörler ve aktüatörler kullanarak ev otomasyonu sağlamakta ve **Firebase Realtime Database** üzerinden **React Native** mobil uygulaması ile gerçek zamanlı kontrol ve izleme imkanı sunmaktadır.

### Proje Kapsamı
- LED aydınlatma kontrolü
- Duman algılama ve uyarı sistemi
- Hareket algılama ve güvenlik
- Deprem algılama ve afet modu
- Kapı açma/kapatma kontrolü
- Mobil uygulama ile uzaktan kontrol
- Gerçek zamanlı veri izleme

---

## Proje Amacı

### Ana Hedefler

1. **Güvenlik**: Duman, hareket ve deprem sensörleri ile ev güvenliğini artırmak
2. **Otomasyon**: Cihazları otomatik kontrol etmek ve senaryo tabanlı yönetim sağlamak
3. **Uzaktan Kontrol**: Mobil uygulama ile ev cihazlarını uzaktan kontrol etmek
4. **Gerçek Zamanlı İzleme**: Sensör verilerini anlık olarak görüntülemek
5. **Afet Yönetimi**: Deprem algılandığında otomatik güvenlik önlemleri almak

### Neden Bu Proje?

- **Mikroişlemci Uygulaması**: ESP32'nin GPIO kontrolü, PWM, I2C, ADC gibi özelliklerini kullanmak
- **IoT Entegrasyonu**: Internet of Things (IoT) kavramlarını uygulamak
- **Gerçek Dünya Problemi**: Günlük hayatta kullanılabilir bir sistem geliştirmek
- **Çoklu Teknoloji**: Donanım, yazılım, bulut ve mobil teknolojileri birleştirmek

---

## Kullanılan Teknolojiler

### 1. Donanım

#### ESP32 Mikroişlemci
- **Neden ESP32?**
  - WiFi ve Bluetooth entegre
  - Güçlü işlemci (240MHz dual-core)
  - Çok sayıda GPIO pin (34 adet)
  - ADC, DAC, PWM, I2C, SPI desteği
  - Düşük maliyet
  - Arduino IDE ile kolay programlama

- **Kullanılan Özellikler:**
  - GPIO kontrolü (LED, Buzzer, Sensörler)
  - PWM (Servo motor kontrolü)
  - ADC (Analog sensör okuma)
  - I2C (Deprem sensörü iletişimi)
  - WiFi (Internet bağlantısı)
  - HTTP Server (RESTful API)

#### Sensörler ve Aktüatörler

| Bileşen | Tip | GPIO Pin | Kullanım Amacı |
|---------|-----|----------|----------------|
| LED | Digital Output | 26 | Aydınlatma kontrolü |
| MQ-2 Duman Sensörü | Analog Input | 34 | Duman/gaz algılama |
| PIR Hareket Sensörü | Digital Input | 33 | Hareket algılama |
| MPU6050 Deprem Sensörü | I2C | 21 (SDA), 22 (SCL) | Deprem algılama |
| Buzzer | Digital Output | 27 | Sesli uyarı |
| Servo Motor | PWM | 25 | Kapı açma/kapatma |

### 2. Yazılım

#### Arduino Framework (C++)
- **Neden Arduino?**
  - Kolay öğrenme eğrisi
  - Geniş kütüphane desteği
  - ESP32 ile uyumlu
  - Hızlı prototipleme

- **Kullanılan Kütüphaneler:**
  - `WiFi.h` - WiFi bağlantısı
  - `HTTPClient.h` - HTTP istekleri
  - `WebServer.h` - HTTP Server
  - `ArduinoJson.h` - JSON işleme
  - `Wire.h` - I2C iletişimi
  - `ESP32Servo.h` - Servo motor kontrolü
  - `math.h` - Matematiksel işlemler

#### Firebase Realtime Database
- **Neden Firebase?**
  - Gerçek zamanlı veri senkronizasyonu
  - RESTful API desteği (ESP32 için)
  - Ücretsiz kullanım kotası
  - Kolay entegrasyon
  - Güvenli veri saklama

- **Kullanım:**
  - Cihaz durumlarını saklama
  - Komut gönderme
  - Sensör verilerini kaydetme
  - Gerçek zamanlı güncellemeler

#### React Native (JavaScript/TypeScript)
- **Neden React Native?**
  - Cross-platform (iOS ve Android)
  - Gerçek zamanlı UI güncellemeleri
  - Firebase entegrasyonu
  - Modern UI/UX tasarımı
  - Hızlı geliştirme

- **Kullanılan Kütüphaneler:**
  - `@react-native-firebase/database` - Firebase Realtime Database
  - `react-native-vector-icons` - İkonlar
  - `react-native-push-notification` - Bildirimler

---

## 🔧 Donanım Bileşenleri

### 1. ESP32 Mikroişlemci

**Özellikler:**
- **İşlemci**: Xtensa dual-core 32-bit (240MHz)
- **WiFi**: 802.11 b/g/n
- **Bluetooth**: Bluetooth 4.2
- **GPIO**: 34 adet (bazıları sadece input)
- **ADC**: 12-bit (0-4095)
- **PWM**: 16 kanal
- **I2C**: 2 adet
- **SPI**: 2 adet
- **UART**: 3 adet

**Kullanılan Pinler:**
```
GPIO 26 → LED (Digital Output)
GPIO 25 → Servo Motor (PWM)
GPIO 27 → Buzzer (Digital Output)
GPIO 33 → PIR Hareket Sensörü (Digital Input)
GPIO 34 → MQ-2 Duman Sensörü (Analog Input)
GPIO 21 → I2C SDA (Deprem Sensörü)
GPIO 22 → I2C SCL (Deprem Sensörü)
```

### 2. MQ-2 Duman Sensörü

**Özellikler:**
- **Tip**: Analog sensör
- **Algılama**: Duman, LPG, propan, metan
- **Çıkış**: Analog (0-5V)
- **Çalışma Voltajı**: 5V
- **Kalibrasyon**: 300-4095 analog değer → 0-10000 PPM

**Kullanım Amacı:**
- Yangın erken uyarı sistemi
- Tehlikeli seviyelerde (1000+ PPM) buzzer ve bildirim

### 3. PIR Hareket Sensörü

**Özellikler:**
- **Tip**: Pasif Kızılötesi (PIR)
- **Algılama Mesafesi**: 3-7 metre
- **Çıkış**: Digital (HIGH/LOW)
- **Çalışma Voltajı**: 5V
- **Kalibrasyon Süresi**: 30 saniye

**Kullanım Amacı:**
- Güvenlik sistemi
- Hareket algılandığında buzzer ve bildirim
- Açık/kapalı kontrolü

### 4. MPU6050 Deprem Sensörü

**Özellikler:**
- **Tip**: 6-DOF (6 Eksen) İvmeölçer ve Jiroskop
- **İletişim**: I2C (0x68 adresi)
- **Çalışma Voltajı**: 3.3V veya 5V
- **Algılama Aralığı**: ±2g, ±4g, ±8g, ±16g
- **Eşik Değeri**: 1.1g (deprem algılama)

**Kullanım Amacı:**
- Deprem algılama
- Afet modu aktivasyonu
- Otomatik güvenlik önlemleri

### 5. Servo Motor

**Özellikler:**
- **Tip**: Standart servo motor (0-180°)
- **Kontrol**: PWM (50Hz, 500-2500μs pulse)
- **Çalışma Voltajı**: 5V (harici güç kaynağı önerilir)
- **Açı Aralığı**: 0-180 derece

**Kullanım Amacı:**
- Kapı açma/kapatma kontrolü
- Otomatik kapı sistemi

### 6. Buzzer

**Özellikler:**
- **Tip**: Pasif buzzer
- **Kontrol**: Digital (HIGH/LOW)
- **Çalışma Voltajı**: 5V

**Kullanım Amacı:**
- Duman tehlikesi uyarısı
- Hareket algılama uyarısı
- Deprem algılama uyarısı

---

## Yazılım Mimarisi

### Sistem Mimarisi

```
┌─────────────────┐
│  React Native   │
│   Mobil App     │
└────────┬────────┘
         │
         │ Firebase Realtime Database
         │
┌────────▼────────┐
│     ESP32       │
│   Mikroişlemci  │
└────────┬────────┘
         │
    ┌────┴────┐
    │         │
┌───▼───┐ ┌──▼────┐
│Sensörler│ │Aktüatörler│
└────────┘ └──────────┘
```

### İletişim Protokolleri

1. **WiFi**: ESP32 ↔ Internet
2. **HTTP REST API**: ESP32 ↔ Firebase
3. **HTTP Server**: ESP32 ↔ Mobil App (direkt)
4. **I2C**: ESP32 ↔ MPU6050
5. **Firebase Realtime Database**: Mobil App ↔ Firebase ↔ ESP32

### Veri Akışı

#### 1. Komut Gönderme (Mobil App → ESP32)
```
Mobil App → Firebase → ESP32 (okuma)
Mobil App → HTTP POST → ESP32 (anında)
```

#### 2. Sensör Verisi (ESP32 → Mobil App)
```
ESP32 → Firebase → Mobil App (gerçek zamanlı)
ESP32 → HTTP GET → Mobil App (direkt)
```

#### 3. Bildirim Sistemi
```
ESP32 → Firebase → Mobil App → Push Notification
```

---

## Sistem Özellikleri

### 1. LED Kontrolü

**Özellikler:**
- Açma/kapatma kontrolü
- Anında yanıt (HTTP Server)
- Firebase senkronizasyonu
- Parlaklık kontrolü (0-100%)

**Teknik Detaylar:**
- GPIO 26 (Digital Output)
- Röle üzerinden VCC kontrolü
- Non-blocking Firebase yazma

### 2. Duman Algılama Sistemi

**Özellikler:**
- Gerçek zamanlı PPM ölçümü
- Eşik değerleri:
  - **Güvenli**: 0-500 PPM
  - **Uyarı**: 500-1000 PPM
  - **Tehlike**: 1000+ PPM
- Otomatik buzzer aktivasyonu (tehlike durumunda)
- Mobil bildirimler

**Teknik Detaylar:**
- GPIO 34 (Analog Input)
- 1 saniyede bir okuma
- Firebase'e sadece önemli değişikliklerde yazma
- Kalibrasyon: 300-4095 analog → 0-10000 PPM

### 3. Hareket Algılama Sistemi

**Özellikler:**
- PIR sensör ile hareket algılama
- Açık/kapalı kontrolü
- Otomatik buzzer (2 saniye)
- 10 saniye otomatik reset
- Mobil bildirimler

**Teknik Detaylar:**
- GPIO 33 (Digital Input, Pull-down)
- Edge detection (LOW → HIGH)
- 30 saniye kalibrasyon süresi
- 3 saniye cooldown
- 0.1 saniyede bir okuma

### 4. Deprem Algılama Sistemi

**Özellikler:**
- 3 eksen ivme ölçümü (X, Y, Z)
- Magnitude hesaplama
- Eşik değeri: 1.1g
- Otomatik afet modu aktivasyonu
- Mobil bildirimler

**Teknik Detaylar:**
- I2C iletişimi (GPIO 21 SDA, GPIO 22 SCL)
- MPU6050 sensör (0x68 adresi)
- 0.1 saniyede bir okuma
- ±2g modu (16384 LSB/g)
- Otomatik güvenlik önlemleri:
  - Ana elektrik kesme
  - Tüm ışıkları kapatma
  - Kapıları kilitleme
  - Panjurları kapatma

### 5. Kapı Kontrol Sistemi

**Özellikler:**
- Servo motor ile açma/kapatma
- 0-180° açı kontrolü
- Firebase senkronizasyonu
- Mobil uygulamadan kontrol

**Teknik Detaylar:**
- GPIO 25 (PWM)
- LEDC PWM kontrolü (50Hz, 16-bit)
- ESP32Servo kütüphanesi
- Açık: 90°, Kapalı: 180°

---

## Teknik Detaylar

### 1. Non-Blocking İşlemler

**Problem:** Firebase yazma işlemleri ESP32'yi bloke ediyordu.

**Çözüm:**
- Firebase yazma queue sistemi
- HTTP handler anında yanıt veriyor
- Firebase yazma arka planda işleniyor
- `millis()` kullanarak zamanlama

**Kod Yapısı:**
```cpp
void queueFirebaseWrite(String path, JsonObject data) {
  // Queue'ya ekle (anında return)
}

void processFirebaseWriteQueue() {
  // Loop'ta arka planda işle
}
```

### 2. Optimizasyonlar

**Firebase Yazma Optimizasyonu:**
- Sadece önemli değişikliklerde yazma
- Periyodik güncellemeler (1-5 saniye)
- Timeout optimizasyonu (800ms)

**Sensör Okuma Optimizasyonu:**
- Debouncing (hareket sensörü)
- Kalibrasyon (duman ve hareket sensörü)
- Edge detection (hareket sensörü)

**HTTP Server Optimizasyonu:**
- Anında yanıt (non-blocking)
- Connection reuse
- CORS desteği

### 3. Güvenlik Özellikleri

**Afet Modu:**
- Deprem algılandığında otomatik aktivasyon
- Tüm cihazları güvenli moda alma
- Elektrik kesme
- Kapı kilitleme

**Sensör Doğrulama:**
- Bağlantı kontrolü
- Kalibrasyon süreleri
- Eşik değerleri

### 4. Hata Yönetimi

**WiFi Yeniden Bağlantı:**
- Otomatik yeniden bağlanma
- Bağlantı durumu kontrolü

**Firebase Hata Yönetimi:**
- Timeout kontrolü
- Retry mekanizması
- Hata loglama

**Sensör Hata Yönetimi:**
- Bağlantı kontrolü
- Varsayılan değerler
- Hata bildirimleri

---

## Performans Metrikleri

### Yanıt Süreleri

| İşlem | Süre | Açıklama |
|-------|------|----------|
| LED Açma/Kapatma | < 50ms | HTTP Server (anında) |
| Firebase Okuma | 100-800ms | Ağ gecikmesi dahil |
| Firebase Yazma | 100-800ms | Queue sistemi |
| Sensör Okuma | 10-100ms | Sensör tipine göre |
| Servo Hareket | 1000-1500ms | Fiziksel hareket |

### Kaynak Kullanımı

- **RAM**: ~40KB (ESP32'de 520KB mevcut)
- **Flash**: ~1.2MB (ESP32'de 4MB mevcut)
- **CPU**: %10-30 (idle durumda)

---

## Öğrenilen Kavramlar

### Mikroişlemci Kavramları

1. **GPIO Kontrolü**
   - Digital Input/Output
   - Analog Input (ADC)
   - Pull-up/Pull-down dirençleri

2. **PWM (Pulse Width Modulation)**
   - Servo motor kontrolü
   - LEDC modülü
   - Duty cycle hesaplama

3. **I2C İletişimi**
   - Master-Slave yapısı
   - Register okuma/yazma
   - Adresleme

4. **ADC (Analog-to-Digital Converter)**
   - Analog sensör okuma
   - Kalibrasyon
   - Eşik değerleri

5. **Interrupt ve Non-Blocking İşlemler**
   - `millis()` kullanımı
   - Event-driven programlama
   - Queue sistemleri

### IoT Kavramları

1. **WiFi Bağlantısı**
   - Station mode
   - IP adresi alma
   - Bağlantı yönetimi

2. **HTTP Protokolü**
   - RESTful API
   - GET/POST istekleri
   - JSON veri formatı

3. **Cloud Integration**
   - Firebase Realtime Database
   - REST API kullanımı
   - Gerçek zamanlı senkronizasyon

4. **Mobil Uygulama Entegrasyonu**
   - Cross-platform geliştirme
   - Real-time updates
   - Push notifications

---

## Proje Geliştirme Süreci

### Aşamalar

1. **Planlama** 
   - Gereksinim analizi
   - Donanım seçimi
   - Mimari tasarım

2. **Donanım Entegrasyonu**
   - Sensör bağlantıları
   - Test ve kalibrasyon
   - GPIO pin atamaları

3. **Yazılım Geliştirme** 
   - ESP32 programlama
   - Firebase entegrasyonu
   - Mobil uygulama geliştirme

4. **Test ve Optimizasyon** 
   - Performans testleri
   - Hata düzeltmeleri
   - Optimizasyonlar

### Karşılaşılan Zorluklar ve Çözümler

#### 1. Firebase Gecikme Sorunu

**Problem:** LED açma komutu 30 saniye gecikmeyle çalışıyordu.

**Çözüm:**
- HTTP Server ekledik (anında yanıt)
- Firebase yazma queue sistemi
- Non-blocking işlemler

#### 2. Servo Motor Hareket Etmiyor
**Problem:** Servo motor komut alıyordu ama hareket etmiyordu.

**Çözüm:**
- LEDC PWM kontrolü eklendi
- Harici güç kaynağı kullanımı
- Pulse genişliği optimizasyonu

#### 3. Sensör Yanlış Pozitifler
**Problem:** Duman ve hareket sensörü sürekli algılama yapıyordu.

**Çözüm:**
- Kalibrasyon süreleri
- Eşik değeri optimizasyonu
- Debouncing ve edge detection

---

##  Sonuç ve Değerlendirme

### Başarılar

**Tam Fonksiyonel Sistem**: Tüm özellikler çalışıyor
**Gerçek Zamanlı Kontrol**: Anında yanıt süreleri
**Güvenilir Sensör Okuma**: Kalibre edilmiş sensörler
**Kullanıcı Dostu Arayüz**: Modern mobil uygulama
**Afet Yönetimi**: Otomatik güvenlik önlemleri

### Öğrenilen Dersler

1. **Mikroişlemci Programlama**: ESP32'nin tüm özelliklerini kullanma
2. **IoT Sistemleri**: Cloud ve mobil entegrasyon
3. **Optimizasyon**: Non-blocking işlemler ve performans
4. **Hata Ayıklama**: Serial Monitor ve loglama
5. **Proje Yönetimi**: Aşamalı geliştirme ve test

### Gelecek Geliştirmeler

 **Potansiyel İyileştirmeler:**
- Machine Learning ile anomali tespiti
- Sesli asistan entegrasyonu
- Web dashboard
- Çoklu cihaz desteği
- Enerji yönetimi optimizasyonu

---

## Referanslar ve Kaynaklar

### Kullanılan Dokümantasyonlar

1. **ESP32 Datasheet**: https://www.espressif.com/sites/default/files/documentation/esp32_datasheet_en.pdf
2. **Arduino ESP32**: https://github.com/espressif/arduino-esp32
3. **Firebase Realtime Database**: https://firebase.google.com/docs/database
4. **React Native Firebase**: https://rnfirebase.io/
5. **MPU6050 Datasheet**: https://www.invensense.com/products/motion-tracking/6-axis/mpu-6050/

### Kütüphaneler

- ESP32Servo: https://github.com/madhephaestus/ESP32Servo
- ArduinoJson: https://arduinojson.org/
- React Native Firebase: https://rnfirebase.io/

---

## İletişim

**Sorularınız için:**
- Email: [isacar72@gmail.com]
- GitHub: [1Acarrr]

---

**Teşekkürler!**
