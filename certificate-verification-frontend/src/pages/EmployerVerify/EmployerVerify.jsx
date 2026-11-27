import "./EmployerVerify.css";
import { useState, useEffect, useRef, useCallback } from "react";
import { Html5Qrcode } from "html5-qrcode";
import jsQR from "jsqr";
import {
  FaArrowLeft,
  FaShieldAlt,
  FaQrcode,
  FaCamera,
  FaWifi,
  FaLightbulb,
  FaSyncAlt,
  FaCheckCircle,
  FaTimesCircle,
  FaExclamationTriangle,
  FaSpinner,
} from "react-icons/fa";

function EmployerVerify() {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);

  // Scanner Source Mode: "esp32" or "webcam"
  const [scannerType, setScannerType] = useState("esp32");
  const [espIp, setEspIp] = useState("esp32cam.local");
  const [espAutoScan, setEspAutoScan] = useState(true);
  const [espStatus, setEspStatus] = useState("Searching for ESP32-CAM...");
  const [streamConnected, setStreamConnected] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const [streamKey, setStreamKey] = useState(Date.now());

  const scannerRef = useRef(null);
  const streamImgRef = useRef(null);
  const processingRef = useRef(false);
  const lastVerifiedCidRef = useRef("");
  const lastScanTimeRef = useRef(0);

  // Display verification results
  const displayResult = useCallback((data) => {
    if (data.result === "CERTIFICATE NOT FOUND") {
      setResult({
        type: "not-found",
        title: "CERTIFICATE NOT FOUND",
        message: data.message || "No registered certificate was found for this QR code.",
      });
      return;
    }

    if (data.result === "VERIFIED") {
      setResult({
        type: "verified",
        title: "VERIFIED",
        message: "The certificate matches the trusted blockchain record.",
        certificate: data,
      });
      return;
    }

    if (data.result === "NOT VERIFIED / TAMPERED") {
      setResult({
        type: "tampered",
        title: "NOT VERIFIED / TAMPERED",
        message: "The certificate does not match the trusted certificate hash.",
        certificate: data,
      });
      return;
    }

    setResult({
      type: "error",
      title: "Verification Error",
      message: data.message || "Unexpected verification response.",
    });
  }, []);

  // QR code verification handler
  const handleQRVerification = useCallback(
    async (decodedText) => {
      setLoading(true);

      try {
        let cid = "";
        const rawText = decodedText.trim();

        // 1. If standard Pinata/IPFS URL: https://.../ipfs/<cid>
        if (rawText.includes("/ipfs/")) {
          cid = rawText.split("/ipfs/")[1].split("/")[0].split("?")[0].trim();
        }
        // 2. If starts with standard IPFS hash (Qm... or bafy...)
        else if (/^(Qm[1-9A-HJ-NP-Za-km-z]{44}|bafy[a-z0-9]{45,})/.test(rawText)) {
          cid = rawText;
        }
        // 3. If query param like ?cid= or ?ipfsCid=
        else if (rawText.includes("cid=")) {
          try {
            const urlObj = new URL(rawText);
            cid = urlObj.searchParams.get("cid") || urlObj.searchParams.get("ipfsCid") || rawText;
          } catch {
            cid = rawText;
          }
        }
        // 4. Fallback to raw text
        else {
          cid = rawText;
        }

        const token = localStorage.getItem("token");
        const headers = {
          "Content-Type": "application/x-www-form-urlencoded",
        };
        if (token) {
          headers["Authorization"] = `Bearer ${token}`;
        }

        const response = await fetch("/api/verification/verify-by-qr", {
          method: "POST",
          headers,
          body: new URLSearchParams({
            ipfsCid: cid,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "QR verification failed.");
        }

        displayResult(data);
      } catch (error) {
        console.error("QR verification error:", error);
        setResult({
          type: "error",
          title: "QR Verification Error",
          message: error.message || "Unable to verify the scanned QR code.",
        });
      } finally {
        setLoading(false);
        processingRef.current = false;
      }
    },
    [displayResult]
  );

  // Scan frame from ESP32-CAM via multi-pass jsQR engine
  const scanEspFrame = useCallback(async () => {
    if (processingRef.current || loading) return;

    try {
      const canvas = document.createElement("canvas");
      let drewFromStream = false;

      // Fast Path 1: Capture frame directly from on-screen live <img> stream
      if (streamImgRef.current && streamImgRef.current.naturalWidth > 0) {
        try {
          const liveImg = streamImgRef.current;
          canvas.width = liveImg.naturalWidth;
          canvas.height = liveImg.naturalHeight;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(liveImg, 0, 0);
          ctx.getImageData(0, 0, 1, 1); // Test canvas readability
          drewFromStream = true;
          setStreamConnected(true);
        } catch {
          drewFromStream = false;
        }
      }

      // Fallback Path 2: If stream element couldn't be copied directly, fetch snapshot
      if (!drewFromStream) {
        let blob = null;
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 1200);
          const directRes = await fetch(`http://${espIp}/capture?t=${Date.now()}`, {
            cache: "no-store",
            signal: controller.signal,
          });
          clearTimeout(timeoutId);
          if (directRes.ok) {
            blob = await directRes.blob();
            setStreamConnected(true);
          }
        } catch {}

        if (!blob) {
          try {
            const proxyRes = await fetch(
              `/api/verification/camera-capture?ip=${encodeURIComponent(espIp)}&t=${Date.now()}`
            );
            if (proxyRes.ok) {
              blob = await proxyRes.blob();
              setStreamConnected(true);
            }
          } catch {}
        }

        if (blob) {
          const img = new Image();
          const imgUrl = URL.createObjectURL(blob);
          img.src = imgUrl;

          await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = reject;
          });

          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(img, 0, 0);
          URL.revokeObjectURL(imgUrl);
        }
      }

      if (canvas.width === 0 || canvas.height === 0) return;

      const ctx = canvas.getContext("2d", { willReadFrequently: true });

      // Multi-Pass QR Decoder:
      // Pass 1: Full frame
      const fullImgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      let code = jsQR(fullImgData.data, canvas.width, canvas.height, {
        inversionAttempts: "attemptBoth",
      });

      // Pass 2: Center Region-of-Interest (Digital Zoom on Target Box)
      if (!code) {
        const cropW = Math.floor(canvas.width * 0.65);
        const cropH = Math.floor(canvas.height * 0.75);
        const cropX = Math.floor((canvas.width - cropW) / 2);
        const cropY = Math.floor((canvas.height - cropH) / 2);
        const croppedData = ctx.getImageData(cropX, cropY, cropW, cropH);
        code = jsQR(croppedData.data, cropW, cropH, {
          inversionAttempts: "attemptBoth",
        });
      }

      // Pass 3: Adaptive High-Contrast Binarization
      if (!code) {
        const enhancedData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = enhancedData.data;
        let sum = 0;
        for (let i = 0; i < d.length; i += 4) {
          sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
        }
        const avg = sum / (d.length / 4);
        for (let i = 0; i < d.length; i += 4) {
          const v = (d[i] + d[i + 1] + d[i + 2]) / 3 > avg ? 255 : 0;
          d[i] = v;
          d[i + 1] = v;
          d[i + 2] = v;
        }
        code = jsQR(enhancedData.data, canvas.width, canvas.height, {
          inversionAttempts: "attemptBoth",
        });
      }

      // Continuous Scanning Evaluation:
      if (code && code.data) {
        const now = Date.now();
        // If it's the exact same QR code scanned within the last 3.5 seconds, don't spam requests
        if (code.data === lastVerifiedCidRef.current && now - lastScanTimeRef.current < 3500) {
          setEspStatus(`⚡ Active: ${code.data.substring(0, 24)}...`);
          return;
        }

        // New or refreshed QR detected! Verify immediately!
        lastVerifiedCidRef.current = code.data;
        lastScanTimeRef.current = now;
        processingRef.current = true;
        setEspStatus(`QR Detected! Verifying: ${code.data.substring(0, 24)}...`);
        handleQRVerification(code.data);
      } else {
        setEspStatus("Watching for certificate QR code in target box...");
      }
    } catch (err) {
      setEspStatus(`Camera idle: ${err.message}`);
    }
  }, [espIp, loading, handleQRVerification]);

  // Continuous Auto-Scan Interval (Always stays active for hands-free scanning)
  useEffect(() => {
    let timer = null;
    if (scannerType === "esp32" && espAutoScan && !loading) {
      timer = setInterval(() => {
        scanEspFrame();
      }, 950);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [scannerType, espAutoScan, loading, scanEspFrame]);

  // Flashlight toggle
  const toggleFlash = async () => {
    try {
      const nextState = !flashOn;
      await fetch(`http://${espIp}/flash?state=${nextState ? 1 : 0}`);
      setFlashOn(nextState);
    } catch (e) {
      console.error("Flash error:", e);
    }
  };

  // Continuous Hands-Free Laptop Webcam QR scanner
  useEffect(() => {
    if (scannerType !== "webcam" || !scanning) return;

    let html5QrCode = null;

    try {
      html5QrCode = new Html5Qrcode("qr-reader");
      scannerRef.current = html5QrCode;

      const onScanSuccess = (decodedText) => {
        const now = Date.now();
        if (decodedText === lastVerifiedCidRef.current && now - lastScanTimeRef.current < 3500) {
          return;
        }
        if (processingRef.current) return;
        lastVerifiedCidRef.current = decodedText;
        lastScanTimeRef.current = now;
        processingRef.current = true;
        handleQRVerification(decodedText);
      };

      html5QrCode.start(
        { facingMode: "user" },
        {
          fps: 10,
          qrbox: { width: 280, height: 280 },
        },
        onScanSuccess,
        () => {}
      ).catch((err) => {
        console.warn("User camera failed, trying default camera:", err);
        html5QrCode.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 280, height: 280 } },
          onScanSuccess,
          () => {}
        ).catch((finalErr) => {
          console.error("Camera access failed:", finalErr);
          alert("Could not access laptop webcam. Please grant camera permission in your browser.");
          setScanning(false);
        });
      });
    } catch (e) {
      console.error("Scanner initialization error:", e);
      setScanning(false);
    }

    return () => {
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(console.error);
        scannerRef.current = null;
      }
    };
  }, [scannerType, scanning, handleQRVerification]);

  return (
    <div className="employer-verify">
      {/* Header */}
      <div className="employer-verify-header">
        <div>
          <h1>Instant Certificate Verification Station</h1>
          <p>Autonomous QR Code Verification against Ethereum Blockchain &amp; MySQL</p>
        </div>

        <button
          className="back-dashboard-btn"
          onClick={() => {
            window.location.href = "/employer-dashboard";
          }}
        >
          <FaArrowLeft />
          Dashboard
        </button>
      </div>

      {/* Side-by-Side Verification Workspace */}
      <div className="verify-workspace-grid">
        {/* Left Column: Camera Feed & Controls */}
        <div className="verify-col-card camera-card">
          <div className="card-top-bar">
            <div className="card-title-group">
              <span className="live-indicator">
                <span className="live-dot" /> LIVE
              </span>
              <h3>Camera Viewport</h3>
            </div>

            {/* Camera Source Selector Tabs */}
            <div className="scanner-source-tabs compact">
              <button
                type="button"
                className={`scanner-tab-btn ${scannerType === "esp32" ? "active" : ""}`}
                onClick={() => {
                  setScannerType("esp32");
                  setScanning(false);
                }}
              >
                <FaWifi /> ESP32-CAM
              </button>

              <button
                type="button"
                className={`scanner-tab-btn ${scannerType === "webcam" ? "active" : ""}`}
                onClick={() => {
                  setScannerType("webcam");
                }}
              >
                <FaCamera /> Laptop WebCam
              </button>
            </div>
          </div>

          {/* ESP32 Hardware Camera View */}
          {scannerType === "esp32" && (
            <div className="esp32-scanner-wrapper">
              {/* Toolbar */}
              <div className="esp32-toolbar">
                <div className="esp32-ip-input-box">
                  <span className="ip-label">Camera:</span>
                  <input
                    type="text"
                    value={espIp}
                    onChange={(e) => setEspIp(e.target.value)}
                    placeholder="esp32cam.local"
                    className="esp32-ip-field"
                  />
                </div>

                <div className="esp32-btn-group">
                  <button
                    type="button"
                    className={`esp-control-btn ${flashOn ? "flash-active" : ""}`}
                    onClick={toggleFlash}
                    title="Toggle Flash LED"
                  >
                    <FaLightbulb />
                    {flashOn ? "Flash ON" : "Flash OFF"}
                  </button>

                  <button
                    type="button"
                    className="esp-control-btn"
                    onClick={() => setStreamKey(Date.now())}
                    title="Reconnect Stream"
                  >
                    <FaSyncAlt />
                    Reload
                  </button>
                </div>
              </div>

              {/* Live Video Feed */}
              <div className="esp32-video-frame">
                <img
                  key={streamKey}
                  ref={streamImgRef}
                  crossOrigin="anonymous"
                  src={espIp === "esp32cam.local" ? "/esp32-stream" : `http://${espIp}:81/stream`}
                  alt="ESP32-CAM Live Feed"
                  className="esp32-stream-img"
                  onError={(e) => {
                    if (e.target.src.includes("/esp32-stream")) {
                      e.target.src = `http://${espIp}:81/stream`;
                    } else if (e.target.src.includes(":81/stream")) {
                      e.target.src = `http://${espIp}/stream`;
                    }
                  }}
                />
                <div className="esp32-scan-target" />
                <div className="esp32-status-pill">{espStatus}</div>
              </div>

              {/* Real-time scanning footer */}
              <div className="camera-footer-banner">
                <span className="pulse-beacon" />
                <span>Hands-free auto-scan active — hold any QR code in the target box</span>
              </div>
            </div>
          )}

          {/* Laptop WebCam View */}
          {scannerType === "webcam" && (
            <div className="webcam-scanner-wrapper">
              {!scanning ? (
                <div className="webcam-start-box">
                  <p>Activate your built-in laptop camera for real-time QR scanning.</p>
                  <button
                    type="button"
                    className="verify-button"
                    onClick={() => {
                      processingRef.current = false;
                      setScanning(true);
                    }}
                    disabled={loading}
                  >
                    <FaCamera />
                    Start Laptop Camera
                  </button>
                </div>
              ) : (
                <div className="webcam-active-box">
                  <div id="qr-reader" className="webcam-viewport" />
                  <button
                    type="button"
                    className="esp-control-btn stop-camera-btn"
                    onClick={() => {
                      if (scannerRef.current && scannerRef.current.isScanning) {
                        scannerRef.current.stop().catch(console.error);
                      }
                      setScanning(false);
                    }}
                  >
                    Stop Camera
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Real-Time Verification Result */}
        <div className="verify-col-card result-col-card">
          <div className="card-top-bar">
            <h3>Verification Status</h3>
            {result && (
              <button
                type="button"
                className="clear-result-btn"
                onClick={() => {
                  setResult(null);
                  lastVerifiedCidRef.current = "";
                }}
              >
                Clear
              </button>
            )}
          </div>

          {/* Loading Indicator */}
          {loading && (
            <div className="result-standby-box loading-state">
              <FaSpinner className="spinner-icon rotating" />
              <h4>Verifying Against Blockchain...</h4>
              <p>Comparing cryptographic hash against Ethereum smart contract.</p>
            </div>
          )}

          {/* Result Card */}
          {!loading && result && (
            <div className={`verification-result-card ${result.type}`}>
              <div className="result-header-banner">
                {result.type === "verified" && <FaCheckCircle className="status-banner-icon" />}
                {result.type === "tampered" && <FaTimesCircle className="status-banner-icon" />}
                {result.type === "not-found" && <FaExclamationTriangle className="status-banner-icon" />}
                <div>
                  <h4 className="result-main-title">{result.title}</h4>
                  <p className="result-sub-msg">{result.message}</p>
                </div>
              </div>

              {result.certificate && (
                <div className="result-details-table">
                  <div className="detail-row">
                    <span className="detail-label">Student Name:</span>
                    <strong className="detail-val student-name-highlight">
                      {result.certificate.studentName || "N/A"}
                    </strong>
                  </div>

                  <div className="detail-row">
                    <span className="detail-label">Student ID:</span>
                    <strong className="detail-val">{result.certificate.studentId || "N/A"}</strong>
                  </div>

                  <div className="detail-row">
                    <span className="detail-label">Certificate ID:</span>
                    <strong className="detail-val">{result.certificate.certificateNumber || "N/A"}</strong>
                  </div>

                  <div className="detail-row">
                    <span className="detail-label">Blockchain Hash:</span>
                    <code className="detail-code">
                      {result.certificate.certificateHash || "N/A"}
                    </code>
                  </div>

                  <div className="detail-row">
                    <span className="detail-label">IPFS CID:</span>
                    <code className="detail-code">{result.certificate.ipfsCid || "N/A"}</code>
                  </div>
                </div>
              )}

              <div className="ready-next-notice">
                <span className="live-dot" /> Ready for next certificate — just show it to the camera!
              </div>
            </div>
          )}

          {/* Standby / Awaiting Scan State */}
          {!loading && !result && (
            <div className="result-standby-box awaiting-state">
              <div className="standby-icon-ring">
                <FaShieldAlt className="shield-pulse-icon" />
              </div>
              <h4>Awaiting Certificate QR Code</h4>
              <p>
                Hold a certificate's QR code in front of the camera. The verification result and
                blockchain details will appear here automatically.
              </p>
              <div className="standby-tips">
                <span>💡 Keep the phone 25–35 cm away from the camera for best focus</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default EmployerVerify;
