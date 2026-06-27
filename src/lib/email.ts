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
      from: 'Shin\'s Karaoke <reservations@resend.dev>',
      to: [adminEmail],
      subject: `New Reservation - ${customerName}`,
      html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; background-color: #f4f0e6; font-family: -apple-system, 'Segoe UI', sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f0e6; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background-color: #faf7ee; border: 1px solid #cec7b8; max-width: 600px;">
          <!-- Red accent bar -->
          <tr>
            <td style="background-color: #b43a2c; height: 4px;"></td>
          </tr>

          <!-- Header -->
          <tr>
            <td style="padding: 32px 40px 24px 40px; border-bottom: 1px solid #cec7b8;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <div style="display: inline-block; width: 42px; height: 42px; background-color: #b43a2c; text-align: center; line-height: 42px; vertical-align: middle;">
                      <span style="font-family: 'Noto Serif KR', Georgia, serif; font-size: 22px; color: #f4f0e6;">신</span>
                    </div>
                    <span style="font-family: 'Bodoni Moda', Georgia, serif; font-size: 18px; color: #1c1a17; margin-left: 12px; vertical-align: middle;">Shin's Karaoke</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Title -->
          <tr>
            <td style="padding: 32px 40px;">
              <h1 style="font-family: 'Bodoni Moda', Georgia, serif; font-weight: 500; font-style: italic; font-size: 28px; color: #1c1a17; margin: 0 0 8px 0;">
                New Reservation
              </h1>
              <p style="font-family: -apple-system, sans-serif; font-size: 14px; color: #5a544b; margin: 0;">
                Action Required: Review & Approve
              </p>
            </td>
          </tr>

          <!-- Alert -->
          <tr>
            <td style="padding: 0 40px 24px 40px;">
              <div style="background-color: #ece6d7; border-left: 3px solid #b43a2c; padding: 16px 20px;">
                <p style="font-family: -apple-system, sans-serif; font-size: 14px; color: #1c1a17; margin: 0;">
                  <strong>Pending Approval</strong><br>
                  <span style="color: #5a544b;">This reservation is awaiting your approval. Please review and respond promptly.</span>
                </p>
              </div>
            </td>
          </tr>

          <!-- Reservation Details -->
          <tr>
            <td style="padding: 0 40px 24px 40px;">
              <h3 style="font-family: 'Bodoni Moda', Georgia, serif; font-style: italic; font-size: 20px; color: #b43a2c; margin: 0 0 16px 0;">
                Reservation Details
              </h3>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding: 12px 0; border-bottom: 1px solid #cec7b8;">
                    <span style="font-family: -apple-system, sans-serif; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #9b948a;">Date</span><br>
                    <span style="font-family: 'Bodoni Moda', Georgia, serif; font-size: 18px; color: #1c1a17;">${new Date(date).toLocaleDateString('en-US', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 12px 0; border-bottom: 1px solid #cec7b8;">
                    <span style="font-family: -apple-system, sans-serif; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #9b948a;">Time</span><br>
                    <span style="font-family: 'Bodoni Moda', Georgia, serif; font-size: 18px; color: #1c1a17;">${startTime} - ${endTime}</span>
                    <span style="font-family: -apple-system, sans-serif; font-size: 14px; color: #5a544b;"> (${duration})</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 12px 0; border-bottom: 1px solid #cec7b8;">
                    <span style="font-family: -apple-system, sans-serif; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #9b948a;">Room Type</span><br>
                    <span style="font-family: 'Bodoni Moda', Georgia, serif; font-size: 18px; color: #1c1a17;">${roomType === 'small' ? 'Small Room' : 'Large Room'}</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 12px 0; border-bottom: 1px solid #cec7b8;">
                    <span style="font-family: -apple-system, sans-serif; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #9b948a;">Guests</span><br>
                    <span style="font-family: 'Bodoni Moda', Georgia, serif; font-size: 18px; color: #1c1a17;">${guests} ${guests === 1 ? 'person' : 'people'}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Customer Information -->
          <tr>
            <td style="padding: 0 40px 24px 40px;">
              <h3 style="font-family: 'Bodoni Moda', Georgia, serif; font-style: italic; font-size: 20px; color: #b43a2c; margin: 0 0 16px 0;">
                Customer Information
              </h3>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding: 12px 0; border-bottom: 1px solid #cec7b8;">
                    <span style="font-family: -apple-system, sans-serif; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #9b948a;">Name</span><br>
                    <span style="font-family: 'Bodoni Moda', Georgia, serif; font-size: 18px; color: #1c1a17;">${customerName}</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 12px 0; border-bottom: 1px solid #cec7b8;">
                    <span style="font-family: -apple-system, sans-serif; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #9b948a;">Phone</span><br>
                    <a href="tel:${customerPhone}" style="font-family: 'Bodoni Moda', Georgia, serif; font-size: 18px; color: #1c1a17; text-decoration: none;">${customerPhone}</a>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 12px 0; border-bottom: 1px solid #cec7b8;">
                    <span style="font-family: -apple-system, sans-serif; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #9b948a;">Email</span><br>
                    ${customerEmail
                      ? `<a href="mailto:${customerEmail}" style="font-family: 'Bodoni Moda', Georgia, serif; font-size: 18px; color: #1c1a17; text-decoration: none;">${customerEmail}</a>`
                      : `<span style="font-family: -apple-system, sans-serif; font-size: 14px; color: #9b948a;">Not provided</span>`
                    }
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${notes ? `
          <!-- Notes -->
          <tr>
            <td style="padding: 0 40px 24px 40px;">
              <h3 style="font-family: 'Bodoni Moda', Georgia, serif; font-style: italic; font-size: 20px; color: #b43a2c; margin: 0 0 16px 0;">
                Special Requests
              </h3>
              <div style="background-color: #ece6d7; padding: 16px 20px; border: 1px solid #cec7b8;">
                <p style="font-family: -apple-system, sans-serif; font-size: 14px; color: #5a544b; margin: 0; line-height: 1.6;">${notes}</p>
              </div>
            </td>
          </tr>
          ` : ''}

          <!-- Button -->
          <tr>
            <td style="padding: 16px 40px 32px 40px; text-align: center;">
              <a href="https://karaoke-admin-dashboard.vercel.app/" style="display: inline-block; background-color: #1c1a17; color: #f4f0e6; padding: 16px 32px; font-family: 'Bodoni Moda', Georgia, serif; font-style: italic; font-size: 16px; text-decoration: none;">
                View in Admin Dashboard →
              </a>
            </td>
          </tr>

          <!-- Reservation ID -->
          <tr>
            <td style="padding: 0 40px 24px 40px; text-align: center;">
              <p style="font-family: -apple-system, sans-serif; font-size: 12px; color: #9b948a; margin: 0;">
                Reservation ID: <code style="background-color: #ece6d7; padding: 2px 8px; font-family: monospace;">${reservationId}</code>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 24px 40px; border-top: 1px solid #cec7b8; text-align: center;">
              <p style="font-family: -apple-system, sans-serif; font-size: 12px; color: #9b948a; margin: 0; line-height: 1.6;">
                This is an automated notification from Shin's Karaoke Reservation System.<br>
                Please do not reply to this email. Contact the customer directly using the information above.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
      `,
    });

    if (error) {
      console.error('Error sending email:', error);
      return { success: false, error };
    }

    console.log('Admin notification email sent successfully:', data);
    return { success: true, data };
  } catch (error) {
    console.error('Error sending email:', error);
    return { success: false, error };
  }
}

// Customer confirmation email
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
      from: 'Shin\'s Karaoke <reservations@resend.dev>',
      to: [customerEmail],
      subject: `Reservation Received - Shin's Karaoke`,
      html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; background-color: #f4f0e6; font-family: -apple-system, 'Segoe UI', sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f0e6; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background-color: #faf7ee; border: 1px solid #cec7b8; max-width: 600px;">
          <!-- Red accent bar -->
          <tr>
            <td style="background-color: #b43a2c; height: 4px;"></td>
          </tr>

          <!-- Header -->
          <tr>
            <td style="padding: 32px 40px 24px 40px; border-bottom: 1px solid #cec7b8;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <div style="display: inline-block; width: 42px; height: 42px; background-color: #b43a2c; text-align: center; line-height: 42px; vertical-align: middle;">
                      <span style="font-family: 'Noto Serif KR', Georgia, serif; font-size: 22px; color: #f4f0e6;">신</span>
                    </div>
                    <span style="font-family: 'Bodoni Moda', Georgia, serif; font-size: 18px; color: #1c1a17; margin-left: 12px; vertical-align: middle;">Shin's Karaoke</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Title -->
          <tr>
            <td style="padding: 32px 40px;">
              <h1 style="font-family: 'Bodoni Moda', Georgia, serif; font-weight: 500; font-style: italic; font-size: 28px; color: #1c1a17; margin: 0 0 8px 0;">
                Reservation Received
              </h1>
              <p style="font-family: -apple-system, sans-serif; font-size: 14px; color: #5a544b; margin: 0;">
                Thank you for choosing Shin's Karaoke
              </p>
            </td>
          </tr>

          <!-- Greeting -->
          <tr>
            <td style="padding: 0 40px 24px 40px;">
              <p style="font-family: -apple-system, sans-serif; font-size: 14px; color: #5a544b; line-height: 1.6; margin: 0;">
                Dear <strong style="color: #1c1a17;">${customerName}</strong>,<br><br>
                We've received your karaoke room reservation request. Our team will review it shortly and send you a confirmation email once it's approved.
              </p>
            </td>
          </tr>

          <!-- Reservation Details -->
          <tr>
            <td style="padding: 0 40px 24px 40px;">
              <h3 style="font-family: 'Bodoni Moda', Georgia, serif; font-style: italic; font-size: 20px; color: #b43a2c; margin: 0 0 16px 0;">
                Your Reservation Details
              </h3>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding: 12px 0; border-bottom: 1px solid #cec7b8;">
                    <span style="font-family: -apple-system, sans-serif; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #9b948a;">Date</span><br>
                    <span style="font-family: 'Bodoni Moda', Georgia, serif; font-size: 18px; color: #1c1a17;">${new Date(date).toLocaleDateString('en-US', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 12px 0; border-bottom: 1px solid #cec7b8;">
                    <span style="font-family: -apple-system, sans-serif; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #9b948a;">Time</span><br>
                    <span style="font-family: 'Bodoni Moda', Georgia, serif; font-size: 18px; color: #1c1a17;">${startTime} - ${endTime}</span>
                    <span style="font-family: -apple-system, sans-serif; font-size: 14px; color: #5a544b;"> (${duration})</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 12px 0; border-bottom: 1px solid #cec7b8;">
                    <span style="font-family: -apple-system, sans-serif; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #9b948a;">Room</span><br>
                    <span style="font-family: 'Bodoni Moda', Georgia, serif; font-size: 18px; color: #1c1a17;">${roomType === 'small' ? 'Small Room' : 'Large Room'}</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 12px 0; border-bottom: 1px solid #cec7b8;">
                    <span style="font-family: -apple-system, sans-serif; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #9b948a;">Guests</span><br>
                    <span style="font-family: 'Bodoni Moda', Georgia, serif; font-size: 18px; color: #1c1a17;">${guests} ${guests === 1 ? 'person' : 'people'}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Pending Notice -->
          <tr>
            <td style="padding: 0 40px 24px 40px;">
              <div style="background-color: #ece6d7; border: 1px solid #cec7b8; padding: 20px; text-align: center;">
                <p style="font-family: 'Bodoni Moda', Georgia, serif; font-style: italic; font-size: 18px; color: #b43a2c; margin: 0 0 8px 0;">
                  Awaiting Approval
                </p>
                <p style="font-family: -apple-system, sans-serif; font-size: 14px; color: #5a544b; margin: 0;">
                  You'll receive a confirmation email once your reservation is approved by our staff.
                </p>
              </div>
            </td>
          </tr>

          <!-- Contact -->
          <tr>
            <td style="padding: 0 40px 32px 40px; text-align: center;">
              <p style="font-family: -apple-system, sans-serif; font-size: 14px; color: #5a544b; margin: 0 0 12px 0;">
                If you have any questions or need to make changes, please contact us:
              </p>
              <p style="font-family: 'Bodoni Moda', Georgia, serif; font-size: 24px; color: #1c1a17; margin: 0;">
                (612) 331-1260
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 24px 40px; border-top: 1px solid #cec7b8; text-align: center;">
              <p style="font-family: -apple-system, sans-serif; font-size: 14px; color: #5a544b; margin: 0;">
                We look forward to hosting your karaoke party!
              </p>
              <p style="font-family: -apple-system, sans-serif; font-size: 12px; color: #9b948a; margin: 16px 0 0 0;">
                Shin's Karaoke · Minneapolis, MN
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
      `,
    });

    if (error) {
      console.error('Error sending customer confirmation:', error);
      return { success: false, error };
    }

    console.log('Customer confirmation email sent successfully:', data);
    return { success: true, data };
  } catch (error) {
    console.error('Error sending customer confirmation:', error);
    return { success: false, error };
  }
}
