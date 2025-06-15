
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.0';

const BREVO_API_KEY = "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";
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const supabase = createClient(supabaseUrl, supabaseKey);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface TicketEmailRequest {
  bookingId: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { bookingId }: TicketEmailRequest = await req.json();
    console.log("Processing e-ticket email for:", bookingId);

    if (!BREVO_API_KEY) {
      console.error("BREVO_API_KEY is not configured");
      throw new Error("Email service not configured");
    }

    // Fetch booking details with related data
    const { data: booking, error } = await supabase
      .from("bookings")
      .select(`
        *,
        showtimes:showtime_id (
          show_date,
          show_time,
          movies:movie_id (
            title
          ),
          theaters:theater_id (
            name,
            location
          )
        ),
        profiles:user_id (
          email,
          full_name
        )
      `)
      .eq("id", bookingId)
      .single();

    if (error || !booking) {
      console.error("Error fetching booking:", error);
      throw new Error("Booking not found");
    }

    console.log("Booking data for e-ticket:", booking);

    const customerEmail = booking.profiles.email;
    const customerName = booking.profiles.full_name || booking.profiles.email;
    const seats = Array.isArray(booking.seats) ? booking.seats : JSON.parse(booking.seats);

    if (!customerEmail) {
      console.error("Customer email not found");
      throw new Error("Customer email not found");
    }

    console.log("Sending e-ticket to:", customerEmail);

    const generateQRCode = (text: string) => {
      return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(text)}`;
    };

    const qrCodeData = `QuickShow E-Ticket|${booking.booking_reference}|${booking.showtimes.movies.title}|${booking.showtimes.show_date}|${booking.showtimes.show_time}|${seats.join(',')}|${customerName}`;
    const qrCodeUrl = generateQRCode(qrCodeData);

    const emailData = {
      sender: {
        name: "QuickShow Cinema",
        email: "chandnijagwani2028@gmail.com"
      },
      to: [
        {
          email: customerEmail,
          name: customerName
        }
      ],
      subject: `🎫 Your E-Ticket - ${booking.booking_reference}`,
      htmlContent: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Your Movie E-Ticket</title>
        </head>
        <body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f5f5f5;">
          <div style="max-width: 600px; margin: 0 auto; background-color: white;">
            <!-- Header -->
            <div style="background: linear-gradient(135deg, #1e293b, #dc2626); padding: 40px 30px; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 28px; font-weight: bold;">🎬 QuickShow Cinema</h1>
              <p style="color: white; margin: 15px 0 0 0; font-size: 18px;">Your Digital E-Ticket</p>
            </div>
            
            <!-- E-Ticket -->
            <div style="padding: 30px;">
              <div style="background: white; padding: 30px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); border: 3px dashed #dc2626; position: relative;">
                
                <!-- Movie Title -->
                <div style="text-align: center; margin-bottom: 25px; padding-bottom: 20px; border-bottom: 2px dashed #e5e7eb;">
                  <h2 style="color: #1e293b; margin: 0 0 10px 0; font-size: 24px; font-weight: bold;">${booking.showtimes.movies.title}</h2>
                  <p style="color: #64748b; margin: 0; font-size: 16px; text-transform: uppercase; letter-spacing: 1px;">🎫 ADMIT ONE 🎫</p>
                </div>
                
                <!-- Ticket Details -->
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 25px;">
                  <div style="flex: 1; padding-right: 20px;">
                    <table style="width: 100%; border-collapse: collapse;">
                      <tr>
                        <td style="padding: 6px 0; font-weight: bold; color: #374151; font-size: 14px;">REFERENCE:</td>
                        <td style="padding: 6px 0; color: #1f2937; font-size: 16px; font-weight: bold;">${booking.booking_reference}</td>
                      </tr>
                      <tr>
                        <td style="padding: 6px 0; font-weight: bold; color: #374151; font-size: 14px;">THEATER:</td>
                        <td style="padding: 6px 0; color: #1f2937; font-size: 14px;">${booking.showtimes.theaters.name}</td>
                      </tr>
                      <tr>
                        <td style="padding: 6px 0; font-weight: bold; color: #374151; font-size: 14px;">LOCATION:</td>
                        <td style="padding: 6px 0; color: #1f2937; font-size: 14px;">${booking.showtimes.theaters.location}</td>
                      </tr>
                      <tr>
                        <td style="padding: 6px 0; font-weight: bold; color: #374151; font-size: 14px;">DATE:</td>
                        <td style="padding: 6px 0; color: #1f2937; font-size: 14px;">${new Date(booking.showtimes.show_date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</td>
                      </tr>
                      <tr>
                        <td style="padding: 6px 0; font-weight: bold; color: #374151; font-size: 14px;">TIME:</td>
                        <td style="padding: 6px 0; color: #1f2937; font-size: 14px; font-weight: bold;">${booking.showtimes.show_time}</td>
                      </tr>
                      <tr>
                        <td style="padding: 6px 0; font-weight: bold; color: #374151; font-size: 14px;">SEATS:</td>
                        <td style="padding: 6px 0; color: #dc2626; font-size: 16px; font-weight: bold;">${seats.join(', ')}</td>
                      </tr>
                      <tr>
                        <td style="padding: 6px 0; font-weight: bold; color: #374151; font-size: 14px;">CUSTOMER:</td>
                        <td style="padding: 6px 0; color: #1f2937; font-size: 14px;">${customerName}</td>
                      </tr>
                    </table>
                  </div>
                  
                  <!-- QR Code -->
                  <div style="text-align: center; margin-left: 20px;">
                    <img src="${qrCodeUrl}" alt="QR Code" style="width: 120px; height: 120px; border: 2px solid #e5e7eb; border-radius: 8px;" />
                    <p style="font-size: 12px; margin: 8px 0 0 0; color: #64748b; font-weight: bold;">SCAN FOR ENTRY</p>
                  </div>
                </div>
                
                <!-- Total Amount -->
                <div style="border-top: 2px dashed #e5e7eb; padding-top: 20px; text-align: center;">
                  <p style="color: #dc2626; font-weight: bold; margin: 0; font-size: 20px;">TOTAL PAID: $${booking.total_amount}</p>
                </div>
                
                <!-- Ticket Number -->
                <div style="position: absolute; top: 15px; right: 15px; background: #dc2626; color: white; padding: 5px 10px; border-radius: 4px; font-size: 12px; font-weight: bold;">
                  TICKET #${booking.booking_reference.split('-').pop()}
                </div>
              </div>
              
              <!-- Instructions -->
              <div style="margin-top: 25px; background: #fef3c7; padding: 20px; border-radius: 8px; border-left: 4px solid #f59e0b;">
                <h3 style="color: #92400e; margin: 0 0 15px 0; font-size: 16px;">📱 How to Use Your E-Ticket:</h3>
                <ul style="color: #92400e; margin: 0; padding-left: 20px; line-height: 1.6; font-size: 14px;">
                  <li>Show this email or the QR code at the theater entrance</li>
                  <li>Arrive 15 minutes before showtime</li>
                  <li>Bring a valid ID that matches the booking name</li>
                  <li>Keep your phone charged or print this email</li>
                </ul>
              </div>
              
              <!-- Footer -->
              <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="color: #64748b; font-size: 16px; margin: 10px 0;">Thank you for choosing QuickShow Cinema!</p>
                <p style="color: #64748b; font-size: 18px; margin: 10px 0;">🍿 Enjoy your movie! 🎬</p>
                <p style="color: #9ca3af; font-size: 12px; margin: 20px 0 0 0;">This e-ticket is valid only for the specified show. Please do not share screenshots.</p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `,
      textContent: `
QuickShow Cinema - Your E-Ticket

${booking.showtimes.movies.title}
ADMIT ONE

Reference: ${booking.booking_reference}
Theater: ${booking.showtimes.theaters.name}
Location: ${booking.showtimes.theaters.location}
Date: ${new Date(booking.showtimes.show_date).toLocaleDateString()}
Time: ${booking.showtimes.show_time}
Seats: ${seats.join(', ')}
Customer: ${customerName}
Total Paid: $${booking.total_amount}

How to Use Your E-Ticket:
- Show this email or the QR code at the theater entrance
- Arrive 15 minutes before showtime
- Bring a valid ID that matches the booking name
- Keep your phone charged or print this email

Thank you for choosing QuickShow Cinema!
      `
    };

    console.log("Sending e-ticket email with Brevo API...");

    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "api-key": BREVO_API_KEY,
      },
      body: JSON.stringify(emailData),
    });

    console.log("Brevo response status:", response.status);
    
    const responseText = await response.text();
    console.log("Brevo response body:", responseText);

    if (!response.ok) {
      console.error("Brevo API error:", responseText);
      throw new Error(`Brevo API error: ${response.status} - ${responseText}`);
    }

    const result = JSON.parse(responseText);
    console.log("E-ticket email sent successfully:", result);

    return new Response(JSON.stringify({ 
      success: true, 
      result, 
      emailSent: true,
      message: "E-ticket email sent successfully"
    }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error in send-ticket-email function:", error);
    return new Response(
      JSON.stringify({ 
        error: error.message,
        details: error.stack,
        success: false,
        emailSent: false
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
