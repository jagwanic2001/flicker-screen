function extractRequestedDate(message) {
  const lower = message.toLowerCase();
  
  // Match YYYY-MM-DD
  const dateMatch = lower.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (dateMatch) return dateMatch[1];

  // Dynamically compute IST time based on actual current UTC time
  const now = new Date();
  const istOffset = 5.5 * 60 * 60 * 1000;
  const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
  const nowIST = new Date(utc + istOffset);
  const pad = (n) => n.toString().padStart(2, '0');
  const todayStr = `${nowIST.getFullYear()}-${pad(nowIST.getMonth() + 1)}-${pad(nowIST.getDate())}`;

  if (lower.includes('today')) {
    return todayStr;
  }
  
  if (lower.includes('tomorrow')) {
    // Create a new date object for tomorrow by cloning nowIST
    const tomorrow = new Date(nowIST);
    // Add 1 day to the date
    tomorrow.setDate(nowIST.getDate() + 1);
    // Format the date as YYYY-MM-DD
    return `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`;
  }
  
  return null;
}