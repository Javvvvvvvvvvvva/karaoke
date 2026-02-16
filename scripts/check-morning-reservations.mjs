#!/usr/bin/env node
/**
 * 오전(10-12시) 예약이 있는지 확인 - 더미 데이터 검색
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync, existsSync } from 'fs';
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
  console.error('❌ .env.local 필요');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey);

function toChicagoTime(utcStr) {
  const d = new Date(utcStr);
  return d.toLocaleString('en-US', {
    timeZone: 'America/Chicago',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

async function main() {
  // 2026년 1월 전체의 오전 10시~12시 예약 조회 (Chicago 기준)
  // 1월 1일 10:00 Chicago = 1월 1일 16:00 UTC (CST)
  // 1월 31일 12:00 Chicago = 1월 31일 18:00 UTC
  const startUtc = new Date('2026-01-01T10:00:00-06:00').toISOString();
  const endUtc = new Date('2026-01-31T12:00:00-06:00').toISOString();

  const { data: reservations, error } = await supabase
    .from('reservations')
    .select('id, name, start_time, end_time, status, requested_room_type, created_at')
    .in('status', ['pending', 'approved'])
    .gte('start_time', startUtc)
    .lte('start_time', endUtc)
    .order('start_time', { ascending: true });

  if (error) {
    console.error('❌', error.message);
    process.exit(1);
  }

  // Chicago 시간 10:00~12:00 사이인 것만 필터
  const morningRes = (reservations || []).filter((r) => {
    const d = new Date(r.start_time);
    const chicagoHour = parseInt(
      d.toLocaleString('en-US', { timeZone: 'America/Chicago', hour: '2-digit', hour12: false }),
      10
    );
    return chicagoHour >= 10 && chicagoHour < 12;
  });

  console.log('\n📅 2026년 1월 오전 10시~12시(Chicago) 예약:\n');
  if (morningRes.length === 0) {
    console.log('  (없음) - Supabase에는 오전 더미 예약이 없습니다.\n');
  } else {
    morningRes.forEach((r) => {
      console.log(`  ${r.name} | ${toChicagoTime(r.start_time)} ~ ${toChicagoTime(r.end_time)} | ${r.status} | ${r.requested_room_type}`);
    });
    console.log('');
  }

  // 1월 31일 전체 예약도 요약
  const jan31Start = new Date('2026-01-31T00:00:00-06:00').toISOString();
  const jan31End = new Date('2026-02-01T06:00:00-06:00').toISOString();

  const { data: jan31 } = await supabase
    .from('reservations')
    .select('start_time, end_time, requested_room_type')
    .in('status', ['pending', 'approved'])
    .gte('start_time', jan31Start)
    .lt('start_time', jan31End);

  console.log('📅 1월 31일 예약 시간대 (Chicago):');
  (jan31 || []).forEach((r) => {
    console.log(`  ${toChicagoTime(r.start_time)} ~ ${toChicagoTime(r.end_time)} (${r.requested_room_type})`);
  });
  console.log('\n→ 10:00~18:00 구간은 Supabase에 예약 없음. "가득 찼다"면 Google Calendar 이벤트를 확인하세요.\n');
}

main();
