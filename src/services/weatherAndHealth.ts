import type { WeatherSnapshot } from '../types/journal';

function mapWmoCodeToThai(code: number): string {
  if (code === 0) return 'ท้องฟ้าแจ่มใส';
  if (code <= 3) return 'มีเมฆบางส่วน';
  if (code === 45 || code === 48) return 'มีหมอก';
  if (code >= 51 && code <= 57) return 'ฝนปรอยๆ';
  if (code >= 61 && code <= 67) return 'ฝนตก';
  if (code >= 71 && code <= 77) return 'หิมะตก';
  if (code >= 80 && code <= 82) return 'ฝนฟ้าคะนองเป็นแห่งๆ';
  if (code >= 95) return 'พายุฝนฟ้าคะนอง';
  return 'อากาศเปลี่ยนแปลง';
}

function getBrowserCoords(): Promise<{ lat: number; lon: number; label: string }> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve({ lat: 13.7563, lon: 100.5018, label: 'กรุงเทพมหานคร' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          label: 'ตำแหน่งปัจจุบันของคุณ',
        });
      },
      () => {
        resolve({ lat: 13.7563, lon: 100.5018, label: 'กรุงเทพมหานคร' });
      },
      { timeout: 3500 }
    );
  });
}

export async function fetchLiveWeather(): Promise<WeatherSnapshot> {
  const coords = await getBrowserCoords();
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat.toFixed(
    4
  )}&longitude=${coords.lon.toFixed(
    4
  )}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('ไม่สามารถดึงข้อมูลอากาศได้ในขณะนี้');
  }
  const data = await res.json();
  const current = data.current;

  return {
    temperatureC: Math.round(current.temperature_2m),
    conditionTh: mapWmoCodeToThai(Number(current.weather_code)),
    humidityPercent: Math.round(current.relative_humidity_2m),
    windKmh: Math.round(current.wind_speed_10m),
    locationLabel: coords.label,
    fetchedAt: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
  };
}

/**
 * Plays a gentle two-note chime via Web Audio API and vibrates the phone (when supported).
 * Works reliably inside Android WebView APKs even when browser Notification API is blocked.
 */
export function playGentleAlertChime(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([120, 60, 120]);
    }
  } catch {
    // ignore vibration permission errors
  }

  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.14, now + startOffset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    playTone(587.33, 0, 0.22); // D5
    playTone(880, 0.14, 0.34); // A5
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 800);
  } catch {
    // ignore audio autoplay restrictions
  }
}

export interface ParsedHealthSync {
  sleepHours?: number;
  sleepQuality?: 'ดีมาก' | 'ดี' | 'ปานกลาง' | 'พักผ่อนน้อย';
  steps?: number;
  heartRateBpm?: number;
  bloodPressure?: string;
  sourceLabel: string;
}

function deriveSleepQuality(
  sleepHours?: number
): ParsedHealthSync['sleepQuality'] | undefined {
  if (sleepHours === undefined) return undefined;
  if (sleepHours >= 7.5) return 'ดีมาก';
  if (sleepHours >= 6.5) return 'ดี';
  if (sleepHours >= 5.5) return 'ปานกลาง';
  return 'พักผ่อนน้อย';
}

export async function parseHealthExportFile(file: File): Promise<ParsedHealthSync> {
  const text = await file.text();
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.json')) {
    const json = JSON.parse(text);
    const sleepHours =
      typeof json.sleepHours === 'number'
        ? Number(json.sleepHours.toFixed(1))
        : typeof json.sleep_hours === 'number'
        ? Number(json.sleep_hours.toFixed(1))
        : typeof json.sleepMinutes === 'number'
        ? Number((json.sleepMinutes / 60).toFixed(1))
        : typeof json.sleep_duration_min === 'number'
        ? Number((json.sleep_duration_min / 60).toFixed(1))
        : undefined;
    const steps =
      typeof json.steps === 'number'
        ? Math.round(json.steps)
        : typeof json.stepCount === 'number'
        ? Math.round(json.stepCount)
        : undefined;
    const heartRateBpm =
      typeof json.heartRate === 'number'
        ? Math.round(json.heartRate)
        : typeof json.heartRateBpm === 'number'
        ? Math.round(json.heartRateBpm)
        : undefined;
    const bloodPressure =
      typeof json.bloodPressure === 'string'
        ? json.bloodPressure
        : typeof json.systolic === 'number' && typeof json.diastolic === 'number'
        ? `${json.systolic}/${json.diastolic} mmHg`
        : undefined;

    return {
      sleepHours,
      sleepQuality: deriveSleepQuality(sleepHours),
      steps,
      heartRateBpm,
      bloodPressure,
      sourceLabel: `ไฟล์สุขภาพ (${file.name})`,
    };
  }

  // Parse CSV, Apple Health XML, Samsung Health CSV, Google Fit / Health Connect CSV or TXT
  const stepMatch =
    text.match(/StepCount[^>]*value="(\d+(?:\.\d+)?)"/i) ||
    text.match(/(?:steps?|step_count|ก้าว)\s*[,;:\t=]\s*(\d+(?:\.\d+)?)/i);
  const sleepHourMatch =
    text.match(/(?:sleep(?:Hours|Duration|_hours)?|การนอน)\s*[,;:\t=]\s*(\d+(?:\.\d+)?)/i);
  const sleepMinMatch =
    text.match(/(?:sleepMinutes|sleep_duration_min|asleep_min)\s*[,;:\t=]\s*(\d+(?:\.\d+)?)/i);
  const hrMatch =
    text.match(/HeartRate[^>]*value="(\d+(?:\.\d+)?)"/i) ||
    text.match(/(?:heart_?rate|bpm|ชีพจร)\s*[,;:\t=]\s*(\d+(?:\.\d+)?)/i);
  const bpMatch = text.match(/(\d{2,3})\s*\/\s*(\d{2,3})\s*(?:mmhg)?/i);

  const steps = stepMatch ? Math.round(Number(stepMatch[1])) : undefined;
  const rawSleep = sleepHourMatch
    ? Number(sleepHourMatch[1])
    : sleepMinMatch
    ? Number(sleepMinMatch[1]) / 60
    : undefined;
  const sleepHours =
    rawSleep !== undefined && Number.isFinite(rawSleep)
      ? Number((rawSleep > 24 ? rawSleep / 60 : rawSleep).toFixed(1))
      : undefined;
  const heartRateBpm = hrMatch ? Math.round(Number(hrMatch[1])) : undefined;
  const bloodPressure = bpMatch ? `${bpMatch[1]}/${bpMatch[2]} mmHg` : undefined;

  return {
    sleepHours,
    sleepQuality: deriveSleepQuality(sleepHours),
    steps,
    heartRateBpm,
    bloodPressure,
    sourceLabel: `อุปกรณ์สุขภาพ (${file.name})`,
  };
}

/**
 * Connects directly to a standard BLE Heart Rate / Fitness wearable (GATT 0x180D)
 * when running in a Web Bluetooth-capable browser (e.g. Chrome on Android/Desktop).
 */
export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

export async function connectBluetoothHeartRate(): Promise<{
  deviceName: string;
  heartRateBpm: number;
}> {
  const nav = navigator as Navigator & {
    bluetooth?: {
      requestDevice: (options: { filters: { services: (string | number)[] }[] }) => Promise<any>;
    };
  };
  if (!nav.bluetooth) {
    throw new Error(
      'แอป APK แบบ WebView หรือเบราว์เซอร์นี้ไม่รองรับการเชื่อมต่อ Bluetooth โดยตรง — กรุณากรอกค่าการนอน/จำนวนก้าว/ความดันด้านล่าง หรือนำเข้าไฟล์จาก Health Connect / Samsung Health / Apple Health ค่ะ'
    );
  }

  const device = await nav.bluetooth.requestDevice({
    filters: [{ services: ['heart_rate'] }],
  });
  const server = await device.gatt.connect();
  const service = await server.getPrimaryService('heart_rate');
  const characteristic = await service.getCharacteristic('heart_rate_measurement');

  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      try {
        device.gatt.disconnect();
      } catch {
        // ignore
      }
      reject(new Error('เชื่อมต่ออุปกรณ์ได้แล้ว แต่ไม่ได้รับสัญญาณชีพจรภายใน 12 วินาที'));
    }, 12000);

    const onValue = (event: any) => {
      window.clearTimeout(timer);
      const value: DataView = event.target.value;
      const flags = value.getUint8(0);
      const is16Bit = flags & 0x01;
      const bpm = is16Bit ? value.getUint16(1, true) : value.getUint8(1);
      characteristic.removeEventListener('characteristicvaluechanged', onValue);
      try {
        device.gatt.disconnect();
      } catch {
        // ignore
      }
      resolve({
        deviceName: device.name || 'Smartwatch / Fitness Band',
        heartRateBpm: bpm,
      });
    };

    characteristic.addEventListener('characteristicvaluechanged', onValue);
    characteristic.startNotifications().catch((err: unknown) => {
      window.clearTimeout(timer);
      reject(err);
    });
  });
}
