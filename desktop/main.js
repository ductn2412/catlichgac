/* =====================================================================
   Lịch Gác Đội 3 — Electron desktop wrapper
   =====================================================================
   - Phục vụ toàn bộ web app qua scheme riêng `app://lichgac/...` để có
     origin ổn định (localStorage bền vững giữa các lần mở app).
   - Chạy hoàn toàn offline; khi có mạng vẫn đồng bộ Supabase như bản web
     (hybrid — phần fallback đăng nhập nằm trong js/backend.js + index.html).
   ===================================================================== */

const { app, BrowserWindow, Menu, shell, session, dialog, protocol } = require("electron");
const path = require("path");
const fs = require("fs");

const APP_SCHEME = "app";
const APP_HOST = "lichgac";
const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;
const IS_SMOKE = process.argv.includes("--smoke");

let mainWindow = null;

// Phải đăng ký scheme trước khi app ready (standard + secure để có origin &
// localStorage hoạt động như một website bình thường).
protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
      codeCache: true
    }
  }
]);

const WEB_ROOT = app.isPackaged
  ? path.join(process.resourcesPath, "app")
  : path.join(__dirname, "app");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".pdf": "application/pdf",
  ".wasm": "application/wasm"
};

function resolveAppPath(urlPathname) {
  let rel = decodeURIComponent(urlPathname || "/");
  if (rel === "/" || rel === "") rel = "/index.html";
  const normalized = path.normalize(rel).replace(/^([/\\])+/, "");
  const filePath = path.join(WEB_ROOT, normalized);
  const rootResolved = path.resolve(WEB_ROOT);
  const fileResolved = path.resolve(filePath);
  if (fileResolved !== rootResolved && !fileResolved.startsWith(rootResolved + path.sep)) {
    return null;
  }
  return fileResolved;
}

function registerAppProtocol() {
  protocol.handle(APP_SCHEME, async (request) => {
    try {
      const u = new URL(request.url);
      if (u.hostname !== APP_HOST) return new Response("Not found", { status: 404 });
      let filePath = resolveAppPath(u.pathname);
      if (!filePath) return new Response("Forbidden", { status: 403 });
      let stat = null;
      try { stat = fs.statSync(filePath); } catch (e) {}
      if (stat && stat.isDirectory()) filePath = path.join(filePath, "index.html");
      if (!fs.existsSync(filePath)) return new Response("Not found", { status: 404 });
      const data = await fs.promises.readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      return new Response(data, {
        status: 200,
        headers: {
          "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
          "Cache-Control": "no-cache"
        }
      });
    } catch (e) {
      return new Response("Internal error: " + (e && e.message ? e.message : e), { status: 500 });
    }
  });
}

function uniqueSavePath(dir, filename) {
  const safeName = String(filename || "download").replace(/[\\/:*?"<>|]/g, "_");
  let p = path.join(dir, safeName);
  if (!fs.existsSync(p)) return p;
  const ext = path.extname(safeName);
  const base = path.basename(safeName, ext);
  let i = 1;
  while (fs.existsSync(p)) {
    p = path.join(dir, `${base} (${i++})${ext}`);
  }
  return p;
}

// Xuất PDF / Excel dùng trình tải xuống của Chromium → lưu vào thư mục Downloads.
function setupDownloads() {
  session.defaultSession.on("will-download", (event, item) => {
    const filename = item.getFilename() || "download";
    const savePath = uniqueSavePath(app.getPath("downloads"), filename);
    item.setSavePath(savePath);
    item.once("done", (e, state) => {
      if (state !== "completed") return;
      const win = BrowserWindow.getFocusedWindow() || mainWindow;
      if (!win) return;
      dialog.showMessageBox(win, {
        type: "info",
        title: "Đã lưu tệp",
        message: `Đã lưu: ${path.basename(savePath)}`,
        detail: savePath,
        buttons: ["OK", "Mở thư mục"],
        defaultId: 0,
        noLink: true
      }).then(r => {
        if (r.response === 1) shell.showItemInFolder(savePath);
      }).catch(() => {});
    });
  });
}

function buildMenu() {
  const template = [
    {
      label: "Tệp",
      submenu: [
        { label: "Tải lại trang", accelerator: "F5", click: () => { if (mainWindow) mainWindow.webContents.reload(); } },
        { type: "separator" },
        { label: "Thoát", role: "quit" }
      ]
    },
    {
      label: "Chỉnh sửa",
      submenu: [
        { label: "Hoàn tác", role: "undo" },
        { label: "Làm lại", role: "redo" },
        { type: "separator" },
        { label: "Cắt", role: "cut" },
        { label: "Sao chép", role: "copy" },
        { label: "Dán", role: "paste" },
        { label: "Chọn tất cả", role: "selectAll" }
      ]
    },
    {
      label: "Xem",
      submenu: [
        { label: "Phóng to", role: "zoomIn" },
        { label: "Thu nhỏ", role: "zoomOut" },
        { label: "Kích thước mặc định", role: "resetZoom" },
        { type: "separator" },
        { label: "Toàn màn hình", role: "togglefullscreen" },
        ...(!app.isPackaged
          ? [{ type: "separator" }, { label: "Công cụ nhà phát triển", role: "toggleDevTools" }]
          : [])
      ]
    },
    {
      label: "Trợ giúp",
      submenu: [
        {
          label: "Thông tin",
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: "info",
              title: "Lịch Gác Đội 3",
              message: "Lịch Gác Đội 3 — bản desktop",
              detail:
                "Phiên bản " + app.getVersion() + "\n" +
                "Hoạt động offline bằng dữ liệu lưu trên máy; khi có mạng sẽ đồng bộ Supabase.\n" +
                "Dữ liệu được lưu tại: " + app.getPath("userData"),
              noLink: true
            });
          }
        }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1024,
    minHeight: 700,
    title: "Lịch Gác Đội 3",
    show: false,
    backgroundColor: "#f5f7f5",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  mainWindow.once("ready-to-show", () => {
    if (!IS_SMOKE) mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(APP_ORIGIN)) {
      event.preventDefault();
      if (/^https?:/i.test(url)) shell.openExternal(url);
    }
  });

  mainWindow.on("closed", () => { mainWindow = null; });

  runSmokeIfRequested();

  mainWindow.loadURL(`${APP_ORIGIN}/index.html`);
}

function runSmokeIfRequested() {
  if (!IS_SMOKE) return;
  mainWindow.webContents.once("did-finish-load", async () => {
    try {
      const result = await mainWindow.webContents.executeJavaScript(`(async () => {
        let lsOk = false;
        try { localStorage.setItem("__smoke", "1"); localStorage.removeItem("__smoke"); lsOk = true; } catch (e) {}
        let jsStatus = null, cssStatus = null, appJsHasMarker = false;
        try {
          const r1 = await fetch("js/app.js");
          jsStatus = r1.status;
          const txt = await r1.text();
          appJsHasMarker = txt.includes("function openEditorModal") && txt.includes("function renderMainView");
          const r2 = await fetch("css/style.css");
          cssStatus = r2.status;
        } catch (e) {}
        return {
          origin: location.origin,
          title: document.title,
          hasLoginForm: !!document.getElementById("cmd-login-form"),
          localStorageOk: lsOk,
          backendEnabled: typeof backendEnabled === "function" ? backendEnabled() : null,
          offlineHelper: typeof isBackendNetworkError === "function",
          jsStatus,
          cssStatus,
          appJsHasMarker
        };
      })()`);
      console.log("SMOKE_RESULT " + JSON.stringify(result));
    } catch (e) {
      console.error("SMOKE_ERROR", e);
    }
    app.quit();
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    registerAppProtocol();
    setupDownloads();
    buildMenu();
    createWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
