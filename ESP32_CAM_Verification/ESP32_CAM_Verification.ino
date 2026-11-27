#include "esp_camera.h"
#include <WiFi.h>
#include <ESPmDNS.h>
#include <WebServer.h>
#include <DNSServer.h>
#include <Preferences.h>
#include "esp_http_server.h"
#include "soc/soc.h"
#include "soc/rtc_cntl_reg.h"

// =================== AI-THINKER CAMERA PINS ===================
#define PWDN_GPIO_NUM     32
#define RESET_GPIO_NUM    -1
#define XCLK_GPIO_NUM      0
#define SIOD_GPIO_NUM     26
#define SIOC_GPIO_NUM     27

#define Y9_GPIO_NUM       35
#define Y8_GPIO_NUM       34
#define Y7_GPIO_NUM       39
#define Y6_GPIO_NUM       36
#define Y5_GPIO_NUM       21
#define Y4_GPIO_NUM       19
#define Y3_GPIO_NUM       18
#define Y2_GPIO_NUM        5
#define VSYNC_GPIO_NUM    25
#define HREF_GPIO_NUM     23
#define PCLK_GPIO_NUM     22

#define FLASH_LED_PIN      4   // Bright front flash LED
#define STATUS_LED_PIN    33   // Small red status LED on the back (active LOW)

Preferences preferences;
DNSServer dnsServer;
WebServer configServer(80);

bool inConfigMode = false;
httpd_handle_t stream_httpd = NULL;
httpd_handle_t camera_httpd = NULL;

#define PART_BOUNDARY "123456789000000000000987654321"
static const char* _STREAM_CONTENT_TYPE = "multipart/x-mixed-replace;boundary=" PART_BOUNDARY;
static const char* _STREAM_BOUNDARY = "\r\n--" PART_BOUNDARY "\r\n";
static const char* _STREAM_PART = "Content-Type: image/jpeg\r\nContent-Length: %u\r\n\r\n";

static esp_err_t capture_handler(httpd_req_t *req) {
    camera_fb_t * fb = esp_camera_fb_get();
    if (!fb) {
        httpd_resp_send_500(req);
        return ESP_FAIL;
    }
    httpd_resp_set_type(req, "image/jpeg");
    httpd_resp_set_hdr(req, "Content-Disposition", "inline; filename=capture.jpg");
    httpd_resp_set_hdr(req, "Access-Control-Allow-Origin", "*");
    esp_err_t res = httpd_resp_send(req, (const char *)fb->buf, fb->len);
    esp_camera_fb_return(fb);
    return res;
}

static esp_err_t stream_handler(httpd_req_t *req) {
    camera_fb_t * fb = NULL;
    esp_err_t res = ESP_OK;
    char part_buf[64];

    res = httpd_resp_set_type(req, _STREAM_CONTENT_TYPE);
    if(res != ESP_OK) return res;
    httpd_resp_set_hdr(req, "Access-Control-Allow-Origin", "*");

    while(true){
        fb = esp_camera_fb_get();
        if (!fb) {
            delay(10);
            continue;
        }
        size_t hlen = snprintf(part_buf, 64, _STREAM_PART, fb->len);
        res = httpd_resp_send_chunk(req, part_buf, hlen);
        if(res == ESP_OK) res = httpd_resp_send_chunk(req, (const char *)fb->buf, fb->len);
        if(res == ESP_OK) res = httpd_resp_send_chunk(req, _STREAM_BOUNDARY, strlen(_STREAM_BOUNDARY));
        esp_camera_fb_return(fb);
        fb = NULL;
        if(res != ESP_OK) break;
        delay(25); // Yield CPU so /flash and other requests respond instantly without starving
    }
    return res;
}

static esp_err_t flash_handler(httpd_req_t *req) {
    char buf[32];
    if (httpd_req_get_url_query_str(req, buf, sizeof(buf)) == ESP_OK) {
        char param[16];
        if (httpd_query_key_value(buf, "state", param, sizeof(param)) == ESP_OK) {
            int state = atoi(param);
            // Safe PWM duty cycle: provides clear light without drawing 250mA or crashing the board
            ledcWrite(FLASH_LED_PIN, state ? 40 : 0);
        }
    }
    httpd_resp_set_hdr(req, "Access-Control-Allow-Origin", "*");
    httpd_resp_send(req, "OK", 2);
    return ESP_OK;
}

void startCameraServer(){
    httpd_config_t config = HTTPD_DEFAULT_CONFIG();
    config.server_port = 80;

    httpd_uri_t capture_uri = { .uri = "/capture", .method = HTTP_GET, .handler = capture_handler, .user_ctx = NULL };
    httpd_uri_t stream_uri  = { .uri = "/stream",  .method = HTTP_GET, .handler = stream_handler,  .user_ctx = NULL };
    httpd_uri_t flash_uri   = { .uri = "/flash",   .method = HTTP_GET, .handler = flash_handler,   .user_ctx = NULL };

    if (httpd_start(&camera_httpd, &config) == ESP_OK) {
        httpd_register_uri_handler(camera_httpd, &capture_uri);
        httpd_register_uri_handler(camera_httpd, &stream_uri);
        httpd_register_uri_handler(camera_httpd, &flash_uri);
    }

    config.server_port = 81;
    config.ctrl_port = 81;
    if (httpd_start(&stream_httpd, &config) == ESP_OK) {
        httpd_register_uri_handler(stream_httpd, &stream_uri);
    }
}

// =================== WI-FI CAPTIVE PORTAL ===================
void handleConfigRoot() {
    int n = WiFi.scanNetworks();
    String html = "<!DOCTYPE html><html><head><meta name='viewport' content='width=device-width,initial-scale=1'>";
    html += "<style>body{font-family:sans-serif;background:#0f172a;color:#f8fafc;padding:20px;text-align:center;}";
    html += ".card{background:#1e293b;border-radius:12px;padding:24px;max-width:360px;margin:0 auto;box-shadow:0 4px 20px rgba(0,0,0,0.5);}";
    html += "input,select{width:100%;box-sizing:border-box;padding:12px;margin:10px 0;border-radius:8px;border:1px solid #475569;background:#0f172a;color:#fff;font-size:15px;}";
    html += "button{width:100%;padding:14px;background:#4f46e5;color:#fff;border:none;border-radius:8px;font-size:16px;font-weight:bold;cursor:pointer;margin-top:10px;}";
    html += "</style></head><body><div class='card'>";
    html += "<h2>📡 ESP32-CAM Setup</h2><p style='color:#94a3b8;font-size:13px;'>Select your Wi-Fi network</p>";
    html += "<form action='/save' method='POST'>";
    html += "<select name='ssid'>";
    for (int i = 0; i < n; ++i) {
        html += "<option value='" + WiFi.SSID(i) + "'>" + WiFi.SSID(i) + " (" + String(WiFi.RSSI(i)) + " dBm)</option>";
    }
    html += "</select>";
    html += "<input type='password' name='pass' placeholder='Wi-Fi Password' required>";
    html += "<button type='submit'>Save &amp; Connect</button></form></div></body></html>";

    configServer.send(200, "text/html", html);
}

void handleConfigSave() {
    String ssid = configServer.arg("ssid");
    String pass = configServer.arg("pass");

    if (ssid.length() > 0) {
        preferences.begin("cam_wifi", false);
        preferences.putString("ssid", ssid);
        preferences.putString("pass", pass);
        preferences.end();

        String html = "<!DOCTYPE html><html><head><meta name='viewport' content='width=device-width,initial-scale=1'>";
        html += "<style>body{font-family:sans-serif;background:#0f172a;color:#38bdf8;padding:40px;text-align:center;}</style></head>";
        html += "<body><h2>✅ Wi-Fi Saved!</h2><p style='color:#94a3b8;'>Rebooting ESP32-CAM and connecting to " + ssid + "...</p></body></html>";
        configServer.send(200, "text/html", html);

        delay(1500);
        ESP.restart();
    } else {
        configServer.send(400, "text/plain", "Missing SSID");
    }
}

void startConfigPortal() {
    inConfigMode = true;
    Serial.println("\n--- STARTING WI-FI CONFIGURATION PORTAL ---");
    WiFi.mode(WIFI_AP);
    WiFi.softAP("ESP32-CAM-SETUP");
    delay(500);

    IPAddress apIP(192, 168, 4, 1);
    WiFi.softAPConfig(apIP, apIP, IPAddress(255, 255, 255, 0));

    dnsServer.start(53, "*", apIP);

    configServer.on("/", handleConfigRoot);
    configServer.on("/save", HTTP_POST, handleConfigSave);
    configServer.onNotFound(handleConfigRoot); // Captive portal redirect
    configServer.begin();

    Serial.println("Wi-Fi Hotspot Created: 'ESP32-CAM-SETUP'");
    Serial.println("Open http://192.168.4.1 in your browser to choose Wi-Fi.");
}

void setup() {
    // 1. Disable brownout detector immediately
    WRITE_PERI_REG(RTC_CNTL_BROWN_OUT_REG, 0);

    // 2. Setup LEDs
    pinMode(STATUS_LED_PIN, OUTPUT);
    digitalWrite(STATUS_LED_PIN, HIGH); // OFF

    // Setup Flash LED with PWM channel (prevents high-current freeze on USB power)
    ledcAttach(FLASH_LED_PIN, 5000, 8);
    ledcWrite(FLASH_LED_PIN, 0);

    Serial.begin(115200);
    delay(300);
    Serial.println("\n=========================================");
    Serial.println("  ESP32-CAM CERTIFICATE VERIFICATION    ");
    Serial.println("=========================================");

    // 3. Setup Camera with Cool-Running 10 MHz XCLK (Reduces heat by ~50%)
    camera_config_t config;
    config.ledc_channel = LEDC_CHANNEL_0;
    config.ledc_timer = LEDC_TIMER_0;
    config.pin_d0 = Y2_GPIO_NUM;
    config.pin_d1 = Y3_GPIO_NUM;
    config.pin_d2 = Y4_GPIO_NUM;
    config.pin_d3 = Y5_GPIO_NUM;
    config.pin_d4 = Y6_GPIO_NUM;
    config.pin_d5 = Y7_GPIO_NUM;
    config.pin_d6 = Y8_GPIO_NUM;
    config.pin_d7 = Y9_GPIO_NUM;
    config.pin_xclk = XCLK_GPIO_NUM;
    config.pin_pclk = PCLK_GPIO_NUM;
    config.pin_vsync = VSYNC_GPIO_NUM;
    config.pin_href = HREF_GPIO_NUM;
    config.pin_sccb_sda = SIOD_GPIO_NUM;
    config.pin_sccb_scl = SIOC_GPIO_NUM;
    config.pin_pwdn = PWDN_GPIO_NUM;
    config.pin_reset = RESET_GPIO_NUM;
    config.xclk_freq_hz = 10000000; // 10MHz: cool running & stable
    config.pixel_format = PIXFORMAT_JPEG;
    config.frame_size = FRAMESIZE_VGA;  // 640x480: sharp QR reading without buffer overflow
    config.jpeg_quality = 12;           // High clarity
    config.fb_count = 1;
    config.grab_mode = CAMERA_GRAB_WHEN_EMPTY; // Prevents FB-OVF frame overflow crashes

    esp_err_t err = esp_camera_init(&config);
    if (err != ESP_OK) {
        Serial.printf("Camera init error: 0x%x\n", err);
    } else {
        Serial.println("Camera initialized with zero-overflow driver.");
        sensor_t * s = esp_camera_sensor_get();
        if (s != NULL) {
            s->set_contrast(s, 2);      // +2 High contrast (deep blacks & crisp whites)
            s->set_sharpness(s, 2);     // +2 Maximum edge sharpness for QR reading
            s->set_brightness(s, -1);   // -1 Reduces backlight glare from phone screens
            s->set_saturation(s, -1);   // Better monochrome contrast
            s->set_whitebal(s, 1);
            s->set_gain_ctrl(s, 1);
            s->set_exposure_ctrl(s, 1);
            Serial.println("Sensor tuned for high-contrast QR recognition.");
        }
    }

    // 4. Connect to Wi-Fi: Try friend's hotspot 'TEST' first, then fallback to 'PBH206'
    Serial.println("\n[Wi-Fi] Attempting connection to 'TEST' (Hotspot)...");
    WiFi.mode(WIFI_STA);
    WiFi.begin("TEST", "12345678");

    int retry = 0;
    while (WiFi.status() != WL_CONNECTED && retry < 16) {
        delay(350);
        digitalWrite(STATUS_LED_PIN, !digitalRead(STATUS_LED_PIN)); // Blink
        Serial.print(".");
        retry++;
    }

    // If TEST not found, try current local Wi-Fi
    if (WiFi.status() != WL_CONNECTED) {
        Serial.println("\n[Wi-Fi] 'TEST' not found, trying local Wi-Fi 'PBH206'...");
        WiFi.begin("PBH206", "PBH@0206");
        retry = 0;
        while (WiFi.status() != WL_CONNECTED && retry < 16) {
            delay(350);
            digitalWrite(STATUS_LED_PIN, !digitalRead(STATUS_LED_PIN));
            Serial.print(".");
            retry++;
        }
    }

    // Fallback: Check if user configured other credentials in NVS
    if (WiFi.status() != WL_CONNECTED) {
        preferences.begin("cam_wifi", false);
        String savedSsid = preferences.getString("ssid", "");
        String savedPass = preferences.getString("pass", "");
        preferences.end();
        if (savedSsid.length() > 0 && savedSsid != "TEST" && savedSsid != "PBH206") {
            Serial.printf("\n[Wi-Fi] Trying saved '%s'...\n", savedSsid.c_str());
            WiFi.begin(savedSsid.c_str(), savedPass.c_str());
            retry = 0;
            while (WiFi.status() != WL_CONNECTED && retry < 16) {
                delay(350);
                digitalWrite(STATUS_LED_PIN, !digitalRead(STATUS_LED_PIN));
                Serial.print(".");
                retry++;
            }
        }
    }

    // 5. If Connected -> Start Server and mDNS
    if (WiFi.status() == WL_CONNECTED) {
        digitalWrite(STATUS_LED_PIN, LOW); // Solid ON
        Serial.println("\n✅ WiFi Connected Successfully!");
        Serial.print("📡 Camera IP: ");
        Serial.println(WiFi.localIP());

        // Start mDNS responder so it is reachable at http://esp32cam.local
        if (MDNS.begin("esp32cam")) {
            Serial.println("🌐 mDNS responder started: http://esp32cam.local");
            MDNS.addService("http", "tcp", 80);
            MDNS.addService("http", "tcp", 81);
        } else {
            Serial.println("⚠️ mDNS start failed");
        }

        startCameraServer();
    } else {
        // 6. If Not Connected -> Launch Wi-Fi Setup Hotspot!
        digitalWrite(STATUS_LED_PIN, HIGH); // OFF
        startConfigPortal();
    }
}

void loop() {
    if (inConfigMode) {
        dnsServer.processNextRequest();
        configServer.handleClient();
        // Slow heartbeat blink in config mode
        digitalWrite(STATUS_LED_PIN, (millis() / 500) % 2 == 0 ? LOW : HIGH);
    } else {
        delay(5000);
    }
}
