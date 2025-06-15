
import Navbar from "@/components/Navbar";
import BookingAI from "@/components/BookingAI";

const AIAssistant = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <Navbar />
      
      <div className="pt-32 px-8 md:px-16 lg:px-24 pb-16">
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-bold text-white mb-4">AI Cinema Assistant</h1>
          <p className="text-gray-400 text-lg">
            Get instant help with bookings, cancellations, and movie information
          </p>
        </div>
        
        <BookingAI />
      </div>
    </div>
  );
};

export default AIAssistant;
