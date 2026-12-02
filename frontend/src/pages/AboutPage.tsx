import React from 'react';
import { useNavigate } from 'react-router-dom';

const AboutPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen relative overflow-hidden">

      {/* Background   */}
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
          <a href="/about" className="text-white font-medium text-sm border-b border-plmun-gold">About I-STEP</a>
          <a href="/contact" className="text-white/80 hover:text-white transition-colors font-medium text-sm">Contact</a>
          <button
            onClick={() => navigate('/login')}
            className="bg-plmun-gold hover:bg-plmun-gold-dark text-white font-bold px-6 py-2 rounded-full transition-colors text-sm">
            Login
          </button>
        </div>
      </nav>

      {/* Content */}
      <div className="relative z-10 px-8 lg:px-24 py-16 max-w-5xl mx-auto">

        {/* Badge */}
        <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full px-4 py-1.5 mb-6">
          <div className="w-2 h-2 rounded-full bg-plmun-gold" />
          <span className="text-white/80 text-xs font-medium tracking-widest uppercase">About I-STEP</span>
        </div>

        <h1 className="text-white font-black text-5xl lg:text-6xl leading-tight mb-6 drop-shadow-lg">
          What is <span className="text-plmun-gold">I-STEP?</span>
        </h1>

        <p className="text-white/70 text-lg leading-relaxed mb-10 max-w-3xl">
          <span className="text-plmun-gold font-bold">I-STEP</span> (Interactive Student and Teacher Engagement Platform) is a web-based learning platform developed for <span className="text-white font-semibold">Higher Education</span>. It is designed to enhance student engagement and streamline classroom management through interactive tools and real-time features.
        </p>

        {/* Feature Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          {[
            {
              icon: '🎯',
              title: 'Interactive Quizzes',
              desc: 'Live quiz sessions that keep students engaged and allow teachers to assess learning in real time.',
            },
            {
              icon: '🏫',
              title: 'Classroom Management',
              desc: 'Organize classrooms, manage students, and track progress all in one place.',
            },
            {
              icon: '🏆',
              title: 'Gamification',
              desc: 'Earn badges and climb the leaderboard — learning made fun and competitive.',
            },
            {
              icon: '📊',
              title: 'Progress Tracking',
              desc: 'Instructors get detailed reports while students can monitor their own learning journey.',
            },
          ].map((feature) => (
            <div
              key={feature.title}
              className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-6 hover:bg-white/10 hover:border-plmun-gold/40 transition-all duration-300"
            >
              <div className="text-3xl mb-3">{feature.icon}</div>
              <h3 className="text-white font-bold text-lg mb-2">{feature.title}</h3>
              <p className="text-white/60 text-sm leading-relaxed">{feature.desc}</p>
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className="flex gap-4">
          <button
            onClick={() => navigate('/register')}
            className="bg-plmun-gold hover:bg-plmun-gold-dark text-white font-black text-sm px-8 py-3 rounded-full transition-all hover:scale-105 uppercase tracking-widest shadow-lg">
            Join Now
          </button>
          <button
            onClick={() => navigate('/')}
            className="bg-white/10 backdrop-blur-sm border border-white/30 text-white font-black text-sm px-8 py-3 rounded-full hover:bg-white/20 transition-all hover:scale-105 uppercase tracking-widest">
            Back to Home
          </button>
        </div>

      </div>
    </div>
  );
};

export default AboutPage;
