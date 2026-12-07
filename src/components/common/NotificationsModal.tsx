import React from 'react';
import { X, Bell, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';
import { useDb } from '../../context/DbContext';

interface NotificationsModalProps {
  onClose: () => void;
  onNavigateToRequests?: () => void;
  onNavigateToInventory?: () => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  onClose,
  onNavigateToRequests,
  onNavigateToInventory,
}) => {
  const { notifications, currentUser, markNotificationAsRead, markAllNotificationsAsRead } = useDb();

  const myNotifications = currentUser
    ? notifications.filter((n) => n.userId === currentUser.id)
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-teal-600" />
            <h3 className="text-base font-bold text-slate-900">Notifications &amp; Alerts</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-xs">
          <span className="text-slate-500 font-mono-numbers">
            {myNotifications.filter((n) => !n.read).length} unread
          </span>
          {myNotifications.some((n) => !n.read) && (
            <button
              onClick={() => markAllNotificationsAsRead()}
              className="text-teal-700 hover:text-teal-900 font-semibold"
            >
              Mark all as read
            </button>
          )}
        </div>

        <div className="p-4 overflow-y-auto divide-y divide-slate-100 space-y-2 text-xs">
          {myNotifications.length > 0 ? (
            myNotifications.map((n) => (
              <div
                key={n.id}
                onClick={() => {
                  markNotificationAsRead(n.id);
                  if (n.type === 'request' && onNavigateToRequests) {
                    onNavigateToRequests();
                  } else if (n.type === 'stock' && onNavigateToInventory) {
                    onNavigateToInventory();
                  }
                }}
                className={`p-3 rounded-xl transition cursor-pointer flex items-start gap-3 ${
                  n.read ? 'bg-white opacity-70' : 'bg-teal-50/50 border border-teal-100'
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {n.type === 'stock' && <AlertTriangle className="w-4 h-4 text-amber-600" />}
                  {n.type === 'request' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                  {n.type === 'verification' && <ShieldCheck className="w-4 h-4 text-blue-600" />}
                  {n.type === 'system' && <Bell className="w-4 h-4 text-slate-600" />}
                </div>

                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-bold text-slate-900">{n.title}</h4>
                    <span className="text-[10px] text-slate-400 font-mono-numbers shrink-0">
                      {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">{n.message}</p>
                </div>
              </div>
            ))
          ) : (
            <p className="text-center text-slate-400 italic py-8">No notifications right now.</p>
          )}
        </div>
      </div>
    </div>
  );
};
