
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

interface BookingConfirmationRequest {
  bookingId: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { bookingId }: BookingConfirmationRequest = await req.json();
    console.log("Processing booking confirmation for:", bookingId);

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

    console.log("Booking data:", booking);

    const customerEmail = booking.profiles.email;
    const customerName = booking.profiles.full_name || booking.profiles.email;

    if (!customerEmail) {
      console.error("Customer email not found");
      throw new Error("Customer email not found");
    }

    console.log("Sending confirmation email to:", customerEmail);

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
      subject: `🎬 Booking Confirmed - ${booking.booking_reference}`,
      htmlContent: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Booking Confirmation</title>
        </head>
        <body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f5f5f5;">
          <div style="max-width: 600px; margin: 0 auto; background-color: white;">
            <!-- Header -->
            <div style="background: linear-gradient(135deg, #1e293b, #dc2626); padding: 40px 30px; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 28px; font-weight: bold;">🎬 QuickShow Cinema</h1>
              <p style="color: white; margin: 15px 0 0 0; font-size: 18px;">Your Booking is Confirmed!</p>
            </div>
            
            <!-- Content -->
            <div style="padding: 40px 30px; background: #ffffff;">
              <h2 style="color: #1e293b; margin-bottom: 25px; font-size: 24px;">Booking Details</h2>
              
              <!-- Booking Info Card -->
              <div style="background: #f8fafc; padding: 25px; border-radius: 12px; border-left: 4px solid #dc2626; margin-bottom: 25px;">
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
                    <td style="padding: 8px 0; font-weight: bold; color: #374151;">Seats:</td>
                    <td style="padding: 8px 0; color: #1f2937; font-weight: bold;">${Array.isArray(booking.seats) ? booking.seats.join(', ') : JSON.parse(booking.seats).join(', ')}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; font-weight: bold; color: #374151;">Customer:</td>
                    <td style="padding: 8px 0; color: #1f2937;">${customerName}</td>
                  </tr>
                  <tr>
                    <td style="padding: 12px 0 0 0; font-weight: bold; color: #374151; font-size: 18px;">Total Amount:</td>
                    <td style="padding: 12px 0 0 0; color: #dc2626; font-size: 24px; font-weight: bold;">$${booking.total_amount}</td>
                  </tr>
                </table>
              </div>
              
              <!-- Important Info -->
              <div style="background: #fef3c7; padding: 20px; border-radius: 8px; border-left: 4px solid #f59e0b; margin-bottom: 25px;">
                <h3 style="color: #92400e; margin: 0 0 15px 0; font-size: 18px;">📋 Important Information:</h3>
                <ul style="color: #92400e; margin: 0; padding-left: 20px; line-height: 1.6;">
                  <li>Please arrive 15 minutes before showtime</li>
                  <li>Bring a valid ID for verification</li>
                  <li>Your e-ticket will be sent separately</li>
                  <li>No outside food or beverages allowed</li>
                </ul>
              </div>
              
              <!-- Footer -->
              <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="color: #64748b; font-size: 16px; margin: 10px 0;">Thank you for choosing QuickShow Cinema!</p>
                <p style="color: #64748b; font-size: 18px; margin: 10px 0;">🍿 Enjoy your movie experience! 🎬</p>
                <p style="color: #9ca3af; font-size: 14px; margin: 20px 0 0 0;">This is an automated confirmation email.</p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `,
      textContent: `
QuickShow Cinema - Booking Confirmation

Your booking is confirmed!

Booking Reference: ${booking.booking_reference}
Movie: ${booking.showtimes.movies.title}
Theater: ${booking.showtimes.theaters.name}
Location: ${booking.showtimes.theaters.location}
Date: ${new Date(booking.showtimes.show_date).toLocaleDateString()}
Time: ${booking.showtimes.show_time}
Seats: ${Array.isArray(booking.seats) ? booking.seats.join(', ') : JSON.parse(booking.seats).join(', ')}
Customer: ${customerName}
Total Amount: $${booking.total_amount}

Please arrive 15 minutes before showtime and bring a valid ID.
Your e-ticket will be sent separately.

Thank you for choosing QuickShow Cinema!
      `
    };

    console.log("Sending email with Brevo API...");

    try {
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
        
        // Handle specific error cases
        if (response.status === 401) {
          throw new Error("Brevo API unauthorized - Please check your API key and IP whitelist settings");
        } else if (response.status === 403) {
          throw new Error("Brevo API forbidden - Your IP address may not be authorized");
        } else if (response.status === 429) {
          throw new Error("Brevo API rate limit exceeded - Please try again later");
        } else {
      throw new Error(`Brevo API error: ${response.status} - ${responseText}`);
    }
      }

      let result;
      try {
        result = JSON.parse(responseText);
      } catch (parseError) {
        console.warn("Could not parse Brevo response as JSON:", responseText);
        result = { message: "Email sent successfully" };
      }

    console.log("Booking confirmation email sent successfully:", result);

    return new Response(JSON.stringify({ 
      success: true, 
      result, 
      emailSent: true,
      message: "Booking confirmation email sent successfully"
    }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
    } catch (fetchError: any) {
      console.error("Fetch error details:", {
        message: fetchError.message,
        stack: fetchError.stack,
        cause: fetchError.cause
      });
      
      // Return a more informative error response
      return new Response(JSON.stringify({ 
        success: false,
        emailSent: false,
        error: fetchError.message,
        details: "Email service temporarily unavailable. Your booking is still confirmed.",
        suggestion: "Please check your email or contact support if you don't receive the confirmation."
      }), {
        status: 200, // Return 200 to prevent booking failure
        headers: { 
          "Content-Type": "application/json", 
          ...corsHeaders 
        },
      });
    }
  } catch (error: any) {
    console.error("Error in send-booking-confirmation function:", error);
    
    // Determine if this is a critical error or just an email issue
    const isEmailError = error.message?.includes('Brevo') || 
                        error.message?.includes('fetch') || 
                        error.message?.includes('network');
    
    const errorMessage = isEmailError 
      ? "Email service temporarily unavailable. Your booking is still confirmed."
      : "An error occurred while processing your booking confirmation.";
    
    const suggestion = isEmailError
      ? "Please check your email or contact support if you don't receive the confirmation."
      : "Please try again or contact support if the issue persists.";
    
    return new Response(
      JSON.stringify({ 
        success: !isEmailError, // Only mark as failure if it's not an email issue
        emailSent: false,
        error: error.message,
        details: errorMessage,
        suggestion: suggestion,
        stack: error.stack
      }),
      {
        status: isEmailError ? 200 : 500, // Return 200 for email errors to prevent booking failure
        headers: { 
          "Content-Type": "application/json", 
          ...corsHeaders 
        },
      }
    );
  }
};

serve(handler);