/*
 * ESP32 Akıllı Ev Kontrol Sistemi - OPTİMİZE EDİLMİŞ VERSİYON
 * 
 * ÖZELLİKLER:
 * - LED Kontrolü (GPIO 26) - HTTP Server ile ANINDA yanıt
 * - MQ-2 Duman Sensörü (GPIO 34) - Telefondan okuma
 * - Firebase Realtime Database entegrasyonu
 * - Optimize edilmiş Firebase yazmaları (sadece değişiklik olduğunda)
 * - Gecikmesiz LED kontrolü
 * 
 * GPIO 26 - LED (Röle üzerinden VCC kontrolü)
 * GPIO 34 - MQ-2 Duman Sensörü (Analog Input)
 * GPIO 27 - Buzzer (duman tehlikesinde çalar)
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <WebServer.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <math.h>

// ============================================
// AYARLAR
// ============================================
const char* WIFI_SSID = "Acar";
const char* WIFI_PASSWORD = "12345678";

// Firebase Realtime Database URL
const char* FIREBASE_URL = "https://homeassistant-57acc-default-rtdb.firebaseio.com";
const char* FIREBASE_API_KEY = "AIzaSyCTVEG10YRuGnE0Wq_8jAI6YE6GEXn1Wjw";

// ============================================
// DONANIM PIN TANIMLARI
// ============================================
const int LED_PIN = 26;           // Şerit LED (GPIO 26 - Röle üzerinden VCC kontrolü)
const int SMOKE_SENSOR_PIN = 34;  // MQ-2 Duman Sensörü (GPIO 34 - Analog Input)
const int BUZZER_PIN = 27;        // Buzzer (GPIO 27 - Tehlikede ve hareket algılandığında çalar)
const int MOTION_SENSOR_PIN = 33; // Hareket Sensörü (GPIO 33 - Digital Input)
const int EARTHQUAKE_SDA_PIN = 21; // Deprem Sensörü I2C SDA (GPIO 21)
const int EARTHQUAKE_SCL_PIN = 22; // Deprem Sensörü I2C SCL (GPIO 22)

// ============================================
// GLOBAL DEĞİŞKENLER
// ============================================
WebServer server(80);
bool ledState = false;

// Firebase yazma optimizasyonu için değişkenler
unsigned long lastLEDUpdate = 0;
const unsigned long LED_UPDATE_INTERVAL = 1000; // LED için 1 saniyede bir kontrol (Firebase fallback için)
String lastFirebaseLEDState = ""; // Son Firebase'den okunan durum (tekrar yazmayı önlemek için)

// MQ-2 Duman Sensörü değişkenleri
int smokeLevel = 0; // PPM değeri
int lastSmokeLevel = -1; // Son yazılan değer (optimizasyon için)
unsigned long lastSmokeSensorRead = 0; // Sensör okuma periyodu
unsigned long lastSmokeFirebaseWrite = 0; // Firebase yazma periyodu
const unsigned long SMOKE_SENSOR_READ_INTERVAL = 1000; // 1 saniyede bir oku

// Hareket Sensörü değişkenleri
bool motionDetected = false;
bool lastMotionDetected = false;
bool lastPinState = false; // Önceki pin durumu (edge detection için)
bool motionSensorEnabled = true; // Sensör açık/kapalı durumu
unsigned long lastMotionSensorRead = 0;
unsigned long lastMotionFirebaseWrite = 0;
unsigned long lastMotionSensorSync = 0;
unsigned long lastMotionDetectionTime = 0; // Son hareket algılama zamanı
unsigned long motionSensorStartTime = 0; // Sensör açılma zamanı (kalibrasyon için)
const unsigned long MOTION_SENSOR_READ_INTERVAL = 100; // 0.1 saniyede bir oku (daha hızlı)
const unsigned long MOTION_SENSOR_SYNC_INTERVAL = 2000; // 2 saniyede bir Firebase'den enabled durumunu kontrol et
const unsigned long MOTION_SENSOR_CALIBRATION_TIME = 30000; // 30 saniye kalibrasyon süresi
const unsigned long MOTION_COOLDOWN_TIME = 3000; // 3 saniye cooldown (aynı hareketi tekrar algılamasın)
const unsigned long MOTION_AUTO_RESET_TIME = 10000; // 10 saniye sonra otomatik olarak "hareket yok" durumuna geç
const int MOTION_DEBOUNCE_COUNT = 3; // Pin durumunu 3 okumada doğrula (debouncing)
unsigned long motionBuzzerStartTime = 0;
const unsigned long MOTION_BUZZER_DURATION = 2000; // 2 saniye buzzer çalışır

// Deprem Sensörü (MPU6050) değişkenleri
const int MPU6050_ADDRESS = 0x68; // MPU6050 I2C adresi
const int MPU6050_PWR_MGMT_1 = 0x6B; // Power management register
const int MPU6050_ACCEL_XOUT_H = 0x3B; // Accelerometer X register
bool earthquakeSensorConnected = false;
float earthquakeX = 0.0;
float earthquakeY = 0.0;
float earthquakeZ = 0.0;
float earthquakeMagnitude = 0.0;
bool earthquakeDetected = false;
unsigned long lastEarthquakeSensorRead = 0;
unsigned long lastEarthquakeFirebaseWrite = 0;
unsigned long lastEarthquakeDetectionTime = 0;
const unsigned long EARTHQUAKE_SENSOR_READ_INTERVAL = 100; // 0.1 saniyede bir oku (hızlı)
const unsigned long EARTHQUAKE_FIREBASE_WRITE_INTERVAL = 1000; // 1 saniyede bir Firebase'e yaz
const float EARTHQUAKE_THRESHOLD = 1.1; // 1.1g eşik değeri (deprem algılama)
const float GRAVITY = 9.81; // Yerçekimi ivmesi (m/s²)

// Firebase yazma queue (non-blocking için)
bool pendingFirebaseWrite = false;
String pendingFirebasePath = "";
String pendingFirebaseData = "";
unsigned long lastFirebaseWriteAttempt = 0;
const unsigned long FIREBASE_WRITE_RETRY_INTERVAL = 100; // 100ms'de bir dene

// ============================================
// FİREBASE FONKSİYONLARI
// ============================================

/**
 * Firebase'den cihaz durumunu oku
 */
String readFromFirebase(String path) {
  HTTPClient http;
  String url = String(FIREBASE_URL) + path + ".json?key=" + String(FIREBASE_API_KEY);
  
  http.begin(url);
  http.addHeader("Content-Type", "application/json");
  http.setTimeout(800);       // Biraz daha uzun timeout: TLS + ağ gecikmesi için
  http.setConnectTimeout(800);
  http.setReuse(true);        // Bağlantıyı yeniden kullan (daha hızlı)
  
  int httpResponseCode = http.GET();
  String response = "";
  
  if (httpResponseCode == 200) {
    response = http.getString();
  } else {
    Serial.print("⚠️ Firebase okuma hatası: ");
    Serial.println(httpResponseCode);
  }
  
  http.end();
  return response;
}

/**
 * Firebase'e veri yaz (non-blocking için optimize edilmiş - hızlı timeout)
 */
bool writeToFirebase(String path, JsonObject data) {
  HTTPClient http;
  String url = String(FIREBASE_URL) + path + ".json?key=" + String(FIREBASE_API_KEY);
  
  String jsonString;
  serializeJson(data, jsonString);
  
  http.begin(url);
  http.addHeader("Content-Type", "application/json");
  http.setTimeout(800); // Daha güvenli timeout (TLS + ağ gecikmesi)
  http.setConnectTimeout(800);
  
  int httpResponseCode = http.PUT(jsonString);
  bool success = (httpResponseCode == 200);
  
  if (!success) {
    Serial.print("⚠️ Firebase yazma hatası (");
    Serial.print(path);
    Serial.print("): ");
    Serial.println(httpResponseCode);
  }
  
  http.end();
  return success;
}

/**
 * Firebase'e veri yazmayı queue'ya ekle (non-blocking - anında return)
 * NOT: Queue tek path için çalışır, yeni yazma öncekini ezer
 * Bu yüzden önemli yazmalar için direkt writeToFirebase kullanılmalı
 */
void queueFirebaseWrite(String path, JsonObject data) {
  String jsonString;
  serializeJson(data, jsonString);
  
  // Eğer queue doluysa ve aynı path ise güncelle, farklı path ise direkt yaz
  if (pendingFirebaseWrite && pendingFirebasePath == path) {
    // Aynı path - sadece data'yı güncelle
    pendingFirebaseData = jsonString;
    lastFirebaseWriteAttempt = 0; // Hemen dene
  } else if (pendingFirebaseWrite && pendingFirebasePath != path) {
    // Farklı path - önceki yazmayı direkt yap (önemli veriler kaybolmasın)
    // Bu durumda queue'yu temizle ve yeni yazmayı ekle
    pendingFirebasePath = path;
    pendingFirebaseData = jsonString;
    lastFirebaseWriteAttempt = 0;
  } else {
    // Queue boş - normal ekle
    pendingFirebaseWrite = true;
    pendingFirebasePath = path;
    pendingFirebaseData = jsonString;
    lastFirebaseWriteAttempt = 0;
  }
}

/**
 * Queue'daki Firebase yazma işlemini işle (loop'ta çağrılır)
 */
void processFirebaseWriteQueue() {
  if (!pendingFirebaseWrite) {
    return;
  }
  
  // Çok sık deneme - 100ms'de bir dene
  if (millis() - lastFirebaseWriteAttempt < FIREBASE_WRITE_RETRY_INTERVAL) {
    return;
  }
  
  lastFirebaseWriteAttempt = millis();
  
  HTTPClient http;
  String url = String(FIREBASE_URL) + pendingFirebasePath + ".json?key=" + String(FIREBASE_API_KEY);
  
  http.begin(url);
  http.addHeader("Content-Type", "application/json");
  http.setTimeout(800); // Kısa ama güvenli timeout
  http.setConnectTimeout(800);
  
  int httpResponseCode = http.PUT(pendingFirebaseData);
  bool success = (httpResponseCode == 200);
  
  if (!success) {
    Serial.print("⚠️ Firebase queue yazma hatası (");
    Serial.print(pendingFirebasePath);
    Serial.print("): ");
    Serial.println(httpResponseCode);
  }
  
  http.end();
  
  if (success) {
    pendingFirebaseWrite = false; // Başarılı - queue'yu temizle
  }
  // Başarısız olursa bir sonraki loop'ta tekrar dene
}

// ============================================
// HTTP SERVER - LED KONTROLÜ (ANINDA YANIT)
// ============================================

void handleLEDControl() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
  
  if (server.method() == HTTP_OPTIONS) {
    server.send(200, "text/plain", "");
    return;
  }
  
  String state = server.arg("state");
  if (state.length() == 0 && server.hasArg("plain")) {
    StaticJsonDocument<100> doc;
    deserializeJson(doc, server.arg("plain"));
    state = doc["state"] | "";
  }
  
  if (state == "on" || state == "off") {
    bool newState = (state == "on");
    
    // LED'i HEMEN kontrol et (ANINDA - hiç gecikme yok)
    bool previousState = ledState;
    ledState = newState;
    digitalWrite(LED_PIN, ledState ? HIGH : LOW);
    
    // ÖNCE HTTP yanıtını gönder (anında yanıt - blocking yok)
    String response = "{\"success\":true,\"state\":\"" + state + "\"}";
    server.send(200, "application/json", response);
    
    // SONRA Firebase'e yazmayı queue'ya ekle (tamamen non-blocking)
    StaticJsonDocument<200> firebaseDoc;
    firebaseDoc["state"] = state;
    firebaseDoc["command"] = state;
    firebaseDoc["brightness"] = ledState ? 100 : 0;
    firebaseDoc["type"] = "led";
    firebaseDoc["timestamp"] = millis();
    queueFirebaseWrite("/smart_home/devices/led", firebaseDoc.as<JsonObject>());
    
    // Firebase durumunu güncelle (tekrar okumayı önlemek için)
    lastFirebaseLEDState = state;
    
    Serial.print("💡 LED ");
    Serial.print(state == "on" ? "AÇILDI" : "KAPATILDI");
    Serial.print(" (GPIO ");
    Serial.print(LED_PIN);
    Serial.print(" = ");
    Serial.print(ledState ? "HIGH" : "LOW");
    Serial.print(" | Önceki: ");
    Serial.print(previousState ? "HIGH" : "LOW");
    Serial.println(") - HTTP ANINDA");
  } else {
    server.send(400, "application/json", "{\"success\":false,\"error\":\"Geçersiz state\"}");
  }
}

/**
 * Firebase'den LED durumunu oku ve uygula (Fallback)
 * NOT: Bu fonksiyon sadece HTTP başarısız olduğunda kullanılır
 */
void syncLEDFromFirebase() {
  String response = readFromFirebase("/smart_home/devices/led");
  
  if (response.length() > 0) {
    StaticJsonDocument<200> doc;
    DeserializationError error = deserializeJson(doc, response);
    
    if (!error) {
      // State veya command kontrolü
      if (doc.containsKey("state") || doc.containsKey("command")) {
        String state = doc["state"].as<String>();
        if (state.length() == 0) {
          state = doc["command"].as<String>();
        }
        
        // Firebase'den gelen durum değişmediyse işlem yapma (optimizasyon)
        if (state == lastFirebaseLEDState) {
          return; // Aynı durum - işlem yapma
        }
        
        lastFirebaseLEDState = state; // Yeni durumu kaydet
        
        bool newState = (state == "on");
        
        // Durum değiştiyse hemen işle
        if (newState != ledState) {
          ledState = newState;
          digitalWrite(LED_PIN, ledState ? HIGH : LOW);
          Serial.print("💡 LED durumu Firebase'den güncellendi: ");
          Serial.print(ledState ? "AÇIK" : "KAPALI");
          Serial.print(" (Firebase: ");
          Serial.print(state);
          Serial.println(")");
        } else {
          // Durum aynı ama Firebase'den yeni veri geldi - sadece log
          Serial.print("💡 LED durumu Firebase ile uyumlu: ");
          Serial.println(ledState ? "AÇIK" : "KAPALI");
        }
      }
    }
  }
}

/**
 * ESP32 durumunu Firebase'e bildir
 */
void updateESP32StatusInFirebase() {
  StaticJsonDocument<300> doc;
  doc["connected"] = true;
  doc["ip"] = WiFi.localIP().toString();
  doc["rssi"] = WiFi.RSSI();
  doc["lastSeen"] = millis();
  doc["uptime"] = millis() / 1000;
  doc["ledState"] = ledState ? "on" : "off";
  doc["type"] = "controller";
  
  writeToFirebase("/smart_home/devices/esp32", doc.as<JsonObject>());
}

// ============================================
// MQ-2 DUMAN SENSÖRÜ FONKSİYONLARI
// ============================================

/**
 * MQ-2 Duman Sensörünü oku
 */
void readSmokeSensor() {
  // Analog değeri oku (0-4095 arası ESP32 için)
  int analogValue = analogRead(SMOKE_SENSOR_PIN);
  
  // Debug: Her 20 okumada bir analog değeri yazdır
  static int smokeDebugCounter = 0;
  if (smokeDebugCounter % 20 == 0) {
    Serial.print("🔍 Duman sensörü GPIO ");
    Serial.print(SMOKE_SENSOR_PIN);
    Serial.print(" analog değeri: ");
    Serial.println(analogValue);
  }
  smokeDebugCounter++;
  
  // PPM değerine dönüştür
  // MQ-2 için: analog değer 0-4095 -> PPM 0-10000
  // Minimum eşik: 300 analog değer = 0 PPM (sensör bağlı değilse veya temiz hava)
  // Daha yüksek eşik kullanarak yanlış pozitifleri önle
  // NOT: Temiz havada analog değer genellikle 100-300 arası olmalı
  int newSmokeLevel = 0;
  bool isSensorConnected = (analogValue > 300); // Daha yüksek eşik (300) - temiz hava için
  
  if (isSensorConnected) {
    // MQ-2 kalibrasyonu: analog 300-4095 -> PPM 0-10000
    // Temiz hava için analog değer genellikle 300'den küçük olmalı
    newSmokeLevel = map(analogValue, 300, 4095, 0, 10000);
    if (newSmokeLevel < 0) {
      newSmokeLevel = 0;
    }
  } else {
    // Sensör bağlı değil veya temiz hava - PPM 0
    newSmokeLevel = 0;
    isSensorConnected = false; // Temiz hava = sensör bağlı değil kabul et
  }
  
  smokeLevel = newSmokeLevel;
  
  // Durum belirleme (Eşikler: 500 warning, 1000 danger)
  String status = "safe";
  if (isSensorConnected) {
    if (smokeLevel >= 1000) {
      status = "danger"; // Tehlikeli seviye
    } else if (smokeLevel >= 500) {
      status = "warning"; // Uyarı seviyesi
          } else {
      status = "safe"; // Normal seviye
    }
  }
  
  // SADECE ÖNEMLİ DEĞİŞİKLİK OLDUĞUNDA veya periyodik olarak Firebase'e yaz
  bool shouldWrite = false;
  unsigned long currentMillis = millis();
  
  // Seviye önemli ölçüde değiştiyse yaz (100 PPM fark)
  if (abs(smokeLevel - lastSmokeLevel) >= 100) {
    shouldWrite = true;
    lastSmokeLevel = smokeLevel;
  }
  // Status değiştiyse yaz (safe -> warning -> danger)
  else if (status != "safe" && lastSmokeLevel != -1) {
    // Tehlikeli veya uyarı durumunda hemen yaz
    shouldWrite = true;
    lastSmokeLevel = smokeLevel;
  }
  // Veya 10 saniyede bir periyodik güncelleme yap
  else if (currentMillis - lastSmokeFirebaseWrite >= 10000) {
    shouldWrite = true;
    lastSmokeFirebaseWrite = currentMillis;
    }
    
  if (shouldWrite) {
    StaticJsonDocument<300> doc;
    doc["level"] = smokeLevel;
    doc["ppm"] = smokeLevel;
    doc["status"] = status;
    doc["analogValue"] = analogValue;
    doc["connected"] = isSensorConnected;
    doc["type"] = "smoke_sensor";
    doc["timestamp"] = currentMillis;
    
    if (status == "danger") {
      doc["alert"] = "CRITICAL";
      doc["emergency"] = true;
    } else if (status == "warning") {
      doc["alert"] = "WARNING";
      doc["emergency"] = false;
  } else {
      doc["alert"] = "NORMAL";
      doc["emergency"] = false;
    }
    
    // Duman sensörü için direkt yaz (önemli veriler - queue'da kaybolmasın)
    writeToFirebase("/smart_home/devices/smoke_sensor", doc.as<JsonObject>());
    lastSmokeFirebaseWrite = currentMillis; // Firebase yazma zamanını güncelle
    
    // Buzzer kontrolü
    digitalWrite(BUZZER_PIN, status == "danger" ? HIGH : LOW);
    
    if (status == "danger") {
      Serial.print("🚨🚨🚨 DUMAN TEHLİKESİ! 🚨🚨🚨 - Seviye: ");
      Serial.print(smokeLevel);
      Serial.print(" PPM (Analog: ");
      Serial.print(analogValue);
      Serial.println(")");
    } else if (status == "warning") {
      Serial.print("⚠️ Duman uyarısı - Seviye: ");
      Serial.print(smokeLevel);
      Serial.print(" PPM (Analog: ");
      Serial.print(analogValue);
      Serial.println(")");
  } else {
      // Safe durumunda buzzer kapalı
      digitalWrite(BUZZER_PIN, LOW);
    }
  }
}

/**
 * HTTP Server - MQ-2 Duman Sensörü Okuma
 */
void handleSmokeSensorRead() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
  
  if (server.method() == HTTP_OPTIONS) {
    server.send(200, "text/plain", "");
    return;
}

  // Sensörü hemen oku
  int analogValue = analogRead(SMOKE_SENSOR_PIN);
  int ppm = smokeLevel;
  String status = "safe";
  
  if (analogValue > 50) {
    ppm = map(analogValue, 50, 4095, 0, 10000);
    if (ppm < 0) ppm = 0;
    
    if (ppm >= 1000) {
      status = "danger";
    } else if (ppm >= 500) {
      status = "warning";
    } else {
      status = "safe";
    }
  }
  
  // JSON yanıt oluştur
  StaticJsonDocument<200> doc;
  doc["level"] = ppm;
  doc["ppm"] = ppm;
  doc["status"] = status;
  doc["analogValue"] = analogValue;
  doc["connected"] = (analogValue > 50);
  doc["timestamp"] = millis();
  
  String response;
  serializeJson(doc, response);
  
  server.send(200, "application/json", response);
        }

// ============================================
// HAREKET SENSÖRÜ FONKSİYONLARI
// ============================================

/**
 * Firebase'den hareket sensörü enabled durumunu kontrol et
 */
void syncMotionSensorFromFirebase() {
  String response = readFromFirebase("/smart_home/devices/motion_sensor");
  
  if (response.length() > 0) {
    StaticJsonDocument<200> doc;
    DeserializationError error = deserializeJson(doc, response);
    
    if (!error && doc.containsKey("enabled")) {
        bool newEnabled = doc["enabled"];
        if (newEnabled != motionSensorEnabled) {
          motionSensorEnabled = newEnabled;
        Serial.print("👁️ Hareket sensörü ");
        Serial.println(motionSensorEnabled ? "AÇILDI ✅" : "KAPATILDI ❌");
        
        // Sensör kapatıldıysa hareket durumunu sıfırla
        if (!motionSensorEnabled) {
          motionDetected = false;
          lastMotionDetected = false;
          lastPinState = false;
        } else if (motionSensorEnabled && motionSensorStartTime == 0) {
          // Sensör yeni açıldı - kalibrasyon başlat
          motionSensorStartTime = millis();
          Serial.println("⏳ Hareket sensörü kalibrasyonu başladı (30 saniye)...");
        }
      }
    }
  }
}

/**
 * Hareket Sensörünü oku
 */
void readMotionSensor() {
  // Sensör kapalıysa sadece enabled durumunu kontrol et, hareket algılaması yapma
  if (!motionSensorEnabled) {
    motionDetected = false;
    lastPinState = false;
    return;
  }
  
  // Kalibrasyon süresi kontrolü
  unsigned long currentMillis = millis();
  if (motionSensorStartTime > 0 && (currentMillis - motionSensorStartTime < MOTION_SENSOR_CALIBRATION_TIME)) {
    // Kalibrasyon süresi devam ediyor - hareket algılaması yapma
    motionDetected = false;
    // Pin durumunu GÜNCELLEME - kalibrasyon bitince stabilize edeceğiz
    return;
  } else if (motionSensorStartTime > 0 && (currentMillis - motionSensorStartTime >= MOTION_SENSOR_CALIBRATION_TIME)) {
    // Kalibrasyon tamamlandı - mevcut pin durumunu oku ve başlangıç durumu olarak ayarla
    Serial.println("✅ Hareket sensörü kalibrasyonu tamamlandı - algılama aktif");
    
    // Pin durumunu birkaç kez oku ve stabilize et (sensör bazen ilk okumada yanlış değer verebilir)
    bool stablePinState = false;
    int highCount = 0;
    int lowCount = 0;
    for (int i = 0; i < 10; i++) {
      bool pinState = digitalRead(MOTION_SENSOR_PIN) == HIGH;
      if (pinState) {
        highCount++;
  } else {
        lowCount++;
  }
      delay(10); // 10ms bekle
    }
    // Çoğunluk hangi durumdaysa onu başlangıç durumu olarak ayarla
    stablePinState = (highCount > lowCount);
    lastPinState = stablePinState;
    
    Serial.print("📌 Kalibrasyon sonrası başlangıç pin durumu: ");
    Serial.println(stablePinState ? "HIGH" : "LOW");
    Serial.print("   (HIGH: ");
    Serial.print(highCount);
    Serial.print(" / LOW: ");
    Serial.print(lowCount);
    Serial.println(")");
    
    motionSensorStartTime = 0; // Kalibrasyon bitti
    lastMotionDetectionTime = currentMillis; // Cooldown'u başlat
    motionDetected = false; // Başlangıçta hareket yok
    
    return; // Bu okumada hareket algılaması yapma, sadece başlangıç durumunu ayarla
  }
  
  // Digital pin'den hareket sensörü değerini oku (basit okuma - debouncing kaldırıldı)
  // PIR sensörler genellikle güvenilir, basit okuma yeterli
  bool currentPinState = digitalRead(MOTION_SENSOR_PIN) == HIGH;
  
  // EDGE DETECTION: Sadece LOW'dan HIGH'a geçişte yeni hareket algıla (yükselen kenar)
  bool risingEdge = (currentPinState == HIGH && lastPinState == LOW);
  
  // Cooldown kontrolü - son algılamadan 3 saniye geçmeli (sadece yeni hareket için)
  bool cooldownPassed = (currentMillis - lastMotionDetectionTime >= MOTION_COOLDOWN_TIME);
  
  // Debug: Her 20 okumada bir pin değerini yazdır (daha sık)
  static int debugCounter = 0;
  if (debugCounter % 20 == 0) {
    Serial.print("🔍 Hareket sensörü GPIO ");
    Serial.print(MOTION_SENSOR_PIN);
    Serial.print(" = ");
    Serial.print(currentPinState ? "HIGH" : "LOW");
    Serial.print(" | Önceki = ");
    Serial.print(lastPinState ? "HIGH" : "LOW");
    Serial.print(" | Edge = ");
    Serial.print(risingEdge ? "RISING" : "NO");
    Serial.print(" | Cooldown = ");
    Serial.print(cooldownPassed ? "OK" : "WAIT");
    Serial.print(" | Detected = ");
    Serial.println(motionDetected ? "YES" : "NO");
  }
  debugCounter++;
  
  // PIN HIGH ise hareket var, LOW ise hareket yok
  // Sadece yeni hareket algılandığında (rising edge + cooldown) bildirim gönder ve Firebase'e yaz
  if (currentPinState == HIGH) {
    // Pin HIGH - hareket var
    bool wasDetected = motionDetected; // Önceki durumu kaydet
    motionDetected = true;
  
    // Yükselen kenar ve cooldown geçtiyse - YENİ hareket algılandı (bildirim gönder)
    if (risingEdge && cooldownPassed) {
      lastMotionDetectionTime = currentMillis; // Sadece yeni hareket algılandığında zamanı güncelle
      
      // Buzzer'ı çalıştır
      digitalWrite(BUZZER_PIN, HIGH);
      motionBuzzerStartTime = currentMillis;
      Serial.println("🔔 HAREKET ALGILANDI! - Buzzer aktif");
      
      // Firebase'e hemen yaz
  StaticJsonDocument<200> doc;
      doc["detected"] = true;
  doc["enabled"] = motionSensorEnabled;
      doc["connected"] = true;
  doc["type"] = "motion_sensor";
      doc["timestamp"] = currentMillis;
      doc["lastDetection"] = currentMillis;
      
      writeToFirebase("/smart_home/devices/motion_sensor", doc.as<JsonObject>());
      lastMotionFirebaseWrite = currentMillis;
      
      Serial.print("👁️ Hareket sensörü durumu: HAREKET ALGILANDI");
      Serial.print(" | Firebase'e yazıldı");
      Serial.print(" | Zaman: ");
      Serial.println(currentMillis);
    } else if (!wasDetected) {
      // Pin HIGH oldu ama önceki durum false idi - durum güncelle
      if (lastMotionDetectionTime == 0) {
        lastMotionDetectionTime = currentMillis; // İlk algılamada zamanı ayarla
      }
      
      StaticJsonDocument<200> doc;
      doc["detected"] = true;
      doc["enabled"] = motionSensorEnabled;
      doc["connected"] = true;
      doc["type"] = "motion_sensor";
      doc["timestamp"] = currentMillis;
      doc["lastDetection"] = currentMillis;
      
      writeToFirebase("/smart_home/devices/motion_sensor", doc.as<JsonObject>());
      lastMotionFirebaseWrite = currentMillis;
      
      Serial.println("👁️ Hareket sensörü: Pin HIGH - HAREKET VAR (durum güncellendi)");
    }
  } else {
    // Pin LOW - hareket yok
    // 10 saniye timeout kontrolü - sadece pin LOW olduğunda ve önceki durum true ise
    if (motionDetected && (currentMillis - lastMotionDetectionTime >= MOTION_AUTO_RESET_TIME)) {
      motionDetected = false;
      
      // Firebase'e "hareket yok" durumunu yaz
      StaticJsonDocument<200> doc;
      doc["detected"] = false;
      doc["enabled"] = motionSensorEnabled;
      doc["connected"] = true;
      doc["type"] = "motion_sensor";
      doc["timestamp"] = currentMillis;
      doc["lastDetection"] = 0;
      
      writeToFirebase("/smart_home/devices/motion_sensor", doc.as<JsonObject>());
      lastMotionFirebaseWrite = currentMillis;
      
      Serial.println("⏰ Pin LOW ve 10 saniye geçti - HAREKET YOK durumuna geçildi");
    } else if (motionDetected && (currentMillis - lastMotionDetectionTime < MOTION_AUTO_RESET_TIME)) {
      // Pin LOW ama henüz 10 saniye geçmedi - detected durumunu koru (timeout bekliyor)
      // Sadece pin durumunu güncelle
    } else if (!motionDetected) {
      // Zaten false - bir şey yapma
    }
  }
  
  // Pin durumunu güncelle (bir sonraki okuma için)
  lastPinState = currentPinState;
  lastMotionDetected = motionDetected;
  
  // Buzzer süresi doldu mu kontrol et
  if (motionBuzzerStartTime > 0 && (currentMillis - motionBuzzerStartTime >= MOTION_BUZZER_DURATION)) {
    digitalWrite(BUZZER_PIN, LOW); // Buzzer'ı kapat
    motionBuzzerStartTime = 0;
  }
  
  // Periyodik güncelleme (5 saniyede bir - durum değişmese bile)
  if (currentMillis - lastMotionFirebaseWrite >= 5000) {
    StaticJsonDocument<200> doc;
    doc["detected"] = motionDetected;
    doc["enabled"] = motionSensorEnabled;
    doc["connected"] = true;
    doc["type"] = "motion_sensor";
    doc["timestamp"] = currentMillis;
    doc["lastDetection"] = motionDetected ? lastMotionDetectionTime : 0;
    
    writeToFirebase("/smart_home/devices/motion_sensor", doc.as<JsonObject>());
    lastMotionFirebaseWrite = currentMillis;
  }
}

/**
 * HTTP Server - Hareket Sensörü Okuma
 */
void handleMotionSensorRead() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
  
  if (server.method() == HTTP_OPTIONS) {
    server.send(200, "text/plain", "");
    return;
  }
  
  // Sensörü hemen oku
  bool detected = digitalRead(MOTION_SENSOR_PIN) == HIGH;
  
  // JSON yanıt oluştur
  StaticJsonDocument<200> doc;
  doc["detected"] = detected;
  doc["enabled"] = true;
  doc["connected"] = true;
  doc["timestamp"] = millis();
  doc["lastDetection"] = detected ? millis() : 0;
  
  String response;
  serializeJson(doc, response);
  
  server.send(200, "application/json", response);
}

// ============================================
// DEPREM SENSÖRÜ (MPU6050) FONKSİYONLARI
// ============================================

/**
 * MPU6050'den 16-bit değer oku
 */
int16_t readMPU6050Register(uint8_t reg) {
  Wire.beginTransmission(MPU6050_ADDRESS);
  uint8_t error = Wire.write(reg);
  if (error != 1) {
    Serial.print("⚠️ MPU6050 register yazma hatası (reg=");
    Serial.print(reg);
    Serial.print("): ");
    Serial.println(error);
    return 0;
  }
  
  error = Wire.endTransmission(false);
  if (error != 0) {
    Serial.print("⚠️ MPU6050 transmission hatası (reg=");
    Serial.print(reg);
    Serial.print("): ");
    Serial.println(error);
    return 0;
  }
    
  // ESP32 için doğru imza: requestFrom(uint8_t address, size_t len, bool stopBit)
  size_t bytesRead = Wire.requestFrom((uint8_t)MPU6050_ADDRESS, (size_t)2, (bool)true);
    
  if (bytesRead == 2) {
    uint8_t highByte = Wire.read();
    uint8_t lowByte = Wire.read();
    int16_t value = (int16_t)((highByte << 8) | lowByte);
    return value;
  } else {
    Serial.print("⚠️ MPU6050 okuma hatası (reg=");
    Serial.print(reg);
    Serial.print("): ");
    Serial.print(bytesRead);
    Serial.println(" byte okundu (2 bekleniyor)");
    return 0;
  }
}

/**
 * Deprem sensörünü başlat (MPU6050)
 */
bool initEarthquakeSensor() {
  Serial.println("🔧 Deprem sensörü (MPU6050) başlatılıyor...");
  Serial.print("   SDA: GPIO ");
  Serial.print(EARTHQUAKE_SDA_PIN);
  Serial.print(" | SCL: GPIO ");
  Serial.println(EARTHQUAKE_SCL_PIN);
  
  Wire.begin(EARTHQUAKE_SDA_PIN, EARTHQUAKE_SCL_PIN);
  Wire.setClock(100000); // 100kHz I2C hızı (daha güvenilir)
  
  delay(100); // I2C başlatma için bekle
  
  // MPU6050'yi uyandır (Power Management Register)
  Wire.beginTransmission(MPU6050_ADDRESS);
  uint8_t error = Wire.write(MPU6050_PWR_MGMT_1);
  if (error != 1) {
    Serial.print("❌ MPU6050 PWR_MGMT_1 yazma hatası: ");
    Serial.println(error);
    earthquakeSensorConnected = false;
    return false;
  }
  
  error = Wire.write(0); // Sleep modunu kapat
  if (error != 1) {
    Serial.print("❌ MPU6050 sleep modu kapatma hatası: ");
    Serial.println(error);
    earthquakeSensorConnected = false;
    return false;
  }
  
  error = Wire.endTransmission(true);
  if (error != 0) {
    Serial.print("❌ MPU6050 transmission hatası: ");
    Serial.println(error);
    earthquakeSensorConnected = false;
    return false;
  }
  
  delay(100); // Sensörün hazır olması için bekle
  
  // Sensör bağlı mı kontrol et
  Wire.beginTransmission(MPU6050_ADDRESS);
  error = Wire.endTransmission();
  
  if (error == 0) {
    earthquakeSensorConnected = true;
    Serial.println("✅ Deprem sensörü (MPU6050) başlatıldı - GPIO 21 (SDA), GPIO 22 (SCL)");
    
    // Test okuma yap
    int16_t testX = readMPU6050Register(MPU6050_ACCEL_XOUT_H);
    int16_t testY = readMPU6050Register(MPU6050_ACCEL_XOUT_H + 2);
    int16_t testZ = readMPU6050Register(MPU6050_ACCEL_XOUT_H + 4);
    
    Serial.print("   Test okuma - X: ");
    Serial.print(testX);
    Serial.print(", Y: ");
    Serial.print(testY);
    Serial.print(", Z: ");
    Serial.println(testZ);
    
    if (testX == 0 && testY == 0 && testZ == 0) {
      Serial.println("   ⚠️ UYARI: Tüm değerler 0 - Sensör okuma sorunu olabilir!");
    }
    
    return true;
  } else {
    earthquakeSensorConnected = false;
    Serial.print("❌ Deprem sensörü (MPU6050) bağlantı hatası: ");
    Serial.print(error);
    Serial.print(" (0=başarılı, 1=veri çok uzun, 2=NACK adres, 3=NACK veri, 4=diğer)");
    Serial.println();
    return false;
  }
}

/**
 * Deprem sensörünü oku (MPU6050)
 */
void readEarthquakeSensor() {
  if (!earthquakeSensorConnected) {
    // Sensör bağlı değilse bağlantıyı kontrol et
    static unsigned long lastConnectionCheck = 0;
    if (millis() - lastConnectionCheck >= 5000) {
      lastConnectionCheck = millis();
      Serial.println("🔄 Deprem sensörü bağlantısı kontrol ediliyor...");
      initEarthquakeSensor();
    }
    return;
  }

  // Accelerometer değerlerini oku (16-bit signed)
  int16_t accelX = readMPU6050Register(MPU6050_ACCEL_XOUT_H);
  int16_t accelY = readMPU6050Register(MPU6050_ACCEL_XOUT_H + 2);
  int16_t accelZ = readMPU6050Register(MPU6050_ACCEL_XOUT_H + 4);
  
  // Okuma hatası kontrolü
  if (accelX == 0 && accelY == 0 && accelZ == 0) {
    static unsigned long lastErrorLog = 0;
    if (millis() - lastErrorLog >= 10000) { // 10 saniyede bir log
      lastErrorLog = millis();
      Serial.println("⚠️ MPU6050 okuma hatası - Tüm değerler 0");
      // Bağlantıyı tekrar kontrol et
      earthquakeSensorConnected = false;
    }
    return;
  }
  
  // MPU6050 ±2g modunda: 16384 LSB/g
  // İvme değerlerini g (yerçekimi) cinsinden hesapla
  earthquakeX = accelX / 16384.0;
  earthquakeY = accelY / 16384.0;
  earthquakeZ = accelZ / 16384.0;
  
  // Magnitude hesapla (toplam ivme)
  earthquakeMagnitude = sqrt(earthquakeX * earthquakeX + earthquakeY * earthquakeY + earthquakeZ * earthquakeZ);
  
  // Deprem algılama: Magnitude eşik değerini aştı mı?
  bool newEarthquakeDetected = (earthquakeMagnitude >= EARTHQUAKE_THRESHOLD);
  
  unsigned long currentMillis = millis();
  
  // Deprem algılandı mı kontrol et
  if (newEarthquakeDetected && !earthquakeDetected) {
    // Yeni deprem algılandı
    earthquakeDetected = true;
    lastEarthquakeDetectionTime = currentMillis;
  
    // Buzzer'ı çalıştır (2 saniye)
    digitalWrite(BUZZER_PIN, HIGH);
    motionBuzzerStartTime = currentMillis;
    
    Serial.print("🚨🚨🚨 DEPREM ALGILANDI! 🚨🚨🚨 - Magnitude: ");
    Serial.print(earthquakeMagnitude);
    Serial.print("g (X: ");
    Serial.print(earthquakeX);
    Serial.print(", Y: ");
    Serial.print(earthquakeY);
    Serial.print(", Z: ");
    Serial.print(earthquakeZ);
    Serial.println(")");
    
    // Firebase'e hemen yaz
    StaticJsonDocument<300> doc;
    doc["detected"] = true;
    doc["magnitude"] = earthquakeMagnitude;
    doc["x"] = earthquakeX;
    doc["y"] = earthquakeY;
    doc["z"] = earthquakeZ;
    doc["connected"] = true;
    doc["type"] = "earthquake_sensor";
    doc["timestamp"] = currentMillis;
    doc["lastDetectionTime"] = currentMillis;
    
    writeToFirebase("/smart_home/devices/earthquake_sensor", doc.as<JsonObject>());
    lastEarthquakeFirebaseWrite = currentMillis;
  } else if (!newEarthquakeDetected && earthquakeDetected) {
    // Deprem durdu
    earthquakeDetected = false;
    
    Serial.println("✅ Deprem durdu - Normal seviyeye döndü");
    
    // Firebase'e yaz
    StaticJsonDocument<300> doc;
    doc["detected"] = false;
    doc["magnitude"] = earthquakeMagnitude;
    doc["x"] = earthquakeX;
    doc["y"] = earthquakeY;
    doc["z"] = earthquakeZ;
    doc["connected"] = true;
    doc["type"] = "earthquake_sensor";
    doc["timestamp"] = currentMillis;
    doc["lastDetectionTime"] = lastEarthquakeDetectionTime;
    
    writeToFirebase("/smart_home/devices/earthquake_sensor", doc.as<JsonObject>());
    lastEarthquakeFirebaseWrite = currentMillis;
  } else if (currentMillis - lastEarthquakeFirebaseWrite >= EARTHQUAKE_FIREBASE_WRITE_INTERVAL) {
    // Periyodik güncelleme (1 saniyede bir)
    StaticJsonDocument<300> doc;
    doc["detected"] = earthquakeDetected;
    doc["magnitude"] = earthquakeMagnitude;
    doc["x"] = earthquakeX;
    doc["y"] = earthquakeY;
    doc["z"] = earthquakeZ;
    doc["connected"] = true;
    doc["type"] = "earthquake_sensor";
    doc["timestamp"] = currentMillis;
    doc["lastDetectionTime"] = earthquakeDetected ? lastEarthquakeDetectionTime : 0;
    
    writeToFirebase("/smart_home/devices/earthquake_sensor", doc.as<JsonObject>());
    lastEarthquakeFirebaseWrite = currentMillis;
  }
  
  // Debug: Her 10 okumada bir değerleri yazdır (daha sık)
  static int debugCounter = 0;
  if (debugCounter % 10 == 0) {
    Serial.print("🌍 Deprem sensörü - Magnitude: ");
    Serial.print(earthquakeMagnitude, 3);
    Serial.print("g (Eşik: ");
    Serial.print(EARTHQUAKE_THRESHOLD);
    Serial.print("g) | X: ");
    Serial.print(earthquakeX, 3);
    Serial.print(" | Y: ");
    Serial.print(earthquakeY, 3);
    Serial.print(" | Z: ");
    Serial.print(earthquakeZ, 3);
    Serial.print(" | Detected: ");
    Serial.print(earthquakeDetected ? "YES" : "NO");
    Serial.print(" | Connected: ");
    Serial.println(earthquakeSensorConnected ? "YES" : "NO");
  }
  debugCounter++;
}

/**
 * HTTP Server - Deprem Sensörü Okuma
 */
void handleEarthquakeSensorRead() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
  
  if (server.method() == HTTP_OPTIONS) {
    server.send(200, "text/plain", "");
    return;
  }
  
  // Sensörü hemen oku
  readEarthquakeSensor();
  
  // JSON yanıt oluştur
  StaticJsonDocument<300> doc;
  doc["detected"] = earthquakeDetected;
  doc["magnitude"] = earthquakeMagnitude;
  doc["x"] = earthquakeX;
  doc["y"] = earthquakeY;
  doc["z"] = earthquakeZ;
  doc["connected"] = earthquakeSensorConnected;
  doc["timestamp"] = millis();
  doc["lastDetectionTime"] = earthquakeDetected ? lastEarthquakeDetectionTime : 0;
  
  String response;
  serializeJson(doc, response);
  
  server.send(200, "application/json", response);
}

// ============================================
// SETUP
// ============================================
void setup() {
  Serial.begin(115200);
  delay(1000);
  
  Serial.println("\n\n=================================");
  Serial.println("ESP32 Akıllı Ev Kontrol Sistemi");
  Serial.println("OPTİMİZE EDİLMİŞ VERSİYON");
  Serial.println("=================================\n");
  
  // GPIO pin'lerini ayarla
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW); // Başlangıçta LED kapalı
  ledState = false;
  
  // Buzzer (GPIO 27)
  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(BUZZER_PIN, LOW); // Başlangıçta kapalı
  
  // Hareket Sensörü (GPIO 33 - Digital Input with Pull-down)
  pinMode(MOTION_SENSOR_PIN, INPUT_PULLDOWN); // Pull-down direnci aktif (LOW = hareket yok, HIGH = hareket var)
  
  // MQ-2 Duman Sensörü (GPIO 34 - Analog Input, pinMode gerekmez)
  // Analog pin'ler için pinMode gerekmez, zaten INPUT olarak ayarlı
  
  Serial.print("💡 LED Pin: GPIO ");
  Serial.println(LED_PIN);
  Serial.println("   Başlangıç durumu: KAPALI (LOW)");
  
  Serial.print("🔔 Buzzer Pin: GPIO ");
  Serial.println(BUZZER_PIN);
  Serial.println("   Başlangıç durumu: KAPALI (LOW)");
  
  Serial.print("👁️ Hareket Sensörü Pin: GPIO ");
  Serial.println(MOTION_SENSOR_PIN);
  Serial.println("   Tip: PIR Motion Sensor (Digital Input)");
  
  Serial.print("💨 Duman Sensörü Pin: GPIO ");
  Serial.println(SMOKE_SENSOR_PIN);
  Serial.println("   Tip: MQ-2 (Analog Input)");
  
  // Deprem Sensörü (MPU6050 - I2C)
  initEarthquakeSensor();
  Serial.print("🌍 Deprem Sensörü: GPIO ");
  Serial.print(EARTHQUAKE_SDA_PIN);
  Serial.print(" (SDA), GPIO ");
  Serial.print(EARTHQUAKE_SCL_PIN);
  Serial.println(" (SCL)");
  Serial.println("   Tip: MPU6050 (I2C Accelerometer)\n");
  
  // WiFi bağlantısı
  Serial.print("🔌 WiFi'ye bağlanıyor: ");
  Serial.println(WIFI_SSID);
  
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 30) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\n✅ WiFi bağlandı!");
    Serial.print("📡 IP Adresi: ");
    Serial.println(WiFi.localIP());
    
    // HTTP Server route'larını tanımla
    // LED kontrolü
    server.on("/api/led", HTTP_POST, handleLEDControl);
    server.on("/api/led", HTTP_OPTIONS, []() {
      server.sendHeader("Access-Control-Allow-Origin", "*");
      server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
      server.send(200, "text/plain", "");
    });
    
    // MQ-2 Duman Sensörü okuma
    server.on("/api/smoke", HTTP_GET, handleSmokeSensorRead);
    server.on("/api/smoke", HTTP_OPTIONS, []() {
      server.sendHeader("Access-Control-Allow-Origin", "*");
      server.sendHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
      server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
      server.send(200, "text/plain", "");
    });
    
    // Hareket Sensörü okuma
    server.on("/api/motion", HTTP_GET, handleMotionSensorRead);
    server.on("/api/motion", HTTP_OPTIONS, []() {
      server.sendHeader("Access-Control-Allow-Origin", "*");
      server.sendHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
      server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
      server.send(200, "text/plain", "");
    });
    
    // Deprem Sensörü okuma
    server.on("/api/earthquake", HTTP_GET, handleEarthquakeSensorRead);
    server.on("/api/earthquake", HTTP_OPTIONS, []() {
      server.sendHeader("Access-Control-Allow-Origin", "*");
      server.sendHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
      server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
      server.send(200, "text/plain", "");
    });
    
    server.begin();
    
    Serial.println("\n🌐 HTTP Server başlatıldı (Port 80)");
    Serial.print("   POST http://");
    Serial.print(WiFi.localIP());
    Serial.println("/api/led?state=on|off - LED kontrolü");
    Serial.print("   GET http://");
    Serial.print(WiFi.localIP());
    Serial.println("/api/smoke - Duman sensörü okuma");
    Serial.print("   GET http://");
    Serial.print(WiFi.localIP());
    Serial.println("/api/motion - Hareket sensörü okuma");
    Serial.print("   GET http://");
    Serial.print(WiFi.localIP());
    Serial.println("/api/earthquake - Deprem sensörü okuma");
    
    // İlk durumu Firebase'e bildir
    updateESP32StatusInFirebase();
    
    // İlk LED durumunu Firebase'den oku
    syncLEDFromFirebase();
    // Başlangıç durumunu kaydet
    lastFirebaseLEDState = ledState ? "on" : "off";
    
    // İlk duman sensörü okumasını yap
    readSmokeSensor();
    
    // İlk hareket sensörü okumasını yap
    // Kalibrasyonu başlat (ilk açılışta)
    motionSensorStartTime = millis();
    Serial.println("⏳ Hareket sensörü kalibrasyonu başladı (30 saniye)...");
    readMotionSensor();
    
    // İlk deprem sensörü durumunu sıfırla ve Firebase'e yaz (eski veriler tetiklemesin)
    earthquakeDetected = false;
    earthquakeMagnitude = 0.0;
    earthquakeX = 0.0;
    earthquakeY = 0.0;
    earthquakeZ = 0.0;
    lastEarthquakeDetectionTime = 0;
    
    // Firebase'e başlangıç durumunu yaz (detected: false)
    StaticJsonDocument<300> initialDoc;
    initialDoc["detected"] = false;
    initialDoc["magnitude"] = 0.0;
    initialDoc["x"] = 0.0;
    initialDoc["y"] = 0.0;
    initialDoc["z"] = 0.0;
    initialDoc["connected"] = earthquakeSensorConnected;
    initialDoc["type"] = "earthquake_sensor";
    initialDoc["timestamp"] = millis();
    initialDoc["lastDetectionTime"] = 0;
    
    writeToFirebase("/smart_home/devices/earthquake_sensor", initialDoc.as<JsonObject>());
    Serial.println("🔄 Deprem sensörü durumu sıfırlandı (detected: false) - Eski veriler tetiklenmeyecek");
    
    // İlk deprem sensörü okumasını yap
    readEarthquakeSensor();
    
    Serial.println("\n🎯 Sistem hazır!");
    Serial.println("   ✅ LED kontrolü aktif");
    Serial.println("   ✅ MQ-2 Duman sensörü aktif");
    Serial.println("   ✅ Hareket sensörü aktif (kalibrasyon devam ediyor)");
    Serial.println("   ✅ Deprem sensörü aktif\n");
  } else {
    Serial.println("\n❌ WiFi bağlantısı başarısız!");
    Serial.println("Lütfen SSID ve şifreyi kontrol edin.");
  }
}

// ============================================
// LOOP
// ============================================
void loop() {
  // HTTP Server isteklerini işle (ÖNCELİKLİ - anında yanıt için)
  server.handleClient();
  
  // WiFi bağlantısını kontrol et
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("⚠️ WiFi bağlantısı kesildi! Yeniden bağlanılıyor...");
    WiFi.reconnect();
    delay(5000);
    return;
  }
  
  // Firebase yazma queue'sunu işle (non-blocking - arka planda)
  processFirebaseWriteQueue();
  
  // LED için Firebase kontrolü (Fallback - HTTP başarısızsa)
  if (millis() - lastLEDUpdate >= LED_UPDATE_INTERVAL) {
    lastLEDUpdate = millis();
    syncLEDFromFirebase(); // Fallback - yavaş ama güvenli
  }
  
  // MQ-2 Duman Sensörünü oku (1 saniyede bir)
  if (millis() - lastSmokeSensorRead >= SMOKE_SENSOR_READ_INTERVAL) {
    lastSmokeSensorRead = millis();
    readSmokeSensor();
  }
  
  // Firebase'den hareket sensörü enabled durumunu kontrol et (2 saniyede bir)
  if (millis() - lastMotionSensorSync >= MOTION_SENSOR_SYNC_INTERVAL) {
    lastMotionSensorSync = millis();
    syncMotionSensorFromFirebase();
  }
  
  // Hareket Sensörünü oku (0.5 saniyede bir)
  if (millis() - lastMotionSensorRead >= MOTION_SENSOR_READ_INTERVAL) {
    lastMotionSensorRead = millis();
    readMotionSensor();
  }
  
  // Deprem Sensörünü oku (0.1 saniyede bir - hızlı okuma)
  if (millis() - lastEarthquakeSensorRead >= EARTHQUAKE_SENSOR_READ_INTERVAL) {
    lastEarthquakeSensorRead = millis();
    readEarthquakeSensor();
  }
  
  // Hareket buzzer kontrolü (sürekli kontrol)
  if (motionBuzzerStartTime > 0 && (millis() - motionBuzzerStartTime >= MOTION_BUZZER_DURATION)) {
    digitalWrite(BUZZER_PIN, LOW); // Buzzer'ı kapat
    motionBuzzerStartTime = 0;
  }
  
  // ESP32 durumunu Firebase'e bildir (her 30 saniyede bir - optimize edilmiş)
  static unsigned long lastStatusUpdate = 0;
  if (millis() - lastStatusUpdate >= 30000) {
    updateESP32StatusInFirebase();
    lastStatusUpdate = millis();
  }
  
  // Delay yok - maksimum hız için non-blocking loop
}
