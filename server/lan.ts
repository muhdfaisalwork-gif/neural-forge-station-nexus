import os from 'node:os';
import QRCode from 'qrcode';

const VIRTUAL_NAME_RE = /vethernet|wsl|docker|vmware|virtualbox|vbox|hyper-v|loopback|tunnel|teredo|hamachi|tailscale|br-/i;

function isPrivateIpv4(addr: string): boolean {
  const parts = addr.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return false;
  if (parts[0] === 10) return true;
  if (parts[0] === 192 && parts[1] === 168) return true;
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  return false;
}

export function getLanAddresses(): string[] {
  const nets = os.networkInterfaces();
  const preferred: string[] = [];
  const fallback: string[] = [];

  for (const [name, entries] of Object.entries(nets)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family !== 'IPv4' || info.internal) continue;
      if (!isPrivateIpv4(info.address)) continue;
      if (VIRTUAL_NAME_RE.test(name)) {
        fallback.push(info.address);
      } else {
        preferred.push(info.address);
      }
    }
  }

  const unique = [...new Set([...preferred, ...fallback])];
  return unique;
}

export function getLanUrls(protocol: 'http' | 'https', port: number): string[] {
  const ips = getLanAddresses();
  if (ips.length === 0) return [`${protocol}://127.0.0.1:${port}`];
  return ips.map((ip) => `${protocol}://${ip}:${port}`);
}

export async function generateQrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    margin: 1,
    width: 240,
    color: {
      dark: '#10141B',
      light: '#EAE4D7',
    },
    errorCorrectionLevel: 'M',
  });
}

export async function generateQrTerminal(url: string): Promise<string> {
  return QRCode.toString(url, { type: 'terminal', small: true });
}
