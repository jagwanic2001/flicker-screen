
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Search, User, Menu, X, LogOut, Bot } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

const Navbar = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { user, signOut } = useAuth();

  const navItems = [
    { name: "Home", href: "/" },
    { name: "Movies", href: "/movies" },
    { name: "My Bookings", href: "/my-bookings" },
    { name: "AI Assistant", href: "/ai-assistant" },
  ];

  const handleSignOut = async () => {
    await signOut();
    setIsMobileMenuOpen(false);
  };

  return (
    <nav className="absolute top-0 left-0 right-0 z-50 bg-black/20 backdrop-blur-md border-b border-white/10">
      <div className="px-8 md:px-16 lg:px-24">
        <div className="flex items-center justify-between h-20">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-red-600 rounded-full flex items-center justify-center">
              <span className="text-white font-bold text-sm">Q</span>
            </div>
            <span className="text-white text-xl font-bold">QuickShow</span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-8 bg-slate-800/50 rounded-full px-8 py-3 backdrop-blur-md">
            {navItems.map((item) => (
              <Link
                key={item.name}
                to={item.href}
                className="text-white hover:text-red-400 transition-colors duration-200 font-medium flex items-center gap-2"
              >
                {item.name === "AI Assistant" && <Bot className="w-4 h-4" />}
                {item.name}
              </Link>
            ))}
          </div>

          {/* Right Side Actions */}
          <div className="flex items-center space-x-4">
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:text-red-400 hover:bg-white/10"
            >
              <Search className="w-5 h-5" />
            </Button>
            
            {user && (
              <Link to="/admin">
                <Button
                  variant="ghost"
                  className="text-white hover:text-red-400 hover:bg-white/10 hidden md:flex"
                >
                  Admin
                </Button>
              </Link>
            )}

            {user ? (
              <div className="hidden md:flex items-center space-x-2">
                <span className="text-white text-sm">Welcome back!</span>
                <Button
                  onClick={handleSignOut}
                  variant="ghost"
                  className="text-white hover:text-red-400 hover:bg-white/10"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Sign Out
                </Button>
              </div>
            ) : (
              <Link to="/auth">
                <Button className="bg-red-600 hover:bg-red-700 text-white rounded-full px-6">
                  Login
                </Button>
              </Link>
            )}

            {/* Mobile Menu Button */}
            <Button
              variant="ghost"
              size="icon"
              className="text-white md:hidden"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMobileMenuOpen && (
          <div className="md:hidden py-4 border-t border-white/10">
            <div className="flex flex-col space-y-4">
              {navItems.map((item) => (
                <Link
                  key={item.name}
                  to={item.href}
                  className="text-white hover:text-red-400 transition-colors duration-200 font-medium py-2 flex items-center gap-2"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  {item.name === "AI Assistant" && <Bot className="w-4 h-4" />}
                  {item.name}
                </Link>
              ))}
              {user && (
                <Link
                  to="/admin"
                  className="text-white hover:text-red-400 transition-colors duration-200 font-medium py-2"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  Admin Dashboard
                </Link>
              )}
              {user ? (
                <Button
                  onClick={handleSignOut}
                  variant="ghost"
                  className="text-white hover:text-red-400 hover:bg-white/10 justify-start"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Sign Out
                </Button>
              ) : (
                <Link
                  to="/auth"
                  className="text-white hover:text-red-400 transition-colors duration-200 font-medium py-2"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  Login
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
