import React from "react";
import { useNavigate } from "react-router-dom"; // Add router hook

// --- Helper & Icon Components ---
const Header = () => (
  <header className="p-6 bg-gray-900 text-white rounded-t-xl shadow-lg">
    <div className="text-center">
      <h1 className="text-4xl md:text-5xl font-bold font-serif tracking-wider">
        Pythia
      </h1>
    </div>
  </header>
);

const APP_STORE_URL = "https://apps.apple.com/us/app/pythia-astrology/id6845126114";

const AppleLogo = () => (
  <svg viewBox="0 0 384 512" className="w-6 h-6 fill-current" aria-hidden="true">
    <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
  </svg>
);

const AppStoreSection = () => (
  <div className="flex flex-col items-center justify-center text-center bg-gray-900/60 border border-indigo-800 rounded-lg p-6 shadow-xl h-full">
    <img src="/app-icon.png" alt="Pythia Astrology app icon" width={96} height={96} className="w-24 h-24 rounded-2xl shadow-lg" />
    <h3 className="mt-4 text-2xl font-bold text-white">Pythia on iPhone</h3>
    <p className="mt-2 text-gray-300">
      Ask your birth chart anything, compare charts and meet people, right from your phone.
    </p>
    <a
      href={APP_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-6 inline-flex items-center gap-3 px-5 py-3 bg-black text-white rounded-xl border border-gray-500 hover:border-white hover:bg-gray-950 focus:outline-none focus:ring-4 focus:ring-indigo-500 focus:ring-opacity-50 transition-all duration-300"
    >
      <AppleLogo />
      <span className="text-left leading-tight">
        <span className="block text-xs">Download on the</span>
        <span className="block text-xl font-semibold">App Store</span>
      </span>
    </a>
  </div>
);

export default function App() {
  const navigate = useNavigate();

  return (
    <div className="bg-gray-900 min-h-screen font-sans text-white relative">
      <div className="p-4 sm:p-6 lg:p-8 flex items-center justify-center min-h-screen">
        <div className="w-full max-w-5xl mx-auto bg-gray-800 rounded-xl shadow-2xl shadow-indigo-900/50 overflow-hidden">
          <Header />
          <main className="p-8 text-center">
            <p className="text-gray-300 leading-relaxed max-w-2xl mx-auto text-lg">
              Pythia is a free service that allows you to ask 5
              astrology-related questions per day. You can ask it about your
              birth chart, ask it relationship questions based on synastry &
              composite charts, or ask it about your progressed chart. The sky's
              the limit.
            </p>

            <div className="mt-8">
              <button
                onClick={() => navigate("/login")}
                className="px-8 py-3 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-500 focus:ring-opacity-50 transition-all duration-300 transform hover:scale-105"
              >
                Get Started
              </button>
            </div>

            {/* Pythia in Action Video Section */}
            <div className="mt-16">
              <h2 className="text-3xl font-bold text-white mb-6">
                Video of Pythia in Action
              </h2>
              <div className="grid gap-6 md:grid-cols-[3fr_2fr] md:items-stretch max-w-2xl md:max-w-none mx-auto">
              <div className="bg-black rounded-lg overflow-hidden shadow-xl border border-indigo-800 self-center">
                <video
                  src="/pythia.mp4"
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full"
                >
                  Your browser does not support the video tag.
                </video>
              </div>
              <AppStoreSection />
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
