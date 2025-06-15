
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.0';

const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY");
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
    const customerName = booking.profiles.full_name;

    if (!customerEmail) {
      console.error("Customer email not found");
      throw new Error("Customer email not found");
    }

    const emailData = {
      sender: {
        name: "QuickShow Cinema",
        email: "noreply@quickshow.com"
      },
      to: [
        {
          email: customerEmail,
          name: customerName || customerEmail
        }
      ],
      subject: `Booking Confirmation - ${booking.booking_reference}`,
      htmlContent: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #1e293b, #dc2626); padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 24px;">QuickShow Cinema</h1>
            <p style="color: white; margin: 10px 0 0 0;">Your Booking is Confirmed!</p>
          </div>
          
          <div style="padding: 30px; background: #f8fafc;">
            <h2 style="color: #1e293b; margin-bottom: 20px;">Booking Details</h2>
            
            <div style="background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
              <p><strong>Booking Reference:</strong> ${booking.booking_reference}</p>
              <p><strong>Movie:</strong> ${booking.showtimes.movies.title}</p>
              <p><strong>Theater:</strong> ${booking.showtimes.theaters.name}</p>
              <p><strong>Date:</strong> ${new Date(booking.showtimes.show_date).toLocaleDateString()}</p>
              <p><strong>Time:</strong> ${booking.showtimes.show_time}</p>
              <p><strong>Seats:</strong> ${Array.isArray(booking.seats) ? booking.seats.join(', ') : JSON.parse(booking.seats).join(', ')}</p>
              <p><strong>Total Amount:</strong> $${booking.total_amount}</p>
            </div>
            
            <div style="margin-top: 20px; padding: 15px; background: #dcfce7; border-radius: 8px;">
              <p style="margin: 0; color: #166534;"><strong>Important:</strong> Please arrive 15 minutes before showtime and bring a valid ID.</p>
            </div>
            
            <div style="text-align: center; margin-top: 30px;">
              <p style="color: #64748b;">Thank you for choosing QuickShow Cinema!</p>
              <p style="color: #64748b;">Enjoy your movie! 🍿</p>
            </div>
          </div>
        </div>
      `
    };

    console.log("Sending email to:", customerEmail);
    console.log("Email data:", JSON.stringify(emailData, null, 2));

    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "api-key": BREVO_API_KEY!,
      },
      body: JSON.stringify(emailData),
    });

    console.log("Brevo response status:", response.status);
    console.log("Brevo response headers:", Object.fromEntries(response.headers.entries()));

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Brevo API error response:", errorText);
      throw new Error(`Brevo API error: ${response.status} - ${errorText}`);
    }

    const result = await response.json();
    console.log("Email sent successfully:", result);

    return new Response(JSON.stringify({ success: true, result }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error in send-booking-confirmation function:", error);
    return new Response(
      JSON.stringify({ 
        error: error.message,
        details: error.stack 
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
