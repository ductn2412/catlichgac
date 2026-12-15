# Lịch Gác Đội 3 — Bản Desktop (Electron)

Đóng gói web app `../lich-gac-project` thành ứng dụng Windows chạy **offline (hybrid)**:
- Không có mạng: vẫn đăng nhập bằng tài khoản đã lưu trên máy, vẫn cắt lịch, xuất PDF/Excel, in ấn.
- Có mạng: vẫn đồng bộ Supabase như bản web; thay đổi lúc offline sẽ đẩy lên cloud khi lưu/có mạng.

## Chạy thử (dev)

Yêu cầu Node.js (đã test với Node 24).

```powershell
cd desktop
npm install
npm start          # tự đồng bộ mã web rồi mở app
npm run smoke      # chạy kiểm tra nhanh không mở cửa sổ (in SMOKE_RESULT)
```

## Đóng gói `.exe`

```powershell
cd desktop
npm run dist              # bản portable 1 file .exe (~106 MB)
npm run dist:installer    # bộ cài NSIS (setup .exe)
```

Kết quả nằm trong `desktop/dist/`:
- `Lich-Gac-Doi-3-1.0.0-x64.exe` — bản portable, copy ra đâu chạy đó, không cần cài.
- Bản installer (nếu chạy `dist:installer`): `Lich-Gac-Doi-3-1.0.0-x64-setup.exe`.

Mỗi lần sửa code web ở `../lich-gac-project`, chạy lại `npm run sync-web` (hoặc `npm start` / `npm run dist` tự động đồng bộ).

## Dữ liệu & offline

| Mục | Cách hoạt động |
|---|---|
| Origin | `app://lichgac/...` (scheme riêng, cố định) → `localStorage` bền vững giữa các lần mở app |
| Nơi lưu dữ liệu | `%APPDATA%\Lich Gac Doi 3\Local Storage` (thư mục `userData` của Electron) |
| Đăng nhập offline | Khi mất mạng, xác thực bằng tài khoản đã cache trong `localStorage` (`S.accounts`, `S.personnelAccounts`) |
| Đồng bộ cloud | Khi có mạng, `backendBootAndSync` / `backendQueueSave` hoạt động như bản web (Supabase) |
| Xuất PDF / Excel | Lưu vào thư mục `Downloads` của Windows, có hộp thoại "Mở thư mục" |
| In lịch | Mở hộp thoại in của Windows |
| Menu | Tệp / Chỉnh sửa / Xem / Trợ giúp (F5 tải lại, Ctrl +/- zoom, F11 toàn màn hình) |

## Lưu ý

- **Máy mới chưa từng online**: chỉ có tài khoản Chỉ huy mặc định và dữ liệu mẫu. Hãy mở mạng lần đầu để tải dữ liệu cloud, hoặc dùng chức năng sao lưu/khôi phục JSON.
- **Dữ liệu offline chỉ nằm trên máy đó**; nhiều máy dùng chung cần có mạng để đồng bộ qua Supabase.
- File `.exe` chưa ký số nên Windows SmartScreen có thể cảnh báo lần đầu: bấm **More info → Run anyway**.
- Nên sao lưu định kỳ bằng tính năng xuất JSON trong ứng dụng (nếu có) hoặc sao chép thư mục `%APPDATA%\Lich Gac Doi 3`.

## Cấu trúc

```
desktop/
├─ main.js              # Electron main: scheme app://, cửa sổ, menu, tải xuống
├─ package.json         # scripts + cấu hình electron-builder
├─ scripts/sync-web.js  # copy html/css/js/vendor từ ../lich-gac-project → app/
├─ app/                 # (tự sinh, không commit) mã web đã đồng bộ
└─ dist/                # (tự sinh, không commit) file .exe đầu ra
```
