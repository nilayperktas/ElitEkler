import React, { useEffect, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { requestApi } from './api.js';

const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
const localAuth = import.meta.env.DEV && !apiKey;
const projectId = localAuth ? 'demo-elit-ekler' : import.meta.env.VITE_FIREBASE_PROJECT_ID;

const auth = projectId && (localAuth || apiKey) ? getAuth(initializeApp({
  apiKey: localAuth ? 'demo-key' : apiKey,
  authDomain: `${projectId}.firebaseapp.com`,
  projectId,
})) : null;

if (localAuth) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });

export function useAccount() {
  const [user, setUser] = useState(null);
  const [adminId, setAdminId] = useState(null);

  useEffect(() => {
    if (auth) return onAuthStateChanged(auth, setUser);
  }, []);

  useEffect(() => {
    if (!user) {
      setAdminId(null);
      return;
    }

    // The server tells us whether the signed-in account is an admin.
    const request = new AbortController();
    requestApi('/api/account', { user, signal: request.signal })
      .then((account) => {
        if (!request.signal.aborted) setAdminId(account.admin ? account.id : null);
      })
      .catch(() => {
        if (!request.signal.aborted) setAdminId(null);
      });
    return () => request.abort();
  }, [user]);

  return { user, isAdmin: user !== null && user.uid === adminId };
}

export default function AccountDialog({ user, onClose }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy || !auth) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await signInWithEmailAndPassword(auth, values.get('email').trim(), values.get('password'));
      onClose();
    } catch (error) {
      const messages = {
        'auth/network-request-failed': 'The sign-in service is unavailable.',
      };
      setError(messages[error.code] ?? 'Sign-in failed. Check your email and password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="xs" aria-labelledby="account-title">
      <DialogTitle id="account-title">{user ? 'Your account' : 'Sign in'}</DialogTitle>
      {user ? (
        <>
          <DialogContent>{user.email}</DialogContent>
          <DialogActions>
            <Button onClick={onClose}>Close</Button>
            <Button variant="contained" onClick={async () => {
              try { await signOut(auth); onClose(); }
              catch { setError('Could not sign out. Try again.'); }
            }}>Sign out</Button>
          </DialogActions>
          {error && <Alert severity="error">{error}</Alert>}
        </>
      ) : (
        <form onSubmit={submit}>
          <DialogContent>
            <Stack spacing={2}>
              {!auth && <Alert severity="warning">The sign-in service has not been configured.</Alert>}
              <TextField autoFocus label="Email" name="email" type="email" autoComplete="email" required />
              <TextField
                label="Password" name="password" type="password" required
                autoComplete="current-password"
                slotProps={{ htmlInput: { minLength: 6 } }}
              />
              {error && <Alert severity="error">{error}</Alert>}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose} disabled={busy}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={busy || !auth}>Sign in</Button>
          </DialogActions>
        </form>
      )}
    </Dialog>
  );
}
