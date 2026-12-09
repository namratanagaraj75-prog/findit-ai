import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import PageIntro from '../components/PageIntro.jsx';
import { useAuth } from '../context/AuthContext.jsx';

function SignInPage({ navigate }) {
  const { user, loading: sessionLoading, sessionError, configurationError, signIn, signUp } = useAuth();
  const [mode, setMode] = useState('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const isRegistration = mode === 'sign-up';

  function changeMode(nextMode) {
    setMode(nextMode);
    setErrorMessage('');
    setSuccessMessage('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setSubmitting(true);

    try {
      const result = isRegistration
        ? await signUp(email, password)
        : await signIn(email, password);

      if (result.error) {
        setErrorMessage(result.error.message || 'Authentication failed. Please try again.');
        return;
      }

      if (!isRegistration || result.data.session) {
        navigate('/');
        return;
      }

      setSuccessMessage('Registration request received. If email confirmation is enabled, follow the link sent to your inbox before signing in.');
      setPassword('');
    } catch {
      setErrorMessage('We could not reach the authentication service. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16 lg:px-10 lg:py-20">
      <PageIntro
        eyebrow="Account access"
        title={isRegistration ? 'Create your FindIt AI account.' : 'Welcome back to FindIt AI.'}
        description={isRegistration
          ? 'Create an account to get started. Supabase securely manages your password and sign-in session.'
          : 'Sign in to your account to continue.'}
      />

      <section aria-label="Account access form" className="mx-auto mt-10 max-w-xl rounded-[1.7rem] border border-[#e0e7dc] bg-white p-5 sm:mt-14 sm:p-8">
        <div className="mb-7 grid grid-cols-2 rounded-full bg-[#f1f3ec] p-1" aria-label="Choose account action">
          <button type="button" aria-pressed={!isRegistration} disabled={submitting} onClick={() => changeMode('sign-in')} className={`min-h-10 rounded-full px-4 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b] disabled:cursor-wait disabled:opacity-70 ${!isRegistration ? 'bg-white text-[#17382e] shadow-sm' : 'text-[#53645d] hover:text-[#17382e]'}`}>
            Sign in
          </button>
          <button type="button" aria-pressed={isRegistration} disabled={submitting} onClick={() => changeMode('sign-up')} className={`min-h-10 rounded-full px-4 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b] disabled:cursor-wait disabled:opacity-70 ${isRegistration ? 'bg-white text-[#17382e] shadow-sm' : 'text-[#53645d] hover:text-[#17382e]'}`}>
            Create account
          </button>
        </div>

        {configurationError && <p role="alert" className="mb-5 rounded-xl border border-[#e8c7b8] bg-[#fff7f2] p-4 text-sm leading-6 text-[#793e2f]">{configurationError}</p>}
        {sessionError && <p role="status" className="mb-5 rounded-xl border border-[#e8dbc0] bg-[#fffaf0] p-4 text-sm leading-6 text-[#70572d]">{sessionError}</p>}

        {user ? (
          <div className="rounded-2xl bg-[#f3f6ef] p-5">
            <div className="flex items-center gap-2 text-lg font-semibold text-[#203b30]"><Icon name="lock" size={19} /> You’re signed in</div>
            <p className="mt-2 break-all text-sm leading-6 text-[#53645d]">{user.email}</p>
            <button type="button" onClick={() => navigate('/')} className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-[#17382e] px-5 text-sm font-semibold text-white transition hover:bg-[#285344] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b]">
              Continue to FindIt AI
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <fieldset disabled={sessionLoading || submitting || Boolean(configurationError)} className="grid gap-5 disabled:opacity-80">
              <legend className="mb-1 flex items-center gap-2 text-xl font-semibold tracking-tight text-[#203b30]"><Icon name="lock" size={20} />{isRegistration ? 'Create your account' : 'Sign in to your account'}</legend>

              <label htmlFor="email" className="text-sm font-semibold text-[#294239]">
                Email address
                <input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 block min-h-11 w-full rounded-xl border border-[#d7dfd4] bg-white px-3.5 text-sm font-normal text-[#17382e] outline-none transition placeholder:text-[#78857d] focus:border-[#52783b] focus:ring-2 focus:ring-[#52783b]/20 disabled:cursor-not-allowed disabled:bg-[#f8faf6]" />
              </label>

              <label htmlFor="password" className="text-sm font-semibold text-[#294239]">
                Password
                <input id="password" name="password" type="password" autoComplete={isRegistration ? 'new-password' : 'current-password'} required minLength={isRegistration ? 8 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 block min-h-11 w-full rounded-xl border border-[#d7dfd4] bg-white px-3.5 text-sm font-normal text-[#17382e] outline-none transition placeholder:text-[#78857d] focus:border-[#52783b] focus:ring-2 focus:ring-[#52783b]/20 disabled:cursor-not-allowed disabled:bg-[#f8faf6]" />
                {isRegistration && <span className="mt-2 block text-xs font-normal leading-5 text-[#64736a]">Use at least 8 characters.</span>}
              </label>

              <button type="submit" className="mt-1 inline-flex min-h-12 items-center justify-center rounded-full bg-[#17382e] px-5 text-sm font-semibold text-white transition hover:bg-[#285344] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b] disabled:cursor-wait disabled:bg-[#73857c]">
                {submitting ? (isRegistration ? 'Creating account…' : 'Signing in…') : (isRegistration ? 'Create account' : 'Sign in')}
              </button>
            </fieldset>

            {errorMessage && <p role="alert" className="mt-5 rounded-xl border border-[#e8c7b8] bg-[#fff7f2] p-4 text-sm leading-6 text-[#793e2f]">{errorMessage}</p>}
            {successMessage && <p role="status" className="mt-5 rounded-xl border border-[#cbdcc0] bg-[#f3f8ed] p-4 text-sm leading-6 text-[#3e5b31]">{successMessage}</p>}
          </form>
        )}
      </section>
    </div>
  );
}

export default SignInPage;
