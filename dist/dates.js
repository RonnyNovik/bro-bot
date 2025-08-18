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
    const ref = new Date();
    // First, let chrono parse the date
    const parsed = chrono.parseDate(input, ref, { forwardDate: true });
    if (!parsed)
        return null;
    let result = dayjs(parsed);
    // Now extract and apply the time if present
    const timeMatch = input.match(/(\d{1,2}):(\d{2})/);
    if (timeMatch) {
        const hour = parseInt(timeMatch[1]);
        const minute = parseInt(timeMatch[2]);
        result = result.hour(hour).minute(minute).second(0).millisecond(0);
    }
    else {
        // Check for 12-hour format
        const ampmMatch = input.match(/(\d{1,2}):(\d{2})(am|pm)/i);
        if (ampmMatch) {
            let hour = parseInt(ampmMatch[1]);
            const minute = parseInt(ampmMatch[2]);
            const period = ampmMatch[3].toLowerCase();
            if (period === 'pm' && hour !== 12)
                hour += 12;
            if (period === 'am' && hour === 12)
                hour = 0;
            result = result.hour(hour).minute(minute).second(0).millisecond(0);
        }
        else {
            // Check for just hour with am/pm
            const hourMatch = input.match(/(\d{1,2})(am|pm)/i);
            if (hourMatch) {
                let hour = parseInt(hourMatch[1]);
                const period = hourMatch[2].toLowerCase();
                if (period === 'pm' && hour !== 12)
                    hour += 12;
                if (period === 'am' && hour === 12)
                    hour = 0;
                result = result.hour(hour).minute(0).second(0).millisecond(0);
            }
        }
    }
    // Convert to the user's timezone first, then to UTC
    const iso = result.tz(userTz, true).utc().toISOString();
    return iso;
}
export function formatForUser(isoUtc, userTz) {
    if (!isoUtc)
        return '';
    const d = dayjs(isoUtc).tz(userTz);
    // Friendly: e.g., "9:00 tomorrow" or "09:00 19/08/2025"
    const now = dayjs().tz(userTz);
    if (d.isSame(now, 'day'))
        return d.format('HH:mm today');
    if (d.isSame(now.add(1, 'day'), 'day'))
        return d.format('HH:mm [tomorrow]');
    return d.format('HH:mm DD/MM/YYYY');
}
//# sourceMappingURL=dates.js.map