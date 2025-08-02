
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
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
            
            .ticket-container {
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              border-radius: 20px;
              overflow: hidden;
              box-shadow: 0 20px 40px rgba(0,0,0,0.1);
              position: relative;
            }
            
            .ticket-header {
              background: linear-gradient(135deg, #1e293b, #dc2626);
              color: white;
              text-align: center;
              padding: 30px;
              position: relative;
            }
            
            .cinema-logo {
              font-size: 32px;
              font-weight: 700;
              margin-bottom: 10px;
              text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
            }
            
            .ticket-body {
              background: white;
              padding: 0;
              position: relative;
            }
            
            .movie-poster {
              width: 100%;
              height: 200px;
              background: linear-gradient(45deg, #f0f0f0, #e0e0e0);
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 48px;
              color: #666;
            }
            
            .ticket-details {
              padding: 30px;
              background: white;
            }
            
            .movie-title {
              font-size: 28px;
              font-weight: 700;
              color: #1e293b;
              margin-bottom: 20px;
              text-align: center;
            }
            
            .detail-grid {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 20px;
              margin-bottom: 30px;
            }
            
            .detail-item {
              background: #f8fafc;
              padding: 15px;
              border-radius: 12px;
              border-left: 4px solid #dc2626;
            }
            
            .detail-label {
              font-size: 12px;
              font-weight: 600;
              color: #64748b;
              text-transform: uppercase;
              letter-spacing: 1px;
              margin-bottom: 5px;
            }
            
            .detail-value {
              font-size: 16px;
              font-weight: 600;
              color: #1e293b;
            }
            
            .seats-section {
              background: linear-gradient(135deg, #fef3c7, #fed7aa);
              padding: 20px;
              border-radius: 12px;
              text-align: center;
              margin-bottom: 30px;
              border: 2px solid #f59e0b;
            }
            
            .seats-label {
              font-size: 14px;
              font-weight: 600;
              color: #92400e;
              margin-bottom: 10px;
            }
            
            .seats-value {
              font-size: 24px;
              font-weight: 700;
              color: #dc2626;
              text-shadow: 1px 1px 2px rgba(0,0,0,0.1);
            }
            
            .qr-section {
              text-align: center;
              padding: 30px;
              background: linear-gradient(135deg, #f0fdf4, #ecfdf5);
              border-radius: 12px;
              border: 2px dashed #16a34a;
              margin-bottom: 30px;
            }
            
            .qr-code {
              width: 150px;
              height: 150px;
              border: 3px solid #16a34a;
              border-radius: 12px;
              margin: 0 auto 15px;
              display: block;
              box-shadow: 0 8px 16px rgba(0,0,0,0.1);
            }
            
            .total-section {
              background: linear-gradient(135deg, #dc2626, #b91c1c);
              color: white;
              padding: 25px;
              border-radius: 12px;
              text-align: center;
              margin-bottom: 30px;
            }
            
            .total-label {
              font-size: 16px;
              margin-bottom: 10px;
              opacity: 0.9;
            }
            
            .total-amount {
              font-size: 36px;
              font-weight: 700;
              text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
            }
            
            .instructions {
              background: #fef3c7;
              padding: 25px;
              border-radius: 12px;
              border-left: 4px solid #f59e0b;
              margin-bottom: 30px;
            }
            
            .instructions h3 {
              color: #92400e;
              margin-bottom: 15px;
              font-size: 18px;
              font-weight: 600;
            }
            
            .instructions ul {
              color: #92400e;
              line-height: 1.8;
              padding-left: 20px;
            }
            
            .footer {
              text-align: center;
              padding: 30px;
              background: #f8fafc;
              border-top: 1px solid #e2e8f0;
            }
            
            .perforated {
              position: relative;
            }
            
            .perforated::before {
              content: '';
              position: absolute;
              top: 0;
              left: 0;
              right: 0;
              height: 2px;
              background: repeating-linear-gradient(
                to right,
                transparent,
                transparent 5px,
                #ddd 5px,
                #ddd 10px
              );
            }
          </style>
        </head>
        <body style="margin: 0; padding: 20px; font-family: 'Inter', Arial, sans-serif; background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%); min-height: 100vh;">
          <div style="max-width: 600px; margin: 0 auto;">
            <div class="ticket-container">
              <!-- Header -->
              <div class="ticket-header">
                <div class="cinema-logo">🎬 QuickShow Cinema</div>
                <p style="margin: 0; font-size: 18px; opacity: 0.9;">Digital E-Ticket</p>
              </div>
              
              <!-- Movie Poster Area -->
              <div class="movie-poster">
                🎭
              </div>
              
              <!-- Ticket Body -->
              <div class="ticket-details perforated">
                <div class="movie-title">${booking.showtimes.movies.title}</div>
                
                <!-- Details Grid -->
                <div class="detail-grid">
                  <div class="detail-item">
                    <div class="detail-label">Reference</div>
                    <div class="detail-value">${booking.booking_reference}</div>
                  </div>
                  <div class="detail-item">
                    <div class="detail-label">Theater</div>
                    <div class="detail-value">${booking.showtimes.theaters.name}</div>
                  </div>
                  <div class="detail-item">
                    <div class="detail-label">Location</div>
                    <div class="detail-value">${booking.showtimes.theaters.location}</div>
                  </div>
                  <div class="detail-item">
                    <div class="detail-label">Date</div>
                    <div class="detail-value">${new Date(booking.showtimes.show_date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</div>
                  </div>
                  <div class="detail-item">
                    <div class="detail-label">Show Time</div>
                    <div class="detail-value">${booking.showtimes.show_time}</div>
                  </div>
                  <div class="detail-item">
                    <div class="detail-label">Customer</div>
                    <div class="detail-value">${customerName}</div>
                  </div>
                </div>
                
                <!-- Seats Section -->
                <div class="seats-section">
                  <div class="seats-label">🎫 YOUR SEATS</div>
                  <div class="seats-value">${seats.join(' • ')}</div>
                </div>
                
                <!-- QR Code Section -->
                <div class="qr-section">
                  <img src="${qrCodeUrl}" alt="QR Code" class="qr-code" />
                  <p style="font-weight: 600; color: #16a34a; margin: 0; font-size: 16px;">📱 SCAN FOR ENTRY</p>
                </div>
                
                <!-- Total Amount -->
                <div class="total-section">
                  <div class="total-label">TOTAL PAID</div>
                  <div class="total-amount">$${booking.total_amount}</div>
                </div>
                
                <!-- Instructions -->
                <div class="instructions">
                  <h3>📱 How to Use Your E-Ticket:</h3>
                  <ul>
                    <li>Show this email or scan the QR code at theater entrance</li>
                    <li>Arrive 15 minutes before showtime for best experience</li>
                    <li>Bring valid ID matching the booking name</li>
                    <li>Keep your phone charged or print this email</li>
                    <li>Enjoy complimentary popcorn with this e-ticket! 🍿</li>
                  </ul>
                </div>
              </div>
              
              <!-- Footer -->
              <div class="footer">
                <p style="color: #64748b; font-size: 18px; margin: 10px 0; font-weight: 600;">Thank you for choosing QuickShow Cinema!</p>
                <p style="color: #64748b; font-size: 20px; margin: 10px 0;">🍿 Enjoy your movie! 🎬</p>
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
        result = { message: "E-ticket email sent successfully" };
      }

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
        details: "E-ticket email service temporarily unavailable. Your booking is still confirmed.",
        suggestion: "Please check your email or contact support if you don't receive the e-ticket."
      }), {
        status: 200, // Return 200 to prevent booking failure
        headers: { 
          "Content-Type": "application/json", 
          ...corsHeaders 
        },
      });
    }
  } catch (error: any) {
    console.error("Error in send-ticket-email function:", error);
    
    // Determine if this is a critical error or just an email issue
    const isEmailError = error.message?.includes('Brevo') || 
                        error.message?.includes('fetch') || 
                        error.message?.includes('network');
    
    const errorMessage = isEmailError 
      ? "E-ticket email service temporarily unavailable. Your booking is still confirmed."
      : "An error occurred while processing your e-ticket.";
    
    const suggestion = isEmailError
      ? "Please check your email or contact support if you don't receive the e-ticket."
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