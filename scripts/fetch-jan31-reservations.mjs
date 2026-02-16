#!/usr/bin/env node
/**
 * 2026-01-31 예약 손님 정보 조회 스크립트
 * Supabase에서 오늘 날짜(Chicago 시간 기준) 예약 데이터를 가져옵니다.
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');

// .env.local 로드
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

// Chicago 시간 기준 2026-01-31 날짜 범위 (UTC)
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

async function main() {
  console.log('\n📅 2026년 1월 31일 예약 손님 정보 (Chicago 시간 기준)\n');
  console.log('─'.repeat(80));

  const reservations = await fetchReservations();

  if (reservations.length === 0) {
    console.log('\n해당 날짜에 예약이 없습니다.\n');
    return;
  }

  reservations.forEach((r, i) => {
    const room = Array.isArray(r.rooms) ? r.rooms[0] : r.rooms;
    console.log(`\n[${i + 1}] ${r.name}`);
    console.log(`    전화: ${r.phone}`);
    console.log(`    이메일: ${r.email || '-'}`);
    console.log(`    생년월일: ${r.dob || '-'}`);
    console.log(`    인원: ${r.guests}명`);
    console.log(`    희망 룸: ${r.requested_room_type || '-'}`);
    console.log(`    배정 룸: ${room?.name || '-'}`);
    console.log(`    시간: ${formatChicagoTime(r.start_time)} ~ ${formatChicagoTime(r.end_time)}`);
    console.log(`    상태: ${r.status}`);
    console.log(`    신청 경로: ${r.source}`);
    if (r.notes) console.log(`    메모: ${r.notes}`);
    console.log(`    예약 ID: ${r.id}`);
  });

  console.log('\n' + '─'.repeat(80));
  console.log(`\n총 ${reservations.length}건\n`);
}

main();
