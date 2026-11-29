"use strict";

(() => {
  const key = "so-cong-theme";
  const systemTheme = matchMedia("(prefers-color-scheme: dark)");
  const root = document.documentElement;
  const browserColor = document.querySelector('meta[name="theme-color"]');
  let preferredTheme;

  try {
    const stored = localStorage.getItem(key);
    if (stored === "light" || stored === "dark") preferredTheme = stored;
  } catch {
    // The toggle still works until the page is closed.
  }

  function renderTheme() {
    const theme = preferredTheme ?? (systemTheme.matches ? "dark" : "light");
    const dark = theme === "dark";
    root.dataset.theme = theme;
    browserColor.content = dark ? "#111b30" : "#172c4b";

    const toggle = document.getElementById("themeToggle");
    if (toggle) {
      toggle.setAttribute("aria-pressed", String(dark));
      toggle.replaceChildren();
      const icon = document.createElement("span");
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = dark ? "☀" : "☾";
      toggle.append(icon, dark ? " Sáng" : " Tối");
    }
  }

  renderTheme();
  document.addEventListener("DOMContentLoaded", () => {
    renderTheme();
    document.getElementById("themeToggle").addEventListener("click", () => {
      preferredTheme = root.dataset.theme === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(key, preferredTheme);
      } catch {
        // Apply the choice even when storage is blocked.
      }
      renderTheme();
    });
  });
  systemTheme.addEventListener("change", renderTheme);
})();

document.addEventListener("DOMContentLoaded", () => {
  const key = "so-cong-logo";
  const logo = document.getElementById("brandImage");
  const input = document.getElementById("logoFile");
  const status = document.getElementById("logoStatus");
  const allowedImage = /^data:image\/(jpeg|png|webp);base64,/i;

  function showLogo(source) {
    if (!allowedImage.test(source)) return;
    logo.src = source;
    logo.hidden = false;
    logo.previousElementSibling.hidden = true;
  }

  try {
    showLogo(localStorage.getItem(key) ?? "");
  } catch {
    // The existing logo remains visible.
  }

  input.addEventListener("change", async () => {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
      status.textContent = "Chọn ảnh JPG, PNG hoặc WebP tối đa 2 MB.";
      return;
    }
    try {
      const source = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const image = new Image();
      image.src = source;
      await image.decode();
      localStorage.setItem(key, source);
      showLogo(source);
      status.textContent = "Đã lưu logo trên thiết bị này.";
    } catch {
      status.textContent = "Không lưu được logo. Hãy thử ảnh khác hoặc kiểm tra bộ nhớ trình duyệt.";
    }
  });
});
