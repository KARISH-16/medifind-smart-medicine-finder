import React, { useState } from 'react';
import {
  FileText,
  Clock,
  CheckCircle2,
  XCircle,
  Send,
  Trash2,
  Phone,
  Lock,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { useDb } from '../../context/DbContext';
import { RequestStatus } from '../../types';
import { RequestModal } from './RequestModal';
import { getProtectedDocumentUrl } from '../../services/dataService';

interface MedicineRequestsListProps {
  onRequireAuth?: () => void;
}

export const MedicineRequestsList: React.FC<MedicineRequestsListProps> = ({ onRequireAuth }) => {
  const { requests, responses, currentUser, cancelMedicineRequest } = useDb();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);

  if (!currentUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
          <Lock className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Sign In to View Your Requests</h2>
          <p className="text-xs text-slate-500">
            Medicine requests and pharmacy price quotes are private to your customer account.
          </p>
          {onRequireAuth && (
            <button
              onClick={onRequireAuth}
              className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-xl"
            >
              Sign In as Customer
            </button>
          )}
        </div>
      </div>
    );
  }

  const myRequests = requests.filter((r) => r.patientId === currentUser.id);

  const handleOpenPrescription = (reqId: string, path: string) => {
    setOpeningDocId(reqId);
    setActionMsg(null);
    const url = getProtectedDocumentUrl(path);
    setOpeningDocId(null);
    if (!url) {
      setActionMsg('Unable to generate secure link for this prescription file.');
      return;
    }
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (!win) {
      setActionMsg('Popup blocked. Please allow popups to inspect your prescription.');
    }
  };

  const getStatusBadge = (status: RequestStatus) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            Pending Response
          </span>
        );
      case 'accepted':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-md">
            <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
            Accepted by Pharmacy
          </span>
        );
      case 'available':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Stock Ready for Pickup
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-md">
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
            Unavailable
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-md">
            Cancelled
          </span>
        );
      default:
        return null;
    }
  };

  const formatDate = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(
        2,
        '0'
      )}/${d.getFullYear()} at ${d.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      })}`;
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {actionMsg && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-xl text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
          <span>{actionMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            My Medicine Availability Requests
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Track inquiries sent to local pharmacies for unavailable or hard-to-find medicines.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-xl shadow-xs transition"
        >
          <Send className="w-4 h-4" />
          <span>New Medicine Request</span>
        </button>
      </div>

      {/* Requests List */}
      {myRequests.length > 0 ? (
        <div className="space-y-4">
          {myRequests.map((req) => {
            const reqResponses = responses.filter((res) => res.requestId === req.id);

            return (
              <div
                key={req.id}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="text-base font-bold text-slate-900">{req.medicineName}</h3>
                      {getStatusBadge(req.status)}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono-numbers">
                      Requested on {formatDate(req.createdAt)} · Quantity: {req.quantity}{' '}
                      {req.form || 'units'}
                    </p>
                  </div>

                  {req.status === 'pending' && (
                    <div className="flex items-center gap-2">
                      {confirmCancelId === req.id ? (
                        <>
                          <button
                            onClick={async () => {
                              try {
                                setActionMsg(null);
                                await cancelMedicineRequest(req.id);
                                setConfirmCancelId(null);
                              } catch (err: any) {
                                setActionMsg(err?.message || 'Unable to cancel request.');
                                setConfirmCancelId(null);
                              }
                            }}
                            className="px-3 py-1 bg-rose-600 text-white text-xs font-semibold rounded-lg"
                          >
                            Confirm Cancel
                          </button>
                          <button
                            onClick={() => setConfirmCancelId(null)}
                            className="px-2.5 py-1 border border-slate-300 text-slate-600 text-xs rounded-lg"
                          >
                            Keep
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => setConfirmCancelId(req.id)}
                          className="inline-flex items-center gap-1.5 text-xs text-rose-600 hover:text-rose-700 font-semibold transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Cancel Request</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Details & Location */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-600">
                  <div className="space-y-1">
                    <div>
                      <span className="text-slate-400">Target Locality: </span>
                      <span className="font-semibold text-slate-800">
                        {req.preferredLocality}, {req.preferredDistrict}
                      </span>
                    </div>
                    {req.prescriptionUploaded && (
                      <div className="flex items-center gap-2 text-teal-700 font-medium pt-0.5">
                        <FileText className="w-3.5 h-3.5" />
                        <span>
                          Prescription Attached ({req.prescriptionFileName || 'Confidential document'})
                        </span>
                        {req.prescriptionFilePath && (
                          <button
                            type="button"
                            onClick={() => handleOpenPrescription(req.id, req.prescriptionFilePath!)}
                            disabled={openingDocId === req.id}
                            className="inline-flex items-center gap-1 text-[11px] underline text-teal-800"
                          >
                            <span>{openingDocId === req.id ? 'Opening...' : 'View'}</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {req.notes && (
                    <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                      <span className="text-slate-400 block font-medium mb-0.5">Patient Note:</span>
                      <span className="text-slate-700">{req.notes}</span>
                    </div>
                  )}
                </div>

                {/* Pharmacy Responses */}
                <div className="pt-2">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                    Pharmacy Responses ({reqResponses.length})
                  </h4>

                  {reqResponses.length > 0 ? (
                    <div className="space-y-2">
                      {reqResponses.map((res) => (
                        <div
                          key={res.id}
                          className="bg-emerald-50/60 border border-emerald-200/80 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900">{res.pharmacyName}</span>
                              <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                                {res.status === 'accepted'
                                  ? 'Order Accepted'
                                  : res.status === 'available'
                                  ? 'In Stock'
                                  : 'Unavailable'}
                              </span>
                            </div>
                            {res.quotedPrice !== undefined && (
                              <p className="font-semibold text-slate-800 font-mono-numbers">
                                Quoted Price: ₹{res.quotedPrice.toFixed(2)}
                              </p>
                            )}
                            {res.estimatedAvailabilityTime && (
                              <p className="text-slate-600">
                                <span className="font-medium text-slate-700">Estimated Ready Time: </span>
                                {res.estimatedAvailabilityTime}
                              </p>
                            )}
                            {res.notes && <p className="text-slate-600 italic">&ldquo;{res.notes}&rdquo;</p>}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <a
                              href={`tel:${res.pharmacyPhone}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-xs transition"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>Call Pharmacy</span>
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">
                      Waiting for nearby verified pharmacies to review and reply...
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-lg mx-auto space-y-4">
          <FileText className="w-10 h-10 text-slate-300 mx-auto" />
          <div>
            <h3 className="text-base font-bold text-slate-900">No medicine requests yet</h3>
            <p className="text-xs text-slate-500 mt-1">
              If a medicine is out of stock in your area, create a request and nearby verified pharmacies can respond.
            </p>
          </div>
          <button
            onClick={() => setIsModalOpen(true)}
            className="px-4 py-2 bg-teal-600 text-white text-xs font-semibold rounded-lg hover:bg-teal-700 transition"
          >
            Create Your First Request
          </button>
        </div>
      )}

      {isModalOpen && (
        <RequestModal
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => setIsModalOpen(false)}
          onRequireCustomerAuth={onRequireAuth}
        />
      )}
    </div>
  );
};
