import React from 'react';
import { UserRole } from '../../types';

interface FooterProps {
  onNavigate?: (tab: string) => void;
  currentRole?: UserRole | 'guest';
}

export const Footer: React.FC<FooterProps> = ({ onNavigate, currentRole = 'guest' }) => {
  return (
    <footer className="bg-slate-900 text-slate-400 border-t border-slate-800 text-xs mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          {/* Brand Info */}
          <div className="space-y-3 md:col-span-1">
            <div className="flex items-center gap-2 text-white font-bold text-base">
              <div className="w-6 h-6 rounded bg-teal-600 flex items-center justify-center text-white text-xs">
                +
              </div>
              <span>MediFind</span>
            </div>
            <p className="text-slate-400 leading-relaxed text-[11px]">
              Smart Medicine Availability Finder helping patients locate verified pharmacies and stock across Tamil Nadu before traveling.
            </p>
          </div>

          {/* Quick links */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-200 text-xs">Platform Navigation</h4>
            <ul className="space-y-1.5 text-[11px]">
              {currentRole === 'patient' && (
                <>
                  <li>
                    <button
                      onClick={() => onNavigate?.('search')}
                      className="hover:text-white transition text-left"
                    >
                      Search Medicines
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => onNavigate?.('pharmacies')}
                      className="hover:text-white transition text-left"
                    >
                      Nearby Pharmacies
                    </button>
                  </li>
                </>
              )}
              {currentRole === 'pharmacy' && (
                <li>
                  <button
                    onClick={() => onNavigate?.('pharmacy-dashboard')}
                    className="hover:text-white transition text-left"
                  >
                    Pharmacy Portal Dashboard
                  </button>
                </li>
              )}
              {currentRole === 'admin' && (
                <li>
                  <button
                    onClick={() => onNavigate?.('admin-verifications')}
                    className="hover:text-white transition text-left"
                  >
                    Administrator Console
                  </button>
                </li>
              )}
              {currentRole === 'guest' && (
                <>
                  <li>
                    <button
                      onClick={() => onNavigate?.('customer-login')}
                      className="hover:text-white transition text-left"
                    >
                      Customer Login &amp; Registration
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => onNavigate?.('pharmacy-register')}
                      className="hover:text-white transition text-left"
                    >
                      Register Your Pharmacy
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => onNavigate?.('admin-login')}
                      className="hover:text-white transition text-left text-slate-500"
                    >
                      Administrator Sign In
                    </button>
                  </li>
                </>
              )}
            </ul>
          </div>

          {/* Regulatory & Safety notice */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-200 text-xs">Prescription Safety</h4>
            <p className="text-slate-400 leading-relaxed text-[11px]">
              MediFind does not sell, prescribe, or deliver scheduled medications. Schedule H and H1 prescription drugs are dispensed only in-person by registered pharmacists upon verification of a valid physical prescription.
            </p>
          </div>

          {/* Emergency Helplines (Tamil Nadu) */}
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-200 text-xs">Tamil Nadu Helplines</h4>
            <div className="space-y-1.5 text-[11px] font-mono-numbers">
              <div className="flex items-center justify-between bg-slate-800/80 px-2.5 py-1.5 rounded">
                <span className="text-slate-300">Emergency Ambulance</span>
                <span className="font-bold text-teal-400">108</span>
              </div>
              <div className="flex items-center justify-between bg-slate-800/80 px-2.5 py-1.5 rounded">
                <span className="text-slate-300">TN Health Helpline</span>
                <span className="font-bold text-teal-400">104</span>
              </div>
              <div className="flex items-center justify-between bg-slate-800/80 px-2.5 py-1.5 rounded">
                <span className="text-slate-300">National Poison Centre</span>
                <span className="font-bold text-teal-400">1800-116-117</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom strip */}
        <div className="pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
          <p>© {new Date().getFullYear()} MediFind. Built for community health in Tamil Nadu, India.</p>
          <div className="flex items-center gap-4">
            <span>Privacy Policy</span>
            <span>·</span>
            <span>Terms of Service</span>
            <span>·</span>
            <span>Drug Rules Compliance</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
