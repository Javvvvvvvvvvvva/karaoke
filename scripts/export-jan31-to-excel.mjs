#!/usr/bin/env node
/**
 * 2026-01-31 예약 현황 → Excel(CSV) 파일로 내보내기
 * Excel에서 바로 열 수 있는 CSV 형식 (UTF-8 BOM)
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync, existsSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');

function loadEnv() {
  const envPath = join(rootDir, '.env.local');
  if (existsSync(envPath)) {
    const content = readFileSync(envPath, 'utf8');
    content.split('\n').forEach((line) => {
      const match = line.match(/^([^#=]+)=(.*)$/);
      if (match) {
        const key = match[1].trim();
        let val = match[2].trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        process.env[key] = val;
      }
    });
  }
}

loadEnv();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error('❌ .env.local에 NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY가 필요합니다.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey);

const date = '2026-01-31';
const dayStart = `${date}T00:00:00-06:00`;
const dayEnd = `${date}T23:59:59-06:00`;
const dayStartUtc = new Date(dayStart).toISOString();
const dayEndUtc = new Date(dayEnd).toISOString();

async function fetchReservations() {
  const { data: reservations, error } = await supabase
    .from('reservations')
    .select(`
      id,
      name,
      phone,
      email,
      dob,
      notes,
      start_time,
      end_time,
      status,
      source,
      guests,
      requested_room_type,
      created_at,
      rooms(id, name, type)
    `)
    .gte('start_time', dayStartUtc)
    .lt('start_time', dayEndUtc)
    .order('start_time', { ascending: true });

  if (error) {
    console.error('❌ 조회 실패:', error.message);
    process.exit(1);
  }

  return reservations || [];
}

function formatChicagoTime(utcStr) {
  const d = new Date(utcStr);
  return d.toLocaleString('en-US', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function escapeCsv(val) {
  if (val == null || val === '') return '';
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

async function main() {
  const reservations = await fetchReservations();

  const headers = [
    '번호',
    '이름',
    '전화',
    '이메일',
    '생년월일',
    '인원',
    '희망룸',
    '배정룸',
    '시작시간',
    '종료시간',
    '상태',
    '신청경로',
    '메모',
    '예약ID',
  ];

  const rows = reservations.map((r, i) => {
    const room = Array.isArray(r.rooms) ? r.rooms[0] : r.rooms;
    return [
      i + 1,
      r.name,
      r.phone,
      r.email || '',
      r.dob || '',
      r.guests,
      r.requested_room_type || '',
      room?.name || '',
      formatChicagoTime(r.start_time),
      formatChicagoTime(r.end_time),
      r.status,
      r.source,
      (r.notes || '').replace(/\n/g, ' '),
      r.id,
    ];
  });

  const csvLines = [
    headers.map(escapeCsv).join(','),
    ...rows.map((row) => row.map(escapeCsv).join(',')),
  ];
  const csv = csvLines.join('\n');

  // UTF-8 BOM for Excel
  const bom = '\uFEFF';
  const outputPath = join(rootDir, '2026-01-31-예약현황.csv');
  writeFileSync(outputPath, bom + csv, 'utf8');

  console.log(`\n✅ 저장 완료: ${outputPath}`);
  console.log(`   총 ${reservations.length}건\n`);
}

main();
