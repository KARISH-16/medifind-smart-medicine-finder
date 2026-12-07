import React, { useState } from 'react';
import {
  Search,
  Store,
  Clock,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  ChevronDown,
} from 'lucide-react';
import { useDb } from '../../context/DbContext';
import heroImage from '../../assets/images/hero_pharmacy_finder_1793547646367.jpg';
interface LandingPageProps {
  onSearchClick: () => void;
  onRegisterPharmacyClick: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onSearchClick,
  onRegisterPharmacyClick,
}) => {
  const { publicStats } = useDb();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  

  const verifiedPharmaciesCount = publicStats.verifiedPharmaciesCount;
  const inStockCount = publicStats.verifiedStockListingsCount;
  const featuredPharmacy = publicStats.featuredPharmacy;

  const faqs = [
    {
      q: 'How does MediFind confirm that a medicine is really in stock?',
      a: 'Pharmacies registered on MediFind connect their physical inventory records directly with verified batch timestamps. When stock is at or below the low-stock threshold it displays as "Limited Stock", and at zero it displays "Out of Stock". You can also call or message the pharmacy directly before traveling.',
    },
    {
      q: 'Can I purchase prescription medicines online directly through MediFind?',
      a: 'No. MediFind is an availability discovery and communication platform, not an online pharmacy. To dispense Schedule H or H1 prescription medicines, you must present a valid physical prescription written by a registered medical practitioner at the pharmacy counter.',
    },
    {
      q: 'Which districts in Tamil Nadu are currently supported?',
      a: 'MediFind provides native location indexing for all 38 districts in Tamil Nadu, including Chennai, Coimbatore, Madurai, Tiruchirappalli, Salem, Tirunelveli, Vellore, and more.',
    },
    {
      q: 'What should I do if a medicine is unavailable at all nearby pharmacies?',
      a: 'You can submit an Availability Request with your required quantity and locality. Verified pharmacies in your district are notified and can respond with availability, quoted price, or restock timelines.',
    },
  ];

  return (
    <div className="space-y-16 py-6">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Column: Copy & Actions */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200/80 px-3 py-1.5 rounded-full">
              <ShieldCheck className="w-4 h-4 text-teal-600" />
              <span>Tamil Nadu Smart Pharmacy Network</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.15] text-balance">
              Find Your Medicine. Find Your Pharmacy. Save Your Time.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
              MediFind helps patients and caregivers discover nearby pharmacies, check verified medicine availability, and contact pharmacists before traveling.
            </p>

            {/* Main CTA buttons */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                onClick={onSearchClick}
                className="px-6 py-3.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm rounded-xl shadow-md transition flex items-center gap-2"
              >
                <Search className="w-4 h-4" />
                <span>Find Medicines</span>
              </button>

              <button
                onClick={onRegisterPharmacyClick}
                className="px-6 py-3.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm rounded-xl shadow-md transition flex items-center gap-2"
              >
                <Store className="w-4 h-4" />
                <span>Register Your Pharmacy</span>
              </button>
            </div>

            {/* Quick Proof Strip */}
            <div className="pt-6 border-t border-slate-200 grid grid-cols-3 gap-4 text-slate-700">
              <div>
                <div className="text-2xl font-black text-slate-900 font-mono-numbers">
                  {verifiedPharmaciesCount}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">Verified Pharmacies</div>
              </div>

              <div>
                <div className="text-2xl font-black text-slate-900 font-mono-numbers">
                  {publicStats.districtsCovered}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">TN Districts Covered</div>
              </div>

              <div>
                <div className="text-2xl font-black text-teal-700 font-mono-numbers">
                  {inStockCount}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">Verified In-Stock Listings</div>
              </div>
            </div>
          </div>

          {/* Right Column: Hero Visual Photo */}
          <div className="lg:col-span-5 relative">
            <div className="relative rounded-2xl overflow-hidden shadow-2xl border border-slate-200 bg-slate-100 aspect-16/10 lg:aspect-4/3">
              <img
                src={heroImage}
                alt="Community Pharmacist checking verified medicine stock"
                className="w-full h-full object-cover"
                loading="eager"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/70 via-transparent to-transparent"></div>

              {/* Live network status overlay */}
              <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-xs rounded-xl p-3 shadow-lg border border-white/60 text-xs">
                {featuredPharmacy ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 truncate">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span>
                        <span className="font-bold text-slate-900 truncate">
                          {featuredPharmacy.name}, {featuredPharmacy.locality}
                        </span>
                      </div>
                      <span className="font-mono-numbers text-teal-700 font-bold shrink-0">
                        {featuredPharmacy.district}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Verified Partner · {featuredPharmacy.inStockCount} medicines currently in stock
                    </p>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-teal-500"></span>
                        <span className="font-bold text-slate-900">
                          Licensed Pharmacy Verification Network
                        </span>
                      </div>
                      <span className="font-mono-numbers text-teal-700 font-bold">38 Districts</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      No verified pharmacies available yet — partners appear here once verified
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works: Three-step process */}
      <section className="bg-slate-50 border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-xs font-bold text-teal-700 uppercase tracking-widest">
              Simple &amp; Transparent
            </h2>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              How MediFind Works
            </h3>
            <p className="text-sm text-slate-600">
              Save precious hours and avoid the stress of running between drug stores.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center font-bold text-base">
                1
              </div>
              <h4 className="text-base font-bold text-slate-900">Search for your medicine</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Type the brand name (e.g. Dolo 650), generic name (Paracetamol), salt composition, or form. Filter by your district and locality.
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center font-bold text-base">
                2
              </div>
              <h4 className="text-base font-bold text-slate-900">Check nearby pharmacy availability</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                View live stock quantities (In Stock, Limited Stock, Out of Stock), listed prices with discounts, and exact distance in kilometers.
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center font-bold text-base">
                3
              </div>
              <h4 className="text-base font-bold text-slate-900">Contact the pharmacy before visiting</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Call directly or chat on WhatsApp to confirm pickup. Open interactive Google Maps directions to travel with confidence.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Dual Value Proposition */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-6">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Benefits for Patients &amp; Caregivers</h3>
              <p className="text-xs text-slate-500">
                Designed to make healthcare access stress-free during urgent needs.
              </p>
            </div>

            <ul className="space-y-3.5 text-xs text-slate-700">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <span>
                  <strong>No more pharmacy hopping:</strong> Confirm real stock before stepping out of your home.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Transparent pricing in ₹:</strong> Compare MRP against pharmacy listed prices.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Medicine Requests:</strong> Request unavailable medicines from verified pharmacies in your district.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Direct pharmacist contact:</strong> Single-tap call, WhatsApp, and map directions.
                </span>
              </li>
            </ul>

            <button
              onClick={onSearchClick}
              className="text-xs font-bold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 pt-2"
            >
              <span>Explore Medicine Catalogue</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="bg-slate-900 text-white rounded-2xl p-8 shadow-xl space-y-6">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-teal-500/20 text-teal-400 flex items-center justify-center">
                <Store className="w-5 h-5" />
              </div>
              <h3 className="text-xl font-bold text-white">Benefits for Pharmacy Owners</h3>
              <p className="text-xs text-slate-400">
                Grow your local customer reach and manage stock visibility securely.
              </p>
            </div>

            <ul className="space-y-3.5 text-xs text-slate-300">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Attract nearby patients:</strong> Appear in verified local search results across your town or locality.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Inventory control:</strong> Update stock counts, batch numbers, expiry dates, and audit history in real time.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Customer inquiry desk:</strong> Review patient availability requests and respond with price and pickup time.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Verified badge:</strong> Build patient trust with State Drug Control license verification.
                </span>
              </li>
            </ul>

            <button
              onClick={onRegisterPharmacyClick}
              className="text-xs font-bold text-teal-300 hover:text-teal-200 inline-flex items-center gap-1 pt-2"
            >
              <span>Join MediFind Pharmacy Network</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Frequently Asked Questions
          </h2>
          <p className="text-xs text-slate-500">
            Answers to common questions regarding medicine availability, prescriptions, and pharmacy listings.
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, index) => {
            const isOpen = openFaq === index;
            return (
              <div
                key={index}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs"
              >
                <button
                  onClick={() => setOpenFaq(isOpen ? null : index)}
                  className="w-full text-left px-5 py-4 flex items-center justify-between gap-4 font-semibold text-slate-900 text-xs sm:text-sm hover:bg-slate-50 transition"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 pt-1 text-xs text-slate-600 leading-relaxed border-t border-slate-100">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
