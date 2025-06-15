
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

interface CancellationEmailRequest {
  bookingId: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { bookingId }: CancellationEmailRequest = await req.json();
    console.log("Processing cancellation email for:", bookingId);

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

    console.log("Booking data for cancellation:", booking);

    const customerEmail = booking.profiles.email;
    const customerName = booking.profiles.full_name || booking.profiles.email;
    const seats = Array.isArray(booking.seats) ? booking.seats : JSON.parse(booking.seats);

    if (!customerEmail) {
      console.error("Customer email not found");
      throw new Error("Customer email not found");
    }

    console.log("Sending cancellation email to:", customerEmail);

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
      subject: `🚫 Booking Cancelled - ${booking.booking_reference}`,
      htmlContent: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Booking Cancellation</title>
        </head>
        <body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f5f5f5;">
          <div style="max-width: 600px; margin: 0 auto; background-color: white;">
            <!-- Header -->
            <div style="background: linear-gradient(135deg, #1e293b, #dc2626); padding: 40px 30px; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 28px; font-weight: bold;">🎬 QuickShow Cinema</h1>
              <p style="color: white; margin: 15px 0 0 0; font-size: 18px;">Booking Cancellation Confirmation</p>
            </div>
            
            <!-- Content -->
            <div style="padding: 40px 30px; background: #ffffff;">
              <h2 style="color: #1e293b; margin-bottom: 25px; font-size: 24px;">Cancellation Details</h2>
              
              <!-- Cancellation Info Card -->
              <div style="background: #fef2f2; padding: 25px; border-radius: 12px; border-left: 4px solid #dc2626; margin-bottom: 25px;">
                <table style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 8px 0; font-weight: bold; color: #374151;">Booking Reference:</td>
                    <td style="padding: 8px 0; color: #1f2937; font-size: 16px; font-weight: bold;">${booking.booking_reference}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; font-weight: bold; color: #374151;">Movie:</td>
                    <td style="padding: 8px 0; color: #1f2937; font-size: 16px;">${booking.showtimes.movies.title}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; font-weight: bold; color: #374151;">Theater:</td>
                    <td style="padding: 8px 0; color: #1f2937;">${booking.showtimes.theaters.name}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; font-weight: bold; color: #374151;">Location:</td>
                    <td style="padding: 8px 0; color: #1f2937;">${booking.showtimes.theaters.location}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; font-weight: bold; color: #374151;">Date:</td>
                    <td style="padding: 8px 0; color: #1f2937;">${new Date(booking.showtimes.show_date).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; font-weight: bold; color: #374151;">Time:</td>
                    <td style="padding: 8px 0; color: #1f2937;">${booking.showtimes.show_time}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; font-weight: bold; color: #374151;">Cancelled Seats:</td>
                    <td style="padding: 8px 0; color: #dc2626; font-weight: bold;">${seats.join(', ')}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; font-weight: bold; color: #374151;">Customer:</td>
                    <td style="padding: 8px 0; color: #1f2937;">${customerName}</td>
                  </tr>
                  <tr>
                    <td style="padding: 12px 0 0 0; font-weight: bold; color: #374151; font-size: 18px;">Refund Amount:</td>
                    <td style="padding: 12px 0 0 0; color: #dc2626; font-size: 24px; font-weight: bold;">$${booking.total_amount}</td>
                  </tr>
                </table>
              </div>
              
              <!-- Refund Info -->
              <div style="background: #f0fdf4; padding: 20px; border-radius: 8px; border-left: 4px solid #16a34a; margin-bottom: 25px;">
                <h3 style="color: #15803d; margin: 0 0 15px 0; font-size: 18px;">💰 Refund Information:</h3>
                <ul style="color: #15803d; margin: 0; padding-left: 20px; line-height: 1.6;">
                  <li>Your refund has been processed</li>
                  <li>Amount will be credited to your original payment method</li>
                  <li>Please allow 3-5 business days for the refund to appear</li>
                  <li>You will receive a separate email confirmation from your bank</li>
                </ul>
              </div>
              
              <!-- Footer -->
              <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="color: #64748b; font-size: 16px; margin: 10px 0;">We're sorry to see you cancel your booking</p>
                <p style="color: #64748b; font-size: 16px; margin: 10px 0;">We hope to see you at QuickShow Cinema again soon! 🎬</p>
                <p style="color: #9ca3af; font-size: 14px; margin: 20px 0 0 0;">This is an automated cancellation confirmation.</p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `,
      textContent: `
QuickShow Cinema - Booking Cancellation

Your booking has been successfully cancelled.

Booking Reference: ${booking.booking_reference}
Movie: ${booking.showtimes.movies.title}
Theater: ${booking.showtimes.theaters.name}
Location: ${booking.showtimes.theaters.location}
Date: ${new Date(booking.showtimes.show_date).toLocaleDateString()}
Time: ${booking.showtimes.show_time}
Cancelled Seats: ${seats.join(', ')}
Customer: ${customerName}
Refund Amount: $${booking.total_amount}

Refund Information:
- Your refund has been processed
- Amount will be credited to your original payment method
- Please allow 3-5 business days for the refund to appear
- You will receive a separate email confirmation from your bank

We're sorry to see you cancel your booking.
We hope to see you at QuickShow Cinema again soon!
      `
    };

    console.log("Sending cancellation email with Brevo API...");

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
    console.log("Cancellation email sent successfully:", result);

    return new Response(JSON.stringify({ 
      success: true, 
      result, 
      emailSent: true,
      message: "Cancellation email sent successfully"
    }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error in send-cancellation-email function:", error);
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
