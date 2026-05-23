// --- SECURITY-EYE VPN v48.0: TRUST-SCORE ENGINE (SAFE & PROTECTED) ---

(function() {
  if (window.securityEyeLoaded) return;
  window.securityEyeLoaded = true;

  const currentDomain = window.location.hostname.toLowerCase();
  
  function reportTrust(score, detail) {
    chrome.runtime.sendMessage({
      type: "FINDING",
      data: { category: "Trust Scan", score, detail }
    });
  }

  function performTrustScoreScan() {
    let score = 50; // Điểm xuất phát trung bình
    let details = [];
    const text = document.body ? document.body.innerText.toLowerCase() : "";
    const html = document.documentElement ? document.documentElement.innerHTML.toLowerCase() : "";

    // 1. KIỂM TRA HTTPS (AN TOÀN MÃ HÓA)
    if (window.location.protocol === "https:") {
      score += 20;
    } else {
      score -= 30;
      details.push("Kết nối không mã hóa (HTTP).");
    }

    // 2. KIỂM TRA DANH SÁCH ĐEN (BLACKLIST ĐÍCH DANH)
    const blackList = ["gazxena.com", "giftcodefpl", "garenas.vn", "nhanqualienquan"];
    if (blackList.some(d => currentDomain === d || currentDomain.endsWith("." + d))) {
      reportTrust(0, `🚨 NGUY HIỂM TUYỆT ĐỐI: Trang này nằm trong danh sách đen chuyên lừa đảo độc hại. THOÁT NGAY!`);
      return;
    }

    // 3. KIỂM TRA CÁC NỀN TẢNG TIN CẬY TOÀN CẦU (ĐÃ VÁ LỖI SUFFIX HIJACKING)
    const trustedPlatforms = [
      "tiktok.com", "facebook.com", "youtube.com", "google.com", 
      "google.com.vn", "microsoft.com", "github.com", "twitter.com", "x.com"
    ];
    // Sửa lỗi: Đảm bảo kiểm tra đúng chính xác tên miền hoặc subdomain của nó (ví dụ: fakefacebook.com sẽ bị chặn)
    if (trustedPlatforms.some(d => currentDomain === d || currentDomain.endsWith("." + d))) {
      reportTrust(100, `🛡️ AN TOÀN TUYỆT ĐỐI: Nền tảng tin cậy toàn cầu đã được xác thực.`);
      return;
    }

    // 4. KIỂM TRA GIẢ MẠO THƯƠNG HIỆU (ĐÃ VÁ LỖI REGEX BYPASS)
    const protectionList = [
      // Sửa lỗi: Chỉ chấp nhận chính xác *.garena.vn hoặc *.garena.com chứ không chấp nhận fakegarena.com
      { brands: ["liên quân", "garena", "arena of valor"], official: /(^|\.)garena\.(vn|com)$/ },
      { brands: ["shopee"], official: /(^|\.)shopee\.vn$/ },
      { brands: ["vietcombank"], official: /(^|\.)vietcombank\.com\.vn$/ }
    ];

    for (let item of protectionList) {
      const hasBrand = item.brands.some(b => text.includes(b) || html.includes(b));
      if (hasBrand) {
        const isOfficial = item.official.test(currentDomain);
        if (!isOfficial) {
          score = 5; // Đánh tụt điểm xuống mức nguy hiểm cực độ
          reportTrust(score, `🚨 CẢNH BÁO GIẢ MẠO: Trang web lạ đang sử dụng trái phép thương hiệu chính thức của ${item.brands[0].toUpperCase()}.`);
          return;
        } else {
          score = 100;
          reportTrust(score, `🛡️ CHÍNH CHỦ: Trang web chính thức của ${item.brands[0].toUpperCase()}.`);
          return;
        }
      }
    }

    // 5. CÁC DẤU HIỆU LỪA ĐẢO QUA TỪ KHÓA
    if (text.includes("nhận quà") || text.includes("giftcode") || text.includes("nhận code")) {
      score -= 20;
      details.push("Chứa từ khóa phân phát quà tặng/giftcode khả nghi.");
    }
    
    // Tên miền quá nhiều cấp (Ví dụ: login.garena.com.vn.domain-la.xyz)
    if (currentDomain.split('.').length > 3) {
      score -= 15;
      details.push("Tên miền phụ có nhiều cấp đáng nghi.");
    }

    score = Math.max(0, Math.min(100, score)); // Giới hạn điểm số từ 0 - 100
    
    let summary = score > 80 ? "Trang web có độ tin cậy cao." : 
                 (score > 40 ? "Trang web bình thường, hãy cẩn trọng." : "Trang web có dấu hiệu lừa đảo!");
    
    reportTrust(score, `📊 ĐÁNH GIÁ: ${summary} ${details.join(' ')}`);
  }

  // Lắng nghe lệnh quét thủ công từ sidepanel
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "MANUAL_SCAN") performTrustScoreScan();
  });

  // Tự động quét sau 1 giây kể từ khi trang web được tải xong
  setTimeout(performTrustScoreScan, 1000);
})();
