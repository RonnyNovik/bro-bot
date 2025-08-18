const messageHistory = new Map();
export function pushMessage(args) {
    const { userPhone, message } = args;
    if (!messageHistory.has(userPhone)) {
        messageHistory.set(userPhone, []);
    }
    const history = messageHistory.get(userPhone);
    history.push(message);
    // Keep only last 20 messages to prevent memory bloat
    if (history.length > 20) {
        history.splice(0, history.length - 20);
    }
}
export function getHistory(userPhone) {
    return messageHistory.get(userPhone) || [];
}
//# sourceMappingURL=memory.js.map