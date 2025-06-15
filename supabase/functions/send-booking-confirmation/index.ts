
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface BookingConfirmationRequest {
  customerEmail: string;
  customerName: string;
  booking: {
    booking_reference: string;
    total_amount: number;
    seats: string[];
    showtimes: {
      show_date: string;
      show_time: string;
      movies: {
        title: string;
      };
      theaters: {
        name: string;
      };
    };
  };
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { customerEmail, customerName, booking }: BookingConfirmationRequest = await req.json();

    const emailData = {
      sender: {
        name: "QuickShow Cinema",
        email: "noreply@quickshow.com"
      },
      to: [
        {
          email: customerEmail,
          name: customerName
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
              <p><strong>Date:</strong> ${booking.showtimes.show_date}</p>
              <p><strong>Time:</strong> ${booking.showtimes.show_time}</p>
              <p><strong>Seats:</strong> ${booking.seats.join(', ')}</p>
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

    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "api-key": BREVO_API_KEY!,
      },
      body: JSON.stringify(emailData),
    });

    if (!response.ok) {
      throw new Error(`Brevo API error: ${response.statusText}`);
    }

    const result = await response.json();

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
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
