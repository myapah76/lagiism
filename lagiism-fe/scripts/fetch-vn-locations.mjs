import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = path.resolve(__dirname, '../public/data/vn-locations.json');
const API_URL = 'https://provinces.open-api.vn/api/v2/?depth=3';
const FALLBACK_V2_DEPTH2_URL = 'https://provinces.open-api.vn/api/v2/?depth=2';

function stripVietnameseDiacritics(input) {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  return res.json();
}

async function main() {
  console.log(`Fetching Vietnam administrative divisions from ${API_URL}...`);
  let provinces;
  try {
    provinces = await fetchJson(API_URL);
  } catch (err) {
    console.warn(`depth=3 failed (${err.message}), trying ${FALLBACK_V2_DEPTH2_URL}...`);
    provinces = await fetchJson(FALLBACK_V2_DEPTH2_URL);
  }

  if (!Array.isArray(provinces) || provinces.length === 0) {
    throw new Error('Unexpected API response: expected non-empty array of provinces.');
  }

  const entries = [];

  for (const province of provinces) {
    const pCode = Number(province.code);
    const pName = String(province.name || '').trim();

    if (Array.isArray(province.districts) && province.districts.length > 0) {
      // 3-level structure: Province -> District -> Ward
      for (const district of province.districts) {
        const dCode = Number(district.code);
        const dName = String(district.name || '').trim();
        if (Array.isArray(district.wards) && district.wards.length > 0) {
          for (const ward of district.wards) {
            const wCode = Number(ward.code);
            const wName = String(ward.name || '').trim();
            const label = `${wName}, ${dName}, ${pName}`;
            entries.push({
              label,
              search: stripVietnameseDiacritics(label),
              pCode,
              dCode,
              wCode,
            });
          }
        } else {
          const label = `${dName}, ${pName}`;
          entries.push({
            label,
            search: stripVietnameseDiacritics(label),
            pCode,
            dCode,
            wCode: 0,
          });
        }
      }
    } else if (Array.isArray(province.wards) && province.wards.length > 0) {
      // Vietnam v2 2-level structure: Province -> Ward
      for (const ward of province.wards) {
        const wCode = Number(ward.code);
        const wName = String(ward.name || '').trim();
        const label = `${wName}, ${pName}`;
        entries.push({
          label,
          search: stripVietnameseDiacritics(label),
          pCode,
          dCode: 0,
          wCode,
        });
      }
    } else {
      entries.push({
        label: pName,
        search: stripVietnameseDiacritics(pName),
        pCode,
        dCode: 0,
        wCode: 0,
      });
    }
  }

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(entries), 'utf8');
  const sizeKb = (fs.statSync(OUTPUT_PATH).size / 1024).toFixed(1);
  console.log(`Saved ${entries.length} locations (${sizeKb} KB) to ${OUTPUT_PATH}`);
  console.log('Sample entry:', JSON.stringify(entries[0]));
}

main().catch((err) => {
  console.error('Failed to generate Vietnam locations:', err);
  process.exit(1);
});
