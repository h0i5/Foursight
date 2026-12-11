/** NSE trades 9:15 AM to 3:30 PM IST, Monday to Friday. Exchange holidays aren't counted. */
export function marketOpen(now = new Date()) {
  const ist = new Date(now.getTime() + (now.getTimezoneOffset() + 330) * 60000);
  const day = ist.getDay();
  const mins = ist.getHours() * 60 + ist.getMinutes();
  return day >= 1 && day <= 5 && mins >= 555 && mins <= 930;
}
