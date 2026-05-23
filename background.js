// --- SECURITY-EYE VPN v48.0: CORE BACKGROUND & PROXY ROTATOR ---

let isVpnActive = false;

// BỘ HEADERS GIẢ LẬP TRÌNH DUYỆT BẢO MẬT CAO
const STEALTH_RULES = [
  {
    id: 1,
    priority: 1,
    action: {
      type: "modifyHeaders",
      requestHeaders: [
        { "header": "X-Forwarded-For", "operation": "remove" },
        { "header": "X-Real-IP", "operation": "remove" },
        { "header": "Client-IP", "operation": "remove" },
        { "header": "True-Client-IP", "operation": "remove" },
        { "header": "X-Originating-IP", "operation": "remove" },
        { "header": "X-Remote-IP", "operation": "remove" },
        { "header": "sec-ch-ua", "operation": "set", "value": "\"Chromium\";v=\"124\", \"Microsoft Edge\";v=\"124\", \"Not-A.Brand\";v=\"99\"" },
        { "header": "sec-ch-ua-mobile", "operation": "set", "value": "?0" },
        { "header": "sec-ch-ua-platform", "operation": "set", "value": "\"Windows\"" },
        { "header": "User-Agent", "operation": "set", "value": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36" }
      ]
    },
    condition: { "urlFilter": "*", "resourceTypes": ["main_frame", "sub_frame"] }
  }
];

// HÀM KHÔI PHỤC VÀ ÁP DỤNG CẤU HÌNH PROXY (CHỐNG MẤT TRẠNG THÁI MV3)
async function applyVpnState() {
  chrome.storage.local.get(['vpn_enabled', 'proxy_mode', 'proxy_list', 'rotate_interval', 'current_proxy_index'], async (res) => {
    const enabled = res.vpn_enabled || false;
    isVpnActive = enabled;

    if (!enabled) {
      // 1. Tắt proxy
      chrome.proxy.settings.clear({ scope: 'regular' });
      // 2. Tắt Stealth Headers
      updateStealthRules(false);
      // 3. Mở lại WebRTC bình thường
      chrome.privacy.network.webRTCIPHandlingPolicy.clear({ scope: 'regular' });
      // 4. Xóa báo động xoay proxy
      chrome.alarms.clear("rotate_proxy_alarm");
      return;
    }

    // NẾU VPN ĐANG BẬT
    updateStealthRules(true);
    // Bật khóa rò rỉ WebRTC (Ép đi qua Proxy, chặn IP gốc)
    chrome.privacy.network.webRTCIPHandlingPolicy.set({
      value: 'disable_non_proxied_udp',
      scope: 'regular'
    });

    const mode = res.proxy_mode || 'tor';
    
    if (mode === 'tor') {
      // Chế độ Tor Browser mặc định
      setProxyScheme("socks5", "127.0.0.1", 9150);
      chrome.alarms.clear("rotate_proxy_alarm");
    } else {
      // Chế độ Danh sách xoay vòng
      const proxies = parseProxyList(res.proxy_list);
      if (proxies.length === 0) {
        // Fallback về Tor nếu danh sách trống
        setProxyScheme("socks5", "127.0.0.1", 9150);
        return;
      }

      let index = res.current_proxy_index || 0;
      if (index >= proxies.length) index = 0;

      const activeProxy = proxies[index];
      setProxyScheme(activeProxy.scheme, activeProxy.host, activeProxy.port);

      // Cài đặt Alarm xoay proxy
      const intervalMins = parseFloat(res.rotate_interval || "10");
      chrome.alarms.get("rotate_proxy_alarm", (alarm) => {
        if (!alarm) {
          chrome.alarms.create("rotate_proxy_alarm", { periodInMinutes: intervalMins });
          const nextTime = Date.now() + intervalMins * 60 * 1000;
          chrome.storage.local.set({ next_rotation_time: nextTime, current_proxy_index: index });
        }
      });
    }
  });
}

// Cấu hình Proxy hệ thống Chrome
function setProxyScheme(scheme, host, port) {
  chrome.proxy.settings.set({
    value: {
      mode: "fixed_servers",
      rules: {
        singleProxy: {
          scheme: scheme,
          host: host,
          port: parseInt(port, 10)
        }
      }
    },
    scope: 'regular'
  }, () => {
    // Hoàn thành set proxy
  });
}

// Cập nhật Dynamic Rules của declarativeNetRequest
async function updateStealthRules(enabled) {
  try {
    const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: existingRules.map(r => r.id),
      addRules: enabled ? STEALTH_RULES : []
    });
  } catch (e) {}
}

// Parse danh sách proxy từ Textarea người dùng nhập
function parseProxyList(listStr) {
  if (!listStr) return [];
  return listStr
    .split('\n')
    .map(line => parseProxyString(line))
    .filter(p => p !== null);
}

// Hàm phân tích 1 dòng proxy
function parseProxyString(proxyStr) {
  if (!proxyStr) return null;
  proxyStr = proxyStr.trim();
  if (proxyStr.length === 0) return null;

  let scheme = "socks5";
  let host = "";
  let port = 80;

  if (proxyStr.includes("://")) {
    const parts = proxyStr.split("://");
    scheme = parts[0].toLowerCase();
    proxyStr = parts[1];
  }

  const hostPortParts = proxyStr.split(":");
  host = hostPortParts[0];
  if (hostPortParts.length > 1) {
    port = parseInt(hostPortParts[1], 10) || 80;
  }

  if (scheme === "socks" || scheme === "socks5") scheme = "socks5";
  if (scheme === "socks4") scheme = "socks4";
  if (scheme !== "socks5" && scheme !== "socks4" && scheme !== "http" && scheme !== "https") {
    scheme = "socks5";
  }

  return { scheme, host, port };
}

// HÀM XOAY VÒNG SANG PROXY TIẾP THEO
function rotateProxy() {
  chrome.storage.local.get(['vpn_enabled', 'proxy_mode', 'proxy_list', 'rotate_interval', 'current_proxy_index'], (res) => {
    const enabled = res.vpn_enabled || false;
    const mode = res.proxy_mode || 'tor';

    if (!enabled || mode !== 'rotating') return;

    const proxies = parseProxyList(res.proxy_list);
    if (proxies.length === 0) return;

    let nextIndex = (res.current_proxy_index || 0) + 1;
    if (nextIndex >= proxies.length) nextIndex = 0;

    const nextProxy = proxies[nextIndex];
    setProxyScheme(nextProxy.scheme, nextProxy.host, nextProxy.port);

    const intervalMins = parseFloat(res.rotate_interval || "10");
    const nextTime = Date.now() + intervalMins * 60 * 1000;

    chrome.storage.local.set({ 
      current_proxy_index: nextIndex,
      next_rotation_time: nextTime
    }, () => {
      // Thông báo cho sidepanel cập nhật IP và bộ đếm
      chrome.runtime.sendMessage({ type: "PROXY_ROTATED" }, () => {
        if (chrome.runtime.lastError) {} // Bọc lỗi nếu panel đóng
      });
    });
  });
}

// LẮNG NGHE ALARMS XOAY VÒNG PROXY
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "rotate_proxy_alarm") {
    rotateProxy();
  }
});

// LẮNG NGHE TIN NHẮN TỪ PANEL
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "TOGGLE_VPN") {
    chrome.storage.local.get(['vpn_enabled'], (res) => {
      const enabled = res.vpn_enabled || false;
      isVpnActive = enabled;
      
      // Nếu bật VPN, đặt lại thời gian xoay proxy từ đầu
      if (enabled) {
        chrome.alarms.clear("rotate_proxy_alarm", () => {
          applyVpnState().then(() => {
            sendResponse({ status: "OK" });
          });
        });
      } else {
        applyVpnState().then(() => {
          sendResponse({ status: "OK" });
        });
      }
    });
    return true;
  }
  
  if (msg.type === "UPDATE_PROXY_CONFIG") {
    // Làm mới cài đặt proxy mà không ngắt kết nối hoàn toàn
    chrome.alarms.clear("rotate_proxy_alarm", () => {
      applyVpnState().then(() => {
        sendResponse({ status: "OK" });
      });
    });
    return true;
  }
  
  return true;
});

// KHÔI PHỤC KHI KHỞI ĐỘNG TRÌNH DUYỆT HOẶC EXTENSION UPDATE/WAKEUP (MV3)
chrome.runtime.onStartup.addListener(applyVpnState);
chrome.runtime.onInstalled.addListener(applyVpnState);

// Khởi chạy ngay lập tức khi service worker được nạp vào bộ nhớ
applyVpnState();
