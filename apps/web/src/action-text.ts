/** An audit action code as words: "notifications.link.revoked" reads "Notifications: link revoked". The code stays as the tooltip. */
export function actionText(action: string): string {
  const [area = '', ...rest] = action.split('.');
  const words = rest.join(' ').replace(/[_-]/g, ' ');
  const head = area.charAt(0).toUpperCase() + area.slice(1).replace(/[_-]/g, ' ');
  return words ? `${head}: ${words}` : head;
}
