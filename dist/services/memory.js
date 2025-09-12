const messageHistory = new Map();
export function pushMessage(args) {
    const { userId, message } = args;
    if (!messageHistory.has(userId))
        messageHistory.set(userId, []);
    const history = messageHistory.get(userId);
    history.push(message);
    if (history.length > 20)
        history.splice(0, history.length - 20);
}
export function getHistory(userId) {
    return messageHistory.get(userId) || [];
}
//# sourceMappingURL=memory.js.map