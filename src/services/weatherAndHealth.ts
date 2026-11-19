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

export interface ParsedHealthSync {
  sleepHours?: number;
  sleepQuality?: 'ดีมาก' | 'ดี' | 'ปานกลาง' | 'พักผ่อนน้อย';
  steps?: number;
  sourceLabel: string;
}

export async function parseHealthExportFile(file: File): Promise<ParsedHealthSync> {
  const text = await file.text();
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.json')) {
    const json = JSON.parse(text);
    const sleepHours =
      typeof json.sleepHours === 'number'
        ? json.sleepHours
        : typeof json.sleepMinutes === 'number'
        ? Number((json.sleepMinutes / 60).toFixed(1))
        : undefined;
    const steps = typeof json.steps === 'number' ? json.steps : undefined;
    const quality: ParsedHealthSync['sleepQuality'] =
      sleepHours !== undefined
        ? sleepHours >= 7.5
          ? 'ดีมาก'
          : sleepHours >= 6.5
          ? 'ดี'
          : sleepHours >= 5.5
          ? 'ปานกลาง'
          : 'พักผ่อนน้อย'
        : undefined;

    return {
      sleepHours,
      sleepQuality: quality,
      steps,
      sourceLabel: `ไฟล์สุขภาพ (${file.name})`,
    };
  }

  // Parse CSV or Apple Health XML snippet
  const stepMatch = text.match(/StepCount[^>]*value="(\d+(?:\.\d+)?)"/i) || text.match(/steps?\s*[,;:]\s*(\d+)/i);
  const sleepMatch = text.match(/sleep(?:Hours|Duration)?\s*[,;:]\s*(\d+(?:\.\d+)?)/i);

  const steps = stepMatch ? Math.round(Number(stepMatch[1])) : undefined;
  const sleepHours = sleepMatch ? Number(Number(sleepMatch[1]).toFixed(1)) : undefined;

  return {
    sleepHours,
    sleepQuality:
      sleepHours !== undefined
        ? sleepHours >= 7.5
          ? 'ดีมาก'
          : sleepHours >= 6.5
          ? 'ดี'
          : 'ปานกลาง'
        : undefined,
    steps,
    sourceLabel: `อุปกรณ์สุขภาพ (${file.name})`,
  };
}
