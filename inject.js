(function() {
  // --- GHOST PROTOCOL v39.0: BALANCED INJECTION ---
  try {
    // Chỉ giữ lại những thứ cơ bản để bảo vệ sự riêng tư mà không làm hỏng trang web
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
    
    // Không can thiệp quá sâu vào Canvas hay Resolution để tránh bị các AI phát hiện là đang dùng tool
    console.log("🛡️ Security-Eye: Chế độ Cân bằng đã kích hoạt.");
  } catch (e) {}
})();
