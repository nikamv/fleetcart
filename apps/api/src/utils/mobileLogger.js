import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOG_DIR = path.resolve(__dirname, '../../../../logs');
const LOG_FILE = path.join(LOG_DIR, 'mobile-app.log');
const MAX_BYTES = 2 * 1024 * 1024; // 2 MB cap

export function getMobileLogPath() {
  return LOG_FILE;
}

export function writeMobileLog(source, level, event, details = {}) {
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > MAX_BYTES) {
      const prev = path.join(LOG_DIR, 'mobile-app.prev.log');
      if (fs.existsSync(prev)) fs.unlinkSync(prev);
      fs.renameSync(LOG_FILE, prev);
    }
    const line = `[${new Date().toISOString()}] [${String(source).toUpperCase()}] [${String(level).toUpperCase()}] ${event} | ${JSON.stringify(details)}\n`;
    fs.appendFileSync(LOG_FILE, line, 'utf8');
  } catch {
    // never crash request flow due to logging
  }
}
