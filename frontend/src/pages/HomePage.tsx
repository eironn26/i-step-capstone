import React from 'react';
import { useNavigate } from 'react-router-dom';

const HomePage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen relative overflow-hidden">

      {/* Background: PLMUN Building - brighter */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: `url(${process.env.PUBLIC_URL}/plmun-building.jpg)`,
          filter: 'brightness(0.65) saturate(0.85)',
        }}
      />

      {/* Green transparent overlay - lighter */}
      <div className="absolute inset-0 bg-[#0a3214] opacity-55" />

      {/* Circuit board pattern */}
      <div className="absolute inset-0 opacity-15">
        <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="circuit" x="0" y="0" width="120" height="120" patternUnits="userSpaceOnUse">
              <path d="M0 20 H50 V50 H120" stroke="#c9a84c" strokeWidth="1" fill="none"/>
              <path d="M0 80 H30 V60 H80 V90 H120" stroke="#c9a84c" strokeWidth="1" fill="none"/>
              <path d="M40 0 V30 H70 V120" stroke="#c9a84c" strokeWidth="1" fill="none"/>
              <path d="M100 0 V40 H90 V80 H110 V120" stroke="#c9a84c" strokeWidth="1" fill="none"/>
              <circle cx="50" cy="20" r="3" fill="#c9a84c"/>
              <circle cx="50" cy="50" r="3" fill="#c9a84c"/>
              <circle cx="80" cy="50" r="3" fill="#c9a84c"/>
              <circle cx="30" cy="80" r="3" fill="#c9a84c"/>
              <circle cx="80" cy="90" r="3" fill="#c9a84c"/>
              <circle cx="40" cy="30" r="3" fill="#c9a84c"/>
              <circle cx="70" cy="30" r="3" fill="#c9a84c"/>
              <circle cx="100" cy="40" r="3" fill="#c9a84c"/>
              <circle cx="90" cy="80" r="3" fill="#c9a84c"/>
              <rect x="18" y="18" width="4" height="4" fill="#c9a84c"/>
              <rect x="98" y="58" width="4" height="4" fill="#c9a84c"/>
              <rect x="38" y="88" width="4" height="4" fill="#c9a84c"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#circuit)"/>
        </svg>
      </div>

      {/* Navbar - glassmorphism */}
      <nav className="relative z-10 flex items-center justify-between px-8 py-5 bg-white/5 backdrop-blur-md border-b border-white/10">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate('/')}>
          <img
            src={process.env.PUBLIC_URL + '/i-step.png'}
            alt="I-STEP Logo"
            className="w-10 h-10 object-contain"
          />
          <span className="text-white font-bold text-xl tracking-wide">I-STEP</span>
        </div>
        <div className="flex items-center gap-8">
          <button onClick={() => navigate('/')} className="text-white/80 hover:text-white transition-colors font-medium text-sm bg-transparent border-none cursor-pointer">Home</button>
          <button onClick={() => navigate('/about')} className="text-white/80 hover:text-white transition-colors font-medium text-sm bg-transparent border-none cursor-pointer">About I-STEP</button>
          <button onClick={() => navigate('/contact')} className="text-white/80 hover:text-white transition-colors font-medium text-sm bg-transparent border-none cursor-pointer">Contact</button>
          <button
            onClick={() => navigate('/login')}
            className="bg-plmun-gold hover:bg-plmun-gold-dark text-white font-bold px-6 py-2 rounded-full transition-colors text-sm">
            Login
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="relative z-10 flex items-center min-h-[calc(100vh-72px)] px-8 lg:px-16">

        {/* Left Content */}
        <div className="flex-1 max-w-xl">

          {/* Glassmorphism pill badge */}
          <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full px-4 py-1.5 mb-6">
            <div className="w-2 h-2 rounded-full bg-plmun-gold" />
            <span className="text-white/80 text-xs font-medium tracking-widest uppercase">Interactive Learning Platform</span>
          </div>

          <h1 className="text-white font-black text-5xl lg:text-6xl leading-tight mb-4 drop-shadow-lg">
            Welcome to <span className="text-plmun-gold">I-STEP</span>
          </h1>
          <p className="text-white/60 text-base mb-8">
            Welcome to I-STEP: Your Interactive Learning Partner
          </p>
          <div className="flex gap-4">
            <button
              onClick={() => navigate('/login')}
              className="bg-plmun-gold hover:bg-plmun-gold-dark text-white font-black text-sm px-8 py-3 rounded-full transition-all hover:scale-105 uppercase tracking-widest shadow-lg shadow-[#c9a84c]/20">
              Explore
            </button>
            <button
              onClick={() => navigate('/register')}
              className="bg-white/10 backdrop-blur-sm border border-white/30 text-white font-black text-sm px-8 py-3 rounded-full hover:bg-white/20 transition-all hover:scale-105 uppercase tracking-widest">
              Join Now
            </button>
          </div>

          {/* Stats row */}
          <div className="flex gap-8 mt-12">
            <div>
              <p className="text-white font-black text-2xl">20K+</p>
              <p className="text-white/50 text-xs uppercase tracking-wider">Students</p>
            </div>
            <div className="w-px bg-white/20" />
            <div>
              <p className="text-white font-black text-2xl">20+</p>
              <p className="text-white/50 text-xs uppercase tracking-wider">Programs</p>
            </div>
            <div className="w-px bg-white/20" />
            <div>
              <p className="text-white font-black text-2xl">2026</p>
              <p className="text-white/50 text-xs uppercase tracking-wider">Established</p>
            </div>
          </div>
        </div>

        {/* Right Content - Building Image + Partner Logos */}
        <div className="flex-1 flex flex-col justify-center items-center relative gap-5">

          {/* Circular Building Image */}
          <div className="relative w-[420px] h-[420px] lg:w-[500px] lg:h-[500px]">

            {/* Outer glow ring */}
            <div className="absolute inset-0 rounded-full border border-plmun-gold/30" />
            <div className="absolute inset-3 rounded-full border border-plmun-gold/20" />

            {/* Gold ring */}
            <div className="absolute inset-5 rounded-full border-[3px] border-plmun-gold/70" />

            {/* CHED Logo */}
            <img
              src={process.env.PUBLIC_URL + '/ched-logo.png'}
              alt="CHED Logo"
              className="absolute inset-8 rounded-full object-cover"
              style={{ width: 'calc(100% - 64px)', height: 'calc(100% - 64px)' }}
            />

            {/* Glassmorphism floating card */}
            <div
              className="absolute bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl px-4 py-3 text-center shadow-xl"
              style={{ right: '-20px', bottom: '80px' }}>
              <p className="text-plmun-gold font-black text-xl">100%</p>
              <p className="text-white/70 text-xs uppercase tracking-wider">State-funded</p>
            </div>

            {/* Decorative dots */}
            <div className="absolute top-8 right-8 w-3 h-3 rounded-full bg-plmun-gold opacity-60" />
            <div className="absolute bottom-8 right-12 w-2 h-2 rounded-full bg-plmun-gold opacity-40" />
            <div className="absolute top-16 right-4 w-2 h-2 rounded-full bg-plmun-gold opacity-40" />
          </div>

          {/* Partner School Logos */}
          <div className="flex items-center justify-center gap-5">
            {[
              { src: '/plmun-seal.png', alt: 'PLMUN' },
              { src: '/ieti-logo.png', alt: 'IETI' },
              { src: '/tcu-logo.png', alt: 'TCU Alabang' },
              { src: '/westbay-logo.png', alt: 'West Bay College' },
            ].map((logo) => (
              <div
                key={logo.alt}
                className="w-32 h-32 rounded-full bg-white/90 border-2 border-plmun-gold/50 flex items-center justify-center p-2 hover:border-plmun-gold hover:scale-110 transition-all duration-300 shadow-lg cursor-pointer"
              >
                <img
                  src={process.env.PUBLIC_URL + logo.src}
                  alt={logo.alt}
                  className="w-full h-full object-contain rounded-full"
                />
              </div>
            ))}
          </div>

        </div>

      </div>
    </div>
  );
};

export default HomePage;
