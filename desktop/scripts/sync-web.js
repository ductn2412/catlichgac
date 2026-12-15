// Đồng bộ mã nguồn web (../lich-gac-project) vào desktop/app trước khi chạy/đóng gói.
const fs = require("fs");
const path = require("path");

const SRC = path.resolve(__dirname, "..", "..", "lich-gac-project");
const DEST = path.resolve(__dirname, "..", "app");

const ITEMS = [
  "index.html",
  "dashboard.html",
  "quan-ly-lich.html",
  "lich-gac.html",
  "quan-ly-tai-khoan.html",
  "so-truc.html",
  "tim-kiem.html",
  "cham-cong.html",
  "css",
  "js",
  "vendor"
];

function main() {
  if (!fs.existsSync(SRC)) {
    console.error("Không tìm thấy thư mục web:", SRC);
    process.exit(1);
  }
  fs.rmSync(DEST, { recursive: true, force: true });
  fs.mkdirSync(DEST, { recursive: true });
  let copied = 0;
  for (const item of ITEMS) {
    const from = path.join(SRC, item);
    if (!fs.existsSync(from)) {
      console.warn("Bỏ qua (không tồn tại):", item);
      continue;
    }
    const to = path.join(DEST, item);
    const stat = fs.statSync(from);
    if (stat.isDirectory()) {
      fs.cpSync(from, to, { recursive: true });
    } else {
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(from, to);
    }
    copied++;
  }
  console.log(`Đã đồng bộ ${copied}/${ITEMS.length} mục web → ${DEST}`);
}

main();
