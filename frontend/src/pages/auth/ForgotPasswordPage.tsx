import React from 'react';
import { Link, useNavigate } from 'react-router-dom';

const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex">
      {/* Left side - Dark green */}
      <div className="w-2/5 bg-[#1a3a1a] flex flex-col items-center justify-center p-12 text-white relative">

        {/* Home Button */}
        <button
          onClick={() => navigate('/')}
          className="absolute top-6 left-6 flex items-center gap-2 text-white/70 hover:text-white transition-colors group">
          <svg className="w-5 h-5 group-hover:-translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          <span className="text-sm font-semibold tracking-wide">Home</span>
        </button>

        <h1 className="font-black text-5xl tracking-widest mb-8">I-STEP</h1>
        <img src={process.env.PUBLIC_URL + '/i-step.png'} alt="I-STEP Logo" className="w-48 h-48 mb-8" />
        <p className="text-center font-bold text-lg leading-relaxed">
          Interactive Student-Teacher<br />Engagement Platform
        </p>
      </div>

      {/* Right side - Light green */}
      <div className="flex-1 bg-[#c8e6c8] flex flex-col items-center justify-center p-12">
        <div className="text-center max-w-md">

          {/* Icon */}
          <div className="w-20 h-20 bg-[#1a3a1a]/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-[#1a3a1a]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m0 0v2m0-2h2m-2 0H10m2-6V7m0 0a4 4 0 100 8 4 4 0 000-8z" />
            </svg>
          </div>

          <h2 className="font-black text-4xl text-[#1a3a1a] tracking-widest mb-4">FORGOT PASSWORD?</h2>

          <div className="bg-white/60 border-2 border-[#1a3a1a]/20 rounded-2xl p-6 mb-8 text-left space-y-3">
            <p className="text-[#1a3a1a] font-black text-sm uppercase tracking-widest mb-2">Reminder</p>
            <p className="text-[#1a3a1a]/80 font-semibold leading-relaxed">
              Your I-STEP password is the same as your <span className="text-[#1a3a1a] font-black">Institutional Email (IE) password</span>.
            </p>
            <p className="text-[#1a3a1a]/80 font-semibold leading-relaxed">
              If you forgot your IE password, please contact your <span className="text-[#1a3a1a] font-black">school administrator or IT department</span> to have it reset.
            </p>
          </div>

          <Link
            to="/login"
            className="bg-[#1a3a1a] text-white font-black text-lg px-10 py-3 rounded-2xl hover:bg-[#1a3a1a]/80 transition-all tracking-widest inline-block">
            BACK TO LOGIN
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
