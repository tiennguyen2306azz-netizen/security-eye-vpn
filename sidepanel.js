// --- SECURITY-EYE VPN v48.0: SILENCE & STABILITY & DYNAMIC ROTATION ---

let isVpnEnabled = false;
let countdownInterval = null;

// HÀM CẬP NHẬT GIAO DIỆN BẬT/TẮT VPN
function updateVpnUI(enabled) {
  try {
    const btn = document.getElementById('btn-vpn-toggle');
    const status = document.getElementById('ip-text');
    if (btn) {
      btn.innerText = enabled ? "DISCONNECT SECURE TUNNEL" : "CONNECT TO SECURE TUNNEL";
      if (enabled) {
        btn.classList.add("btn-danger");
      } else {
        btn.classList.remove("btn-danger");
      }
    }
  } catch (e) {}
}

// HÀM LẤY VÀ HIỂN THỊ IP CÔNG CỘNG KÈM QUỐC GIA (Xác thực VPN hoạt động)
async function updateCurrentIP() {
  const ipTextEl = document.getElementById('ip-text');
  const ipFlagEl = document.querySelector('.ip-flag');
  if (!ipTextEl) return;
  
  if (!isVpnEnabled) {
    ipTextEl.innerText = "Chưa kết nối VPN";
    ipTextEl.style.color = "#718096";
    if (ipFlagEl) ipFlagEl.innerText = "🛡️";
    return;
  }

  ipTextEl.innerText = "Đang kiểm tra bảo mật...";
  ipTextEl.style.color = "#00f2ff";
  if (ipFlagEl) ipFlagEl.innerText = "🔍";

  try {
    // Truy vấn dịch vụ định vị IP nhanh và chi tiết
    const response = await fetch('https://ipapi.co/json/', { cache: 'no-store' });
    if (!response.ok) throw new Error();
    const data = await response.json();
    
    if (data.ip) {
      const countryName = data.country_name || "Unknown";
      const countryCode = data.country_code ? getFlagEmoji(data.country_code) : "🌐";
      ipTextEl.innerText = `${data.ip} (${data.city || 'Unknown'}, ${data.country || 'N/A'})`;
      ipTextEl.style.color = "#00f59b"; // Màu xanh an toàn
      if (ipFlagEl) ipFlagEl.innerText = countryCode;
    } else {
      throw new Error();
    }
  } catch (e) {
    // Phương án dự phòng nếu ipapi.co giới hạn/lỗi
    try {
      const backupRes = await fetch('https://api.ipify.org?format=json', { cache: 'no-store' });
      if (!backupRes.ok) throw new Error();
      const backupData = await backupRes.json();
      ipTextEl.innerText = `${backupData.ip} (VPN Active - Location Private)`;
      ipTextEl.style.color = "#00f59b";
      if (ipFlagEl) ipFlagEl.innerText = "🌐";
    } catch (err) {
      ipTextEl.innerText = "Lỗi kết nối SOCKS5/Tor (Ngoại tuyến)";
      ipTextEl.style.color = "#ff3e3e"; // Màu đỏ cảnh báo
      if (ipFlagEl) ipFlagEl.innerText = "⚠️";
    }
  }
}

// Helper đổi mã quốc gia 2 ký tự thành Emoji Flag tương ứng
function getFlagEmoji(countryCode) {
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map(char =>  127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

// BỘ HẸN GIỜ ĐẾM NGƯỢC XOAY PROXY THEO BỘ NHỚ LOCAL STORAGE
function startCountdownTimer() {
  if (countdownInterval) clearInterval(countdownInterval);
  
  const timerContainer = document.getElementById('proxy-timer-container');
  const timerCountdown = document.getElementById('lbl-timer-countdown');
  
  chrome.storage.local.get(['vpn_enabled', 'proxy_mode', 'next_rotation_time'], (res) => {
    const enabled = res.vpn_enabled || false;
    const mode = res.proxy_mode || 'tor';
    
    if (!enabled || mode !== 'rotating') {
      if (timerContainer) timerContainer.style.display = 'none';
      return;
    }
    
    if (timerContainer) timerContainer.style.display = 'flex';
    
    countdownInterval = setInterval(() => {
      chrome.storage.local.get(['next_rotation_time'], (data) => {
        const nextTime = data.next_rotation_time || 0;
        const now = Date.now();
        const diff = nextTime - now;
        
        if (diff <= 0) {
          if (timerCountdown) timerCountdown.innerText = "00:00 - Đang xoay...";
          return;
        }
        
        const totalSecs = Math.floor(diff / 1000);
        const mins = Math.floor(totalSecs / 60);
        const secs = totalSecs % 60;
        
        const strMins = mins.toString().padStart(2, '0');
        const strSecs = secs.toString().padStart(2, '0');
        
        if (timerCountdown) timerCountdown.innerText = `${strMins}:${strSecs}`;
      });
    }, 1000);
  });
}

function stopCountdownTimer() {
  if (countdownInterval) clearInterval(countdownInterval);
  const timerContainer = document.getElementById('proxy-timer-container');
  if (timerContainer) timerContainer.style.display = 'none';
}

// HÀM CẬP NHẬT KẾT QUẢ ĐỘ TIN CẬY TRANG WEB
function updateTrustUI(data) {
  try {
    const percentageText = document.getElementById('trust-percentage');
    const meterBar = document.getElementById('trust-meter-bar');
    const verdict = document.getElementById('trust-verdict');
    const reason = document.getElementById('trust-reason');
    const badge = document.getElementById('trust-badge');

    if (document.getElementById('trust-loading-box')) document.getElementById('trust-loading-box').style.display = 'none';
    if (document.getElementById('trust-result-box')) document.getElementById('trust-result-box').style.display = 'block';

    const score = data.score || 0;
    const isDangerous = score < 50;

    if (badge) badge.innerText = isDangerous ? '🚨' : '🛡️';
    if (percentageText) {
      percentageText.innerText = isDangerous ? `${100 - score}% DANGER` : `${score}% SAFE`;
      percentageText.style.color = isDangerous ? '#ff3e3e' : '#00f2ff';
    }
    if (meterBar) {
      meterBar.style.width = `${score}%`;
      meterBar.style.background = isDangerous ? 'linear-gradient(90deg, #f00, #ff3e3e)' : 'linear-gradient(90deg, #0f8, #00f2ff)';
    }
    if (verdict) {
      verdict.innerText = isDangerous ? 'CẢNH BÁO NGUY HIỂM' : 'XÁC MINH AN TOÀN';
      verdict.style.color = isDangerous ? '#ff3e3e' : '#00f2ff';
    }
    if (reason) reason.innerText = data.detail;
  } catch (e) {}
}

// QUÉT DẤU HIỆU LỪA ĐẢO TRANG WEB HIỆN TẠI
async function startIdentification() {
  try {
    const tabs = await chrome.tabs.query({active: true, currentWindow: true});
    const activeTab = tabs[0];
    if (!activeTab || !activeTab.id || !activeTab.url) return;

    const restrictedProtocols = ["chrome:", "edge:", "about:", "chrome-extension:", "https://chrome.google.com", "https://microsoftedge.microsoft.com"];
    if (restrictedProtocols.some(p => activeTab.url.startsWith(p))) {
      updateTrustUI({ score: 100, detail: "Đây là trang quản trị an toàn của trình duyệt." });
      return;
    }

    chrome.tabs.sendMessage(activeTab.id, { type: "MANUAL_SCAN" }, (res) => {
      const lastErr = chrome.runtime.lastError;
      if (lastErr) {
        chrome.scripting.executeScript({
          target: { tabId: activeTab.id },
          files: ['content.js']
        }).then(() => {
          setTimeout(() => {
            chrome.tabs.sendMessage(activeTab.id, { type: "MANUAL_SCAN" }, () => {
              if (chrome.runtime.lastError) {}
            });
          }, 150);
        }).catch(err => {
          updateTrustUI({ score: 50, detail: "Không thể quét trang này do giới hạn bảo mật Sandbox." });
        });
      }
    });
  } catch (e) {}
}

// KHỞI CHẠY KHI TÀI LIỆU DOM SẴN SÀNG
document.addEventListener('DOMContentLoaded', () => {
  const modeSelect = document.getElementById('proxy-mode');
  const rotGroup = document.getElementById('rotating-config-group');
  const proxyListArea = document.getElementById('proxy-list');
  const intervalSelect = document.getElementById('rotate-interval');
  const vpnBtn = document.getElementById('btn-vpn-toggle');
  
  // 1. Phục hồi cấu hình cũ đã lưu trong chrome.storage
  chrome.storage.local.get(['vpn_enabled', 'proxy_mode', 'proxy_list', 'rotate_interval'], (res) => {
    isVpnEnabled = res.vpn_enabled || false;
    updateVpnUI(isVpnEnabled);
    
    const mode = res.proxy_mode || 'tor';
    if (modeSelect) modeSelect.value = mode;
    if (rotGroup) rotGroup.style.display = (mode === 'rotating') ? 'block' : 'none';
    
    if (proxyListArea) proxyListArea.value = res.proxy_list || "";
    if (intervalSelect) intervalSelect.value = res.rotate_interval || "10";
    
    // Kiểm tra IP hiện tại
    updateCurrentIP();
    
    // Chạy đếm ngược nếu chế độ rotating đang kích hoạt
    if (isVpnEnabled && mode === 'rotating') {
      startCountdownTimer();
    }
  });

  // 2. Lắng nghe thay đổi chế độ proxy (Tor <-> Rotating)
  if (modeSelect) {
    modeSelect.onchange = () => {
      const val = modeSelect.value;
      if (rotGroup) rotGroup.style.display = (val === 'rotating') ? 'block' : 'none';
      
      chrome.storage.local.set({ proxy_mode: val });
      
      // Nếu đang bật VPN mà đổi chế độ, buộc cấu hình lại ngầm
      if (isVpnEnabled) {
        triggerVpnUpdate();
      }
    };
  }

  // 3. Lắng nghe thay đổi danh sách Proxy & Interval
  if (proxyListArea) {
    proxyListArea.oninput = () => {
      chrome.storage.local.set({ proxy_list: proxyListArea.value });
    };
  }
  
  if (intervalSelect) {
    intervalSelect.onchange = () => {
      chrome.storage.local.set({ rotate_interval: intervalSelect.value });
      if (isVpnEnabled && modeSelect.value === 'rotating') {
        triggerVpnUpdate();
      }
    };
  }

  // HÀM TRIGGER CẬP NHẬT TRẠNG THÁI VPN NGẦM KHÔNG TẮT ĐI BẬT LẠI
  function triggerVpnUpdate() {
    chrome.runtime.sendMessage({ type: "UPDATE_PROXY_CONFIG" }, () => {
      if (chrome.runtime.lastError) {}
      setTimeout(updateCurrentIP, 1000);
      startCountdownTimer();
    });
  }

  // 4. Kích hoạt kết nối VPN / Tor
  if (vpnBtn) {
    vpnBtn.onclick = () => {
      isVpnEnabled = !isVpnEnabled;
      
      chrome.storage.local.set({ vpn_enabled: isVpnEnabled }, () => {
        chrome.runtime.sendMessage({ 
          type: "TOGGLE_VPN", 
          enabled: isVpnEnabled 
        }, () => {
          if (chrome.runtime.lastError) {}
          
          updateVpnUI(isVpnEnabled);
          
          if (isVpnEnabled) {
            setTimeout(updateCurrentIP, 1000);
            if (modeSelect.value === 'rotating') {
              startCountdownTimer();
            }
          } else {
            updateCurrentIP();
            stopCountdownTimer();
          }
        });
      });
    };
  }

  // 5. Nút quét an toàn website
  const scanBtn = document.getElementById('btn-verify-trust');
  if (scanBtn) {
    scanBtn.onclick = () => {
      if (document.getElementById('trust-loading-box')) document.getElementById('trust-loading-box').style.display = 'block';
      if (document.getElementById('trust-result-box')) document.getElementById('trust-result-box').style.display = 'none';
      startIdentification();
    };
  }
});

// LẮNG NGHE THÔNG BÁO TỪ BACKGROUND WORKER
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "FINDING") {
    updateTrustUI(msg.data);
  } else if (msg.type === "PROXY_ROTATED") {
    // Được kích hoạt khi background xoay proxy thành công
    updateCurrentIP();
    startCountdownTimer();
  }
});
