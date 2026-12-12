import React, { useEffect, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Stack, TextField, Typography } from '@mui/material';
import { requestApi } from './api.js';

export default function ProductQuestions({ product, user, onClose, onSignIn }) {
  const [questions, setQuestions] = useState(null);
  const [question, setQuestion] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const path = `/api/products/${encodeURIComponent(product.id)}/questions`;

  useEffect(() => {
    const request = new AbortController();
    requestApi(path, { signal: request.signal }).then(setQuestions).catch((failure) => {
      if (!request.signal.aborted) setError(failure.message);
    });
    return () => request.abort();
  }, [path]);

  async function ask(event) {
    event.preventDefault();
    if (!question.trim() || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await requestApi(path, { method: 'POST', user, body: { text: question } });
      setQuestion('');
      setNotice('Question sent. It will appear here once it has an answer.');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open fullWidth maxWidth="sm" onClose={onClose} aria-labelledby="product-questions-title">
      <DialogTitle id="product-questions-title">Questions · {product.name}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {!questions && !error && <Typography role="status">Loading questions…</Typography>}
          {questions?.length === 0 && <Typography color="text.secondary">No answered questions yet.</Typography>}
          {questions?.map((item) => (
            <div key={item.id}><Typography fontWeight={700}>{item.question}</Typography><Typography>{item.answer}</Typography></div>
          ))}
          <Divider />
          {user ? (
            <Stack component="form" spacing={1} onSubmit={ask}>
              <TextField label="Ask about this product" value={question} onChange={(event) => setQuestion(event.target.value)}
                required multiline minRows={2} slotProps={{ htmlInput: { maxLength: 600 } }} />
              <Button type="submit" variant="contained" disabled={busy || !question.trim()} sx={{ alignSelf: 'start' }}>Send question</Button>
            </Stack>
          ) : <Button onClick={onSignIn} sx={{ alignSelf: 'start' }}>Sign in to ask a question</Button>}
          {notice && <Alert severity="success">{notice}</Alert>}
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}
