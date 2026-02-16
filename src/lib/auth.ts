import { cookies } from 'next/headers';
import { createHmac, timingSafeEqual } from 'crypto';

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123'; // 기본값, 프로덕션에서는 반드시 변경
const ADMIN_SESSION_COOKIE = 'admin_session';
const SESSION_SECRET = process.env.SESSION_SECRET || 'change-this-secret-key-in-production';

// Session duration: 24 hours
const SESSION_DURATION = 24 * 60 * 60 * 1000;

export async function verifyAdminPassword(password: string): Promise<boolean> {
  return password === ADMIN_PASSWORD;
}

// Create a signed session token with expiration time embedded
export async function createAdminSession(): Promise<string> {
  const expiresAt = Date.now() + SESSION_DURATION;
  const payload = `${expiresAt}:${crypto.randomUUID()}`;
  
  // Create HMAC signature
  const hmac = createHmac('sha256', SESSION_SECRET);
  hmac.update(payload);
  const signature = hmac.digest('hex');
  
  // Return: expiresAt:randomUUID:signature
  return `${payload}:${signature}`;
}

// Verify session token
export async function verifySessionToken(token: string): Promise<boolean> {
  try {
    const parts = token.split(':');
    if (parts.length !== 3) {
      return false;
    }
    
    const expiresAt = parseInt(parts[0], 10);
    const randomId = parts[1];
    const signature = parts[2];
    
    // Check expiration
    if (expiresAt < Date.now()) {
      return false;
    }
    
    // Verify signature
    const payload = `${expiresAt}:${randomId}`;
    const hmac = createHmac('sha256', SESSION_SECRET);
    hmac.update(payload);
    const expectedSignature = hmac.digest('hex');
    
    // Use timing-safe comparison
    if (signature.length !== expectedSignature.length) {
      return false;
    }
    
    return timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature));
  } catch (error) {
    return false;
  }
}

export async function checkAdminAuth(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const session = cookieStore.get(ADMIN_SESSION_COOKIE);
    
    if (!session?.value) {
      return false;
    }
    
    // Verify the signed token (no need for in-memory storage)
    return await verifySessionToken(session.value);
  } catch (error) {
    console.error('Error checking admin auth:', error);
    return false;
  }
}

export async function invalidateSession(sessionToken: string): Promise<void> {
  // No-op: tokens are self-contained and expire naturally
  // The token will be invalid after expiration
}

