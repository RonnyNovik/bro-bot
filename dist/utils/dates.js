import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import tz from 'dayjs/plugin/timezone.js';
import * as chrono from 'chrono-node';
dayjs.extend(utc);
dayjs.extend(tz);
export function toISOUTC(d) {
    return dayjs(d).utc().toISOString();
}
export function parseNaturalToUTCISO(input, userTz) {
    const referenceDate = new Date();
    const parsedDate = chrono.parseDate(input, referenceDate, { forwardDate: true });
    if (!parsedDate)
        return null;
    // Extract Y-M-D H:m:s from the parsed Date (as numbers)
    const year = parsedDate.getFullYear();
    const month = String(parsedDate.getMonth() + 1).padStart(2, '0');
    const day = String(parsedDate.getDate()).padStart(2, '0');
    const hours = String(parsedDate.getHours()).padStart(2, '0');
    const minutes = String(parsedDate.getMinutes()).padStart(2, '0');
    const seconds = String(parsedDate.getSeconds()).padStart(2, '0');
    // Treat the parsed components as a local time in userTz, then convert to UTC ISO
    const naiveLocal = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
    const inUserTz = dayjs.tz(naiveLocal, 'YYYY-MM-DD HH:mm:ss', userTz);
    return inUserTz.utc().toISOString();
}
export function formatForUser(isoUtc, userTz) {
    if (!isoUtc)
        return '';
    const d = dayjs(isoUtc).tz(userTz);
    // Strict numeric format to avoid weird strings in some clients
    return d.format('HH:mm DD/MM/YYYY');
}
//# sourceMappingURL=dates.js.map