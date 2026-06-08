import {
  getPendingNotifications,
  markNotificationSent,
} from "@/lib/users/matcher";
import {
  formatProcurementMessage,
  sendTelegramMessage,
} from "@/lib/telegram/bot";
import {
  formatVkTeamsProcurementMessage,
  sendVkTeamsMessage,
} from "@/lib/vkteams/bot";

export async function dispatchPendingNotifications(): Promise<{
  sent: number;
  failed: number;
}> {
  const pending = await getPendingNotifications(50);
  let sent = 0;
  let failed = 0;

  for (const notification of pending) {
    try {
      let success = false;

      if (notification.platform === "telegram") {
        success = await sendTelegramMessage(
          notification.external_id,
          formatProcurementMessage(notification)
        );
      } else if (notification.platform === "vkteams") {
        success = await sendVkTeamsMessage(
          notification.external_id,
          formatVkTeamsProcurementMessage(notification)
        );
      }

      if (success) {
        await markNotificationSent(notification.notification_id);
        sent++;
      } else {
        await markNotificationSent(
          notification.notification_id,
          "Failed to send message"
        );
        failed++;
      }
    } catch (e) {
      await markNotificationSent(
        notification.notification_id,
        e instanceof Error ? e.message : "Unknown error"
      );
      failed++;
    }
  }

  return { sent, failed };
}
