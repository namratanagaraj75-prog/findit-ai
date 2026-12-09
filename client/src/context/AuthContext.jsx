import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, supabaseConfigError } from '../lib/supabase.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;
    let receivedAuthEvent = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      receivedAuthEvent = true;
      if (mounted) {
        setSession(nextSession);
        setLoading(false);
        setSessionError('');
      }
    });

    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!mounted || receivedAuthEvent) return;
        if (error) {
          setSessionError('Unable to restore your saved session. Please sign in again.');
          setSession(null);
        } else {
          setSession(data.session);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!mounted || receivedAuthEvent) return;
        setSessionError('Unable to restore your saved session. Please sign in again.');
        setSession(null);
        setLoading(false);
      });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback((email, password) => {
    if (!supabase) return Promise.resolve({ error: new Error(supabaseConfigError) });
    return supabase.auth.signInWithPassword({ email: email.trim(), password });
  }, []);

  const signUp = useCallback((email, password) => {
    if (!supabase) return Promise.resolve({ error: new Error(supabaseConfigError) });
    return supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: window.location.origin },
    });
  }, []);

  const signOut = useCallback(() => {
    if (!supabase) return Promise.resolve({ error: new Error(supabaseConfigError) });
    return supabase.auth.signOut({ scope: 'local' });
  }, []);

  const getAccessToken = useCallback(async () => {
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getSession();
    if (error) return null;
    return data.session?.access_token ?? null;
  }, []);

  const value = useMemo(() => ({
    user: session?.user ?? null,
    accessToken: session?.access_token ?? null,
    loading,
    sessionError,
    configurationError: supabaseConfigError,
    signIn,
    signUp,
    signOut,
    getAccessToken,
  }), [getAccessToken, loading, session, sessionError, signIn, signOut, signUp]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
