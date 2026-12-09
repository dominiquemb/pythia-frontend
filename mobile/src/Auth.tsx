import { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { auth, callbackUrl, describe, webRecoveryUrl } from './api';
import { Button, color, ErrorNotice, Field, shared } from './theme';
import { Wheel } from './Wheel';

type Mode = 'welcome' | 'signIn' | 'signUp' | 'forgot' | 'recover';
const titles: Record<Mode, string> = {
  welcome: 'Pythia', signIn: 'Welcome back', signUp: 'Create an account',
  forgot: 'Reset your password', recover: 'Set a new password',
};

export function AuthScreen({ recover, onRecovered, onDemo, onLink, linkError }: {
  recover: boolean; onRecovered: () => void; onDemo: () => void;
  onLink: (url: string) => Promise<void>; linkError: string;
}) {
  const [page, setPage] = useState<Exclude<Mode, 'recover'>>('welcome');
  const mode = recover ? 'recover' : page;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  function go(next: typeof page) {
    setError(''); setNotice(''); setPassword(''); setPage(next);
  }

  async function submit(github = false) {
    if (!auth || busy) return;
    setError(''); setNotice(''); setBusy(true);
    try {
      if (github) {
        const { data, error: failure } = await auth.signInWithOAuth({
          provider: 'github', options: { redirectTo: callbackUrl, skipBrowserRedirect: true },
        });
        if (failure) throw failure;
        if (!data.url) throw new Error('GitHub sign-in is unavailable.');
        const result = await WebBrowser.openAuthSessionAsync(data.url, callbackUrl);
        if (result.type === 'success') await onLink(result.url);
      } else if (mode === 'signUp') {
        const { data, error: failure } = await auth.signUp({
          email: email.trim(), password, options: { emailRedirectTo: callbackUrl },
        });
        if (failure) throw failure;
        if (!data.session) {
          go('signIn');
          setNotice('Check your email to confirm your account.');
        }
      } else if (mode === 'forgot') {
        const { error: failure } = await auth.resetPasswordForEmail(email.trim(), { redirectTo: webRecoveryUrl });
        if (failure) throw failure;
        setNotice('If that email has a Pythia account, you’ll receive a link to set a new password in your browser. Then you can sign in here.');
      } else if (mode === 'recover') {
        if (password.length < 6) throw new Error('Use at least six characters.');
        if (password !== confirmation) throw new Error('Passwords do not match.');
        const { error: failure } = await auth.updateUser({ password });
        if (failure) throw failure;
        onRecovered();
        Alert.alert('Password updated', 'Your new password is ready to use.');
      } else {
        const { error: failure } = await auth.signInWithPassword({ email: email.trim(), password });
        if (failure) throw failure;
      }
    } catch (failure) { setError(describe(failure)); }
    finally { setBusy(false); }
  }

  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{
    flexGrow: 1, justifyContent: 'center', width: '100%', maxWidth: 470, alignSelf: 'center', padding: 24, gap: 20,
  }}>
    {mode === 'welcome' ? <>
      <View style={{ width: '94%', maxWidth: 322, alignSelf: 'center' }}><Wheel decorative /></View>
      <View style={{ gap: 8, alignItems: 'center' }}>
        <Text accessibilityRole="header" style={[shared.title, { fontSize: 61, lineHeight: 69 }]}>Pythia</Text>
        <Text style={[shared.muted, { maxWidth: 285, textAlign: 'center' }]}>Ask about your birth chart, compare charts, and explore planetary transits.</Text>
      </View>
      <View style={shared.stack}>
        <Button label="Sign in" onPress={() => go('signIn')} disabled={!auth} />
        <Button label="Explore sample charts" kind="secondary" onPress={onDemo} />
      </View>
      {!auth && <Text style={[shared.detail, { color: color.gold }]}>Set up the Pythia connection to enable sign-in.</Text>}
      <ErrorNotice>{linkError}</ErrorNotice>
    </> : <>
      {!recover && <View style={shared.row}><Button label="‹ Back" kind="ghost" onPress={() => go(page === 'signIn' ? 'welcome' : 'signIn')} disabled={busy} /></View>}
      <Text accessibilityRole="header" style={shared.title}>{titles[mode]}</Text>
      <View style={shared.panel}>
        {!recover && <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" editable={!busy} />}
        {mode !== 'forgot' && <Field label={recover ? 'New password' : 'Password'} value={password}
          onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'} editable={!busy} />}
        {recover && <Field label="Confirm new password" value={confirmation}
          onChangeText={setConfirmation} secureTextEntry autoCapitalize="none" autoComplete="new-password" editable={!busy} />}
        <Button label={mode === 'forgot' ? 'Send reset link' : mode === 'recover' ? 'Update password' : mode === 'signUp' ? 'Create account' : 'Sign in'}
          busy={busy} disabled={(!recover && !email.trim()) || (mode !== 'forgot' && !password) || (recover && !confirmation)} onPress={() => void submit()} />
        {mode === 'signIn' && process.env.EXPO_PUBLIC_ENABLE_GITHUB === 'true' &&
          <Button label="Continue with GitHub" kind="secondary" disabled={busy} onPress={() => void submit(true)} />}
        <ErrorNotice>{error || linkError}</ErrorNotice>
        {!!notice && <Text accessibilityLiveRegion="polite" style={shared.muted}>{notice}</Text>}
      </View>
      {mode === 'signIn' && <View style={shared.spread}>
        <Button label="Create account" kind="ghost" onPress={() => go('signUp')} disabled={busy} />
        <Button label="Forgot password?" kind="ghost" onPress={() => go('forgot')} disabled={busy} />
      </View>}
    </>}
  </ScrollView>;
}
