export function fakeMail(statuses) {
  const sent = [];
  return {
    sent,
    async send(message) {
      sent.push(message);
      return { status: statuses[Math.min(sent.length - 1, statuses.length - 1)] };
    },
  };
}
