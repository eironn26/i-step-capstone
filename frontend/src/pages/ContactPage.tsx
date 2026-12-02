import React from 'react';
import { useNavigate } from 'react-router-dom';

const ContactPage: React.FC = () => {
  const navigate = useNavigate();

  const developers = [
    {
      name: 'Cindy Joy P. Masing',
      email: 'masingcindyjoy_bsit@plmun.edu.ph',
      initials: 'CM',
      photo: 'cindy.jpg',
    },
    {
      name: 'Renelyn S. Selario',
      email: 'selariorenelyn_bsit@plmun.edu.ph',
      initials: 'RS',
      photo: 'renelyn.jpg',
    },
    {
      name: 'Eironn James S. Santiago',
      email: 'santiagoeironnjames_bsit@plmun.edu.ph',
      initials: 'ES',
      photo: 'eironn.jpg',
    },
  ];

  return (
    <div className="min-h-screen relative overflow-hidden">

      {/* Background */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: `url(${process.env.PUBLIC_URL}/plmun-building.jpg)`,
          filter: 'brightness(0.65) saturate(0.85)',
        }}
      />

      {/* Green overlay */}
      <div className="absolute inset-0 bg-[#0a3214] opacity-75" />

      {/* Circuit board pattern */}
      <div className="absolute inset-0 opacity-10">
        <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="circuit" x="0" y="0" width="120" height="120" patternUnits="userSpaceOnUse">
              <path d="M0 20 H50 V50 H120" stroke="#c9a84c" strokeWidth="1" fill="none"/>
              <path d="M0 80 H30 V60 H80 V90 H120" stroke="#c9a84c" strokeWidth="1" fill="none"/>
              <path d="M40 0 V30 H70 V120" stroke="#c9a84c" strokeWidth="1" fill="none"/>
              <circle cx="50" cy="20" r="3" fill="#c9a84c"/>
              <circle cx="50" cy="50" r="3" fill="#c9a84c"/>
              <circle cx="80" cy="50" r="3" fill="#c9a84c"/>
              <circle cx="30" cy="80" r="3" fill="#c9a84c"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#circuit)"/>
        </svg>
      </div>

      {/* Navbar */}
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
          <a href="/" className="text-white/80 hover:text-white transition-colors font-medium text-sm">Home</a>
          <a href="/about" className="text-white/80 hover:text-white transition-colors font-medium text-sm">About I-STEP</a>
          <a href="/contact" className="text-white font-medium text-sm border-b border-plmun-gold">Contact</a>
          <button
            onClick={() => navigate('/login')}
            className="bg-plmun-gold hover:bg-plmun-gold-dark text-white font-bold px-6 py-2 rounded-full transition-colors text-sm">
            Login
          </button>
        </div>
      </nav>

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center justify-center min-h-[calc(100vh-72px)] px-8 py-16">

        {/* Badge */}
        <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full px-5 py-2 mb-8">
          <div className="w-2.5 h-2.5 rounded-full bg-plmun-gold" />
          <span className="text-white/80 text-sm font-medium tracking-widest uppercase">Contact Us</span>
        </div>

        <h1 className="text-white font-black text-6xl lg:text-7xl leading-tight mb-5 drop-shadow-lg text-center">
          Meet the <span className="text-plmun-gold">Developers</span>
        </h1>
        <p className="text-white/60 text-lg mb-14 text-center">
          For inquiries and concerns, feel free to reach out to any of our developers.
        </p>

        {/* Developer Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full max-w-5xl">
          {developers.map((dev) => (
            <div
              key={dev.email}
              className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-3xl p-10 flex flex-col items-center text-center hover:bg-white/10 hover:border-plmun-gold/40 transition-all duration-300 hover:scale-105"
            >
              {/* Avatar with photo, fallback to initials */}
              <div className="w-28 h-28 rounded-full border-2 border-plmun-gold/50 overflow-hidden mb-6 bg-plmun-gold/20">
                <img
                  src={`${process.env.PUBLIC_URL}/${dev.photo}`}
                  alt={dev.name}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    // Fallback to initials if image not found
                    const target = e.currentTarget;
                    target.style.display = 'none';
                    const parent = target.parentElement;
                    if (parent && !parent.querySelector('span')) {
                      const span = document.createElement('span');
                      span.className = 'text-plmun-gold font-black text-3xl flex items-center justify-center w-full h-full';
                      span.textContent = dev.initials;
                      parent.appendChild(span);
                    }
                  }}
                />
              </div>

              <h3 className="text-white font-black text-xl mb-2 leading-snug">{dev.name}</h3>
              <p className="text-white/40 text-sm uppercase tracking-widest mb-6 font-medium">BSIT Developer</p>

              {/* Email */}
              <a
                href={`mailto:${dev.email}`}
                className="flex items-center gap-2 text-plmun-gold/80 hover:text-plmun-gold transition-colors text-sm font-semibold break-all text-center"
              >
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                {dev.email}
              </a>
            </div>
          ))}
        </div>

        {/* Back to Home */}
        <button
          onClick={() => navigate('/')}
          className="mt-14 bg-white/10 backdrop-blur-sm border border-white/30 text-white font-black text-sm px-10 py-4 rounded-full hover:bg-white/20 transition-all hover:scale-105 uppercase tracking-widest">
          Back to Home
        </button>

      </div>
    </div>
  );
};

export default ContactPage;
