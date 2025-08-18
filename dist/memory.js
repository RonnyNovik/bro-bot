const phoneToMessages = new Map();
const MAX_MESSAGES = 8;
export function getHistory(userPhone) {
    return phoneToMessages.get(userPhone) ?? [];
}
export function pushMessage(args) {
    const arr = phoneToMessages.get(args.userPhone) ?? [];
    arr.push(args.message);
    while (arr.length > MAX_MESSAGES)
        arr.shift();
    phoneToMessages.set(args.userPhone, arr);
}
export function clearHistory(userPhone) {
    phoneToMessages.delete(userPhone);
}
//# sourceMappingURL=memory.js.map