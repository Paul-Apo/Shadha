// A dedicated admin scope. Never cache the studio or intercept kiosk fetches.
self.addEventListener("push", (event) => {
  if (!event.data) return;
  event.waitUntil(
    self.registration.showNotification("Shada", {
      body: event.data.text(),
      icon: "/admin/icon/192",
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/admin?orders=1"));
});
