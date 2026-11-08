import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Input, Button, Form, message, Checkbox } from 'antd';
import {
  Lock,
  User,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  Building2,
  Fingerprint,
} from 'lucide-react';
import logoKoQo from '../assets/logo-koqo.png';
import bgBuilding from '../assets/building.jpg';
import { mockUsers } from '../mocks/data';

export default function LoginPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [errorCount, setErrorCount] = useState(0);
  const [lockoutTime, setLockoutTime] = useState(0);

  const handleLogin = (values) => {
    setLoading(true);

    setTimeout(() => {
      // Giả lập logic kiểm tra tài khoản (Mã NV: EMP-8892, MK: 123456)
      const user = mockUsers.find(
        (u) =>
          u.employeeId === values.employeeId &&
          values.password === '123456'
      );

      if (user) {
        message.success('Login successful!');
        navigate('/chat');
      } else {
        setLoading(false);
        const newCount = errorCount + 1;
        setErrorCount(newCount);

        if (newCount >= 3) {
          message.error(
            'Too many failed attempts. Please try again in 30 seconds!'
          );
          setLockoutTime(30);

          const timer = setInterval(() => {
            setLockoutTime((prev) => {
              if (prev <= 1) {
                clearInterval(timer);
                setErrorCount(0);
                return 0;
              }
              return prev - 1;
            });
          }, 1000);
        } else {
          message.error(
            `Invalid ID or password. ${3 - newCount} attempts remaining.`
          );
        }
      }
    }, 900);
  };

  return (
    <main className="h-screen w-full bg-[#f4f6f5] font-sans lg:grid lg:grid-cols-2 overflow-hidden">
      {/* LEFT: BRAND EXPERIENCE */}
            {/* LEFT: BRAND EXPERIENCE */}
      <section 
        className="relative hidden h-full flex-col justify-between overflow-hidden px-12 py-8 text-white lg:flex xl:px-16 xl:py-10"
        style={{
          backgroundImage: `linear-gradient(to bottom, rgba(0, 0, 0, 0.7), rgba(0, 0, 0, 0.9)), url(${bgBuilding})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        {/* Background decoration */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-[#a3f36b]/[0.09] blur-[110px]" />
          <div className="absolute -bottom-48 -right-24 h-[560px] w-[560px] rounded-full bg-emerald-500/[0.08] blur-[120px]" />
          <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(rgba(255,255,255,.22)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.22)_1px,transparent_1px)] [background-size:54px_54px]" />
          <div className="absolute right-[-100px] top-[28%] h-[420px] w-[420px] rounded-full border border-white/[0.07]" />
          <div className="absolute right-[-45px] top-[34%] h-[310px] w-[310px] rounded-full border border-white/[0.07]" />
        </div>

        {/* Brand header */}
        <div className="relative z-10 flex items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-white p-1 shadow-[0_10px_35px_rgba(0,0,0,.25)]">
              <img
                src={logoKoQo}
                alt="KoQo-Tech Logo"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xl font-extrabold tracking-tight text-white">
                  KoQo-Tech
                </span>
                <span className="rounded-full border border-[#a3f36b]/25 bg-[#a3f36b]/10 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.15em] text-[#b7f58b]">
                  Workspace
                </span>
              </div>
              <p className="mt-0.5 text-[11px] tracking-wide text-white/45">
                Internal Enterprise Communication Hub
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 xl:flex">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#a3f36b] opacity-50" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#a3f36b]" />
            </span>
            <span className="text-[10px] font-medium tracking-wide text-white/65">
              E2E ZERO-TRUST · V3.4
            </span>
          </div>
        </div>

        {/* Main message */}
        <div className="relative z-10 my-auto max-w-[590px] py-4">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#a3f36b]/20 bg-[#a3f36b]/[0.08] px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#b7f58b]">
            <ShieldCheck size={14} />
            Secure internal communication
          </div>

          <h1 className="text-[40px] font-semibold leading-[1.13] tracking-[-0.045em] text-white xl:text-[50px]">
            One workspace.
            <br />
            <span className="text-[#a3f36b]">Stronger</span> connections.
          </h1>

          <p className="mt-5 max-w-[470px] text-[14px] leading-7 text-white/50">
            A secure space for your people to communicate, collaborate, and
            move work forward — all in one place.
          </p>

          {/* Feature highlights */}
          <div className="mt-8 grid max-w-[480px] grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/[0.09] bg-white/[0.035] p-3.5 backdrop-blur-sm">
              <div className="mb-2.5 flex h-8 w-8 items-center justify-center rounded-xl bg-[#a3f36b]/10 text-[#b7f58b]">
                <Fingerprint size={16} />
              </div>
              <p className="text-xs font-semibold text-white/90">
                Secure access
              </p>
              <p className="mt-0.5 text-[11px] leading-4 text-white/40">
                Protected company workspace
              </p>
            </div>
            <div className="rounded-2xl border border-white/[0.09] bg-white/[0.035] p-3.5 backdrop-blur-sm">
              <div className="mb-2.5 flex h-8 w-8 items-center justify-center rounded-xl bg-[#a3f36b]/10 text-[#b7f58b]">
                <Building2 size={16} />
              </div>
              <p className="text-xs font-semibold text-white/90">
                Team collaboration
              </p>
              <p className="mt-0.5 text-[11px] leading-4 text-white/40">
                Connected across departments
              </p>
            </div>
          </div>
        </div>

        {/* Left footer */}
        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-4 text-[10px] tracking-wide text-white/35">
          <span>© 2026 KoQo-Tech Enterprise</span>
          <span className="flex items-center gap-2">
            <Sparkles size={12} className="text-[#a3f36b]" />
            Built for better teamwork
          </span>
        </div>
      </section>

      {/* RIGHT: LOGIN */}
      <section className="relative flex h-full flex-col justify-between overflow-hidden px-5 py-5 sm:px-8 sm:py-6 lg:px-10 xl:px-16">
        {/* Subtle background glow */}
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-[#a3f36b]/10 blur-[100px]" />

        {/* Login card */}
        <div className="relative z-10 mx-auto my-auto w-full max-w-[480px]">
          <div className="rounded-[24px] border border-white bg-white p-6 shadow-[0_20px_60px_rgba(20,35,25,0.08)] sm:p-8">
            {/* Form heading */}
            <div className="mb-6">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#eff8e9] text-[#5d913e]">
                <Lock size={19} strokeWidth={2} />
              </div>

              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#6b9850]">
                Welcome to KoQo-Tech
              </p>
              <h2 className="text-[26px] font-bold tracking-[-0.04em] text-[#111a14] sm:text-[30px]">
                Sign in to your workspace
                <span className="text-[#83bd5c]">.</span>
              </h2>
              <p className="mt-2 text-[12px] leading-5 text-gray-500">
                Enter your employee credentials to securely access your company workspace.
              </p>
            </div>

            <Form
              layout="vertical"
              onFinish={handleLogin}
              disabled={lockoutTime > 0 || loading}
              requiredMark={false}
              autoComplete="on"
              className="login-form"
            >
              <Form.Item
                name="employeeId"
                label={
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#344238]">
                    Employee ID <span className="text-red-500">*</span>
                  </span>
                }
                rules={[
                  {
                    required: true,
                    message: 'Please enter your Employee ID!',
                  },
                ]}
                className="mb-1"
              >
                <Input
                  size="large"
                  prefix={<User className="mr-2 h-[16px] w-[16px] text-gray-400" />}
                  placeholder="e.g. EMP-8892"
                  className="!h-[46px] !rounded-xl !border-[#e4e9e4] !bg-[#fafcf9] !px-4 text-sm transition-all hover:!border-[#a3c78b] focus:!border-[#79ad58]"
                />
              </Form.Item>

              <p className="mb-4 mt-1 text-[11px] text-gray-400">
                Use the employee ID provided by your HR or IT team.
              </p>

              <Form.Item
                name="password"
                label={
                  <div className="flex w-full items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#344238]">
                      Password <span className="text-red-500">*</span>
                    </span>
                    <a
                      href="#"
                      className="text-[11px] font-semibold text-[#668d50] transition-colors hover:text-[#355d27]"
                    >
                      Forgot password?
                    </a>
                  </div>
                }
                rules={[
                  {
                    required: true,
                    message: 'Please enter your password!',
                  },
                ]}
                className="mb-4"
              >
                <Input.Password
                  size="large"
                  prefix={<Lock className="mr-2 h-[16px] w-[16px] text-gray-400" />}
                  placeholder="Enter your password"
                  className="!h-[46px] !rounded-xl !border-[#e4e9e4] !bg-[#fafcf9] !px-4 text-sm transition-all hover:!border-[#a3c78b] focus:!border-[#79ad58]"
                />
              </Form.Item>

              <Form.Item className="mb-5">
                <Checkbox className="text-xs font-medium text-gray-500">
                  Remember this device
                  <span className="ml-1 text-gray-400">(30 days)</span>
                </Checkbox>
              </Form.Item>

              <Button
                type="primary"
                htmlType="submit"
                loading={loading}
                className={`!flex !h-[48px] !w-full items-center justify-center !rounded-xl !border-0 !text-[13px] !font-bold !shadow-[0_8px_20px_rgba(116,171,79,0.18)] transition-all ${
                  lockoutTime > 0
                    ? '!bg-gray-300 !text-gray-600'
                    : '!bg-[#a3e477] !text-[#15200f] hover:!-translate-y-0.5 hover:!bg-[#91d765] hover:!shadow-[0_12px_25px_rgba(116,171,79,0.25)]'
                }`}
              >
                {lockoutTime > 0 ? (
                  `Try again in ${lockoutTime}s`
                ) : (
                  <span className="flex items-center gap-2">
                    Sign in to workspace <ArrowRight size={16} />
                  </span>
                )}
              </Button>
            </Form>

            {/* Security note */}
            <div className="mt-5 flex items-start gap-3 rounded-2xl border border-[#e9f0e5] bg-[#f7faf5] p-3.5">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white text-[#67994b] shadow-sm">
                <ShieldCheck size={15} />
              </div>
              <div>
                <p className="text-[11px] font-bold text-[#344238]">
                  Your security matters
                </p>
                <p className="mt-0.5 text-[10px] leading-relaxed text-gray-500">
                  Login sessions are security-logged and access is managed according to your company role and permissions.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right footer */}
        <footer className="relative z-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-[10px] text-gray-400 py-2">
          <span>© 2026 KoQo-Tech Enterprise. All rights reserved.</span>
          <span className="hidden text-gray-300 sm:inline">·</span>
          <a href="#" className="transition-colors hover:text-gray-700">
            Terms of Service
          </a>
          <span className="text-gray-300">·</span>
          <a href="#" className="transition-colors hover:text-gray-700">
            Privacy Policy
          </a>
          <span className="text-gray-300">·</span>
          <a href="#" className="transition-colors hover:text-gray-700">
            IT Support
          </a>
        </footer>
      </section>
    </main>
  );
}