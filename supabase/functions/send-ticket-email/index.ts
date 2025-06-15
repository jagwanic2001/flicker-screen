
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

interface TicketEmailRequest {
  bookingId: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { bookingId }: TicketEmailRequest = await req.json();
    console.log("Processing ticket email for:", bookingId);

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

    console.log("Booking data for ticket:", booking);

    const customerEmail = booking.profiles.email;
    const customerName = booking.profiles.full_name;
    const seats = Array.isArray(booking.seats) ? booking.seats : JSON.parse(booking.seats);

    if (!customerEmail) {
      console.error("Customer email not found");
      throw new Error("Customer email not found");
    }

    const generateQRCode = (text: string) => {
      return `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(text)}`;
    };

    const qrCodeData = `QuickShow Ticket - ${booking.booking_reference} - ${booking.showtimes.movies.title} - ${booking.showtimes.show_date} ${booking.showtimes.show_time}`;
    const qrCodeUrl = generateQRCode(qrCodeData);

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
      subject: `Your Movie Ticket - ${booking.booking_reference}`,
      htmlContent: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #1e293b, #dc2626); padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 24px;">🎬 QuickShow Cinema</h1>
            <p style="color: white; margin: 10px 0 0 0;">Your Digital Ticket</p>
          </div>
          
          <div style="padding: 30px; background: #f8fafc;">
            <div style="background: white; padding: 30px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); border: 2px dashed #dc2626;">
              <div style="text-align: center; margin-bottom: 20px;">
                <h2 style="color: #1e293b; margin: 0 0 10px 0;">${booking.showtimes.movies.title}</h2>
                <p style="color: #64748b; margin: 0; font-size: 14px;">ADMIT ONE</p>
              </div>
              
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                <div style="flex: 1;">
                  <p style="margin: 5px 0;"><strong>Reference:</strong> ${booking.booking_reference}</p>
                  <p style="margin: 5px 0;"><strong>Theater:</strong> ${booking.showtimes.theaters.name}</p>
                  <p style="margin: 5px 0;"><strong>Date:</strong> ${new Date(booking.showtimes.show_date).toLocaleDateString()}</p>
                  <p style="margin: 5px 0;"><strong>Time:</strong> ${booking.showtimes.show_time}</p>
                  <p style="margin: 5px 0;"><strong>Seats:</strong> ${seats.join(', ')}</p>
                  <p style="margin: 5px 0;"><strong>Customer:</strong> ${customerName || customerEmail}</p>
                </div>
                <div style="text-align: center; margin-left: 20px;">
                  <img src="${qrCodeUrl}" alt="QR Code" style="width: 100px; height: 100px;" />
                  <p style="font-size: 10px; margin: 5px 0 0 0; color: #64748b;">Scan for entry</p>
                </div>
              </div>
              
              <div style="border-top: 2px dashed #e2e8f0; padding-top: 15px; text-align: center;">
                <p style="color: #dc2626; font-weight: bold; margin: 0;">Total Paid: $${booking.total_amount}</p>
              </div>
            </div>
            
            <div style="margin-top: 20px; padding: 15px; background: #fef3c7; border-radius: 8px; border-left: 4px solid #f59e0b;">
              <h3 style="color: #92400e; margin: 0 0 10px 0; font-size: 16px;">Important Information:</h3>
              <ul style="color: #92400e; margin: 0; padding-left: 20px; font-size: 14px;">
                <li>Please arrive 15 minutes before showtime</li>
                <li>Bring a valid ID for verification</li>
                <li>Present this ticket (digital or printed) at the theater</li>
                <li>No outside food or beverages allowed</li>
              </ul>
            </div>
            
            <div style="text-align: center; margin-top: 30px;">
              <p style="color: #64748b;">Thank you for choosing QuickShow Cinema!</p>
              <p style="color: #64748b;">🍿 Enjoy your movie experience! 🎬</p>
            </div>
          </div>
        </div>
      `
    };

    console.log("Sending ticket email to:", customerEmail);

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

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Brevo API error:", errorText);
      throw new Error(`Brevo API error: ${response.status} - ${errorText}`);
    }

    const result = await response.json();
    console.log("Ticket email sent successfully:", result);

    return new Response(JSON.stringify({ success: true, result }), {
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
