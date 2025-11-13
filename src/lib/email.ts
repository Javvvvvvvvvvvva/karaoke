import { Resend } from 'resend';

// Initialize Resend with API key or dummy key for build time
const resend = new Resend(process.env.RESEND_API_KEY || 'dummy_key_for_build');

interface NewReservationEmailProps {
  reservationId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  date: string;
  startTime: string;
  endTime: string;
  duration: string;
  guests: number;
  roomType: 'small' | 'large';
  notes: string | null;
}

export async function sendNewReservationNotification(props: NewReservationEmailProps) {
  const {
    reservationId,
    customerName,
    customerPhone,
    customerEmail,
    date,
    startTime,
    endTime,
    duration,
    guests,
    roomType,
    notes,
  } = props;

  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL;
  const apiKey = process.env.RESEND_API_KEY;

  if (!adminEmail) {
    console.error('ADMIN_NOTIFICATION_EMAIL is not configured');
    return { success: false, error: 'Admin email not configured' };
  }

  if (!apiKey || apiKey === 'dummy_key_for_build') {
    console.error('RESEND_API_KEY is not configured');
    return { success: false, error: 'Email API key not configured' };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: 'Korea Restaurant Karaoke <reservations@resend.dev>', // Resend의 기본 발신자
      to: [adminEmail],
      subject: `🎤 New Karaoke Reservation - ${customerName}`,
      html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body {
      font-family: Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
    }
    .header {
      background: linear-gradient(135deg, #EAB308 0%, #CA8A04 100%);
      color: white;
      padding: 30px;
      text-align: center;
      border-radius: 10px 10px 0 0;
    }
    .header h1 {
      margin: 0;
      font-size: 24px;
    }
    .content {
      background: #f9f9f9;
      padding: 30px;
      border: 1px solid #e0e0e0;
      border-top: none;
    }
    .info-section {
      background: white;
      padding: 20px;
      margin-bottom: 20px;
      border-radius: 8px;
      border-left: 4px solid #EAB308;
    }
    .info-row {
      display: flex;
      padding: 8px 0;
      border-bottom: 1px solid #f0f0f0;
    }
    .info-row:last-child {
      border-bottom: none;
    }
    .info-label {
      font-weight: bold;
      width: 140px;
      color: #555;
    }
    .info-value {
      color: #333;
      flex: 1;
    }
    .button-container {
      text-align: center;
      padding: 20px 0;
    }
    .button {
      display: inline-block;
      padding: 15px 30px;
      background: #EAB308;
      color: white;
      text-decoration: none;
      border-radius: 8px;
      font-weight: bold;
      margin: 0 10px;
    }
    .button:hover {
      background: #CA8A04;
    }
    .footer {
      text-align: center;
      padding: 20px;
      color: #777;
      font-size: 12px;
      border-radius: 0 0 10px 10px;
      background: #f9f9f9;
      border: 1px solid #e0e0e0;
      border-top: none;
    }
    .notes-section {
      background: #fff9e6;
      padding: 15px;
      border-radius: 8px;
      margin-top: 15px;
      border: 1px solid #f0e6cc;
    }
    .alert {
      background: #fee;
      border-left: 4px solid #f44;
      padding: 15px;
      margin: 20px 0;
      border-radius: 4px;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>🎤 New Karaoke Reservation</h1>
    <p style="margin: 10px 0 0 0; opacity: 0.9;">Action Required: Review & Approve</p>
  </div>
  
  <div class="content">
    <div class="alert">
      <strong>⚠️ Pending Approval</strong><br>
      This reservation is awaiting your approval. Please review and respond promptly.
    </div>

    <div class="info-section">
      <h3 style="margin-top: 0; color: #EAB308;">📅 Reservation Details</h3>
      <div class="info-row">
        <div class="info-label">Date:</div>
        <div class="info-value"><strong>${new Date(date).toLocaleDateString('en-US', { 
          weekday: 'long', 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        })}</strong></div>
      </div>
      <div class="info-row">
        <div class="info-label">Time:</div>
        <div class="info-value"><strong>${startTime} - ${endTime}</strong> (${duration})</div>
      </div>
      <div class="info-row">
        <div class="info-label">Room Type:</div>
        <div class="info-value"><strong>${roomType === 'small' ? 'Small Room' : 'Large Room'}</strong></div>
      </div>
      <div class="info-row">
        <div class="info-label">Guests:</div>
        <div class="info-value"><strong>${guests} ${guests === 1 ? 'person' : 'people'}</strong></div>
      </div>
    </div>

    <div class="info-section">
      <h3 style="margin-top: 0; color: #EAB308;">👤 Customer Information</h3>
      <div class="info-row">
        <div class="info-label">Name:</div>
        <div class="info-value"><strong>${customerName}</strong></div>
      </div>
      <div class="info-row">
        <div class="info-label">Phone:</div>
        <div class="info-value"><a href="tel:${customerPhone}">${customerPhone}</a></div>
      </div>
      <div class="info-row">
        <div class="info-label">Email:</div>
        <div class="info-value">${customerEmail ? `<a href="mailto:${customerEmail}">${customerEmail}</a>` : 'Not provided'}</div>
      </div>
    </div>

    ${notes ? `
    <div class="notes-section">
      <h3 style="margin-top: 0; color: #CA8A04;">📝 Special Requests</h3>
      <p style="margin: 0;">${notes}</p>
    </div>
    ` : ''}

    <div class="button-container">
      <a href="${process.env.NEXT_PUBLIC_APP_URL || 'https://your-admin-url.vercel.app'}/admin/dashboard" class="button">
        View in Admin Dashboard →
      </a>
    </div>

    <div style="text-align: center; color: #777; font-size: 13px; margin-top: 20px;">
      <p>Reservation ID: <code style="background: #f0f0f0; padding: 2px 6px; border-radius: 3px;">${reservationId}</code></p>
    </div>
  </div>

  <div class="footer">
    <p>This is an automated notification from Korea Restaurant Karaoke Reservation System.</p>
    <p>Please do not reply to this email. Contact the customer directly using the information above.</p>
  </div>
</body>
</html>
      `,
    });

    if (error) {
      console.error('Error sending email:', error);
      return { success: false, error };
    }

    console.log('✅ Admin notification email sent successfully:', data);
    return { success: true, data };
  } catch (error) {
    console.error('Error sending email:', error);
    return { success: false, error };
  }
}

// 고객에게 예약 확인 이메일 보내기 (선택사항)
export async function sendReservationConfirmation(props: NewReservationEmailProps) {
  const {
    customerName,
    customerEmail,
    date,
    startTime,
    endTime,
    duration,
    guests,
    roomType,
  } = props;

  if (!customerEmail) {
    console.log('Customer email not provided, skipping confirmation email');
    return { success: false, error: 'No customer email' };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: 'Korea Restaurant Karaoke <reservations@resend.dev>',
      to: [customerEmail],
      subject: `🎤 Reservation Received - Korea Restaurant Karaoke`,
      html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body {
      font-family: Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
    }
    .header {
      background: linear-gradient(135deg, #EAB308 0%, #CA8A04 100%);
      color: white;
      padding: 30px;
      text-align: center;
      border-radius: 10px 10px 0 0;
    }
    .header h1 {
      margin: 0;
      font-size: 24px;
    }
    .content {
      background: #f9f9f9;
      padding: 30px;
      border: 1px solid #e0e0e0;
      border-top: none;
      border-radius: 0 0 10px 10px;
    }
    .info-box {
      background: white;
      padding: 20px;
      margin: 20px 0;
      border-radius: 8px;
      border-left: 4px solid #EAB308;
    }
    .info-row {
      padding: 8px 0;
      border-bottom: 1px solid #f0f0f0;
    }
    .info-row:last-child {
      border-bottom: none;
    }
    .info-label {
      font-weight: bold;
      color: #555;
    }
    .pending-notice {
      background: #fff9e6;
      border: 2px solid #EAB308;
      padding: 15px;
      border-radius: 8px;
      margin: 20px 0;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>🎤 Reservation Received!</h1>
    <p style="margin: 10px 0 0 0; opacity: 0.9;">Thank you for choosing Korea Restaurant Karaoke</p>
  </div>
  
  <div class="content">
    <p>Dear <strong>${customerName}</strong>,</p>
    
    <p>We've received your karaoke room reservation request. Our team will review it shortly and send you a confirmation email once it's approved.</p>

    <div class="info-box">
      <h3 style="margin-top: 0; color: #EAB308;">📋 Your Reservation Details</h3>
      <div class="info-row">
        <span class="info-label">Date:</span><br>
        <strong>${new Date(date).toLocaleDateString('en-US', { 
          weekday: 'long', 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        })}</strong>
      </div>
      <div class="info-row">
        <span class="info-label">Time:</span><br>
        <strong>${startTime} - ${endTime}</strong> (${duration})
      </div>
      <div class="info-row">
        <span class="info-label">Room:</span><br>
        <strong>${roomType === 'small' ? 'Small Room' : 'Large Room'}</strong>
      </div>
      <div class="info-row">
        <span class="info-label">Guests:</span><br>
        <strong>${guests} ${guests === 1 ? 'person' : 'people'}</strong>
      </div>
    </div>

    <div class="pending-notice">
      <strong>⏳ Awaiting Approval</strong><br>
      <span style="color: #666;">You'll receive a confirmation email once your reservation is approved by our staff.</span>
    </div>

    <p style="margin-top: 30px;">If you have any questions or need to make changes, please contact us:</p>
    <p style="text-align: center; font-size: 18px;">
      📞 <strong>(612) 331-1260</strong>
    </p>

    <p style="text-align: center; color: #777; font-size: 13px; margin-top: 30px;">
      We look forward to hosting your karaoke party! 🎉
    </p>
  </div>
</body>
</html>
      `,
    });

    if (error) {
      console.error('Error sending customer confirmation:', error);
      return { success: false, error };
    }

    console.log('✅ Customer confirmation email sent successfully:', data);
    return { success: true, data };
  } catch (error) {
    console.error('Error sending customer confirmation:', error);
    return { success: false, error };
  }
}

